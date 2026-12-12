'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import MarkdownBody from './MarkdownBody'
import styles from './CaseBuilder.module.css'
import { VIDEO_FILE, embedUrl, instagramEmbed, tweetEmbed } from '@/lib/embed'
import type { CaseStudy, JournalPost, Section, ContentItem, ContentType } from '@/lib/cases'

/* ── HTML clipboard → Markdown converter (for rich paste) ── */
function htmlToMd(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  function walk(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const el = node as Element
    const tag = el.tagName.toLowerCase()
    const inner = Array.from(el.childNodes).map(walk).join('')
    switch (tag) {
      case 'strong': case 'b': return inner.trim() ? `**${inner.trim()}**` : ''
      case 'em': case 'i': return inner.trim() ? `_${inner.trim()}_` : ''
      case 'h1': return `# ${inner.trim()}\n\n`
      case 'h2': return `## ${inner.trim()}\n\n`
      case 'h3': return `### ${inner.trim()}\n\n`
      case 'h4': case 'h5': case 'h6': return `#### ${inner.trim()}\n\n`
      case 'p': return inner.trim() ? `${inner.trim()}\n\n` : ''
      case 'br': return '\n'
      case 'a': return `[${inner}](${el.getAttribute('href') ?? ''})`
      case 'ul': return Array.from(el.querySelectorAll(':scope > li')).map(li => `- ${walk(li).trim()}\n`).join('') + '\n'
      case 'ol': return Array.from(el.querySelectorAll(':scope > li')).map((li, i) => `${i + 1}. ${walk(li).trim()}\n`).join('') + '\n'
      case 'li': return inner
      case 'blockquote': return `> ${inner.trim()}\n\n`
      case 'code': return el.closest('pre') ? inner : `\`${inner}\``
      case 'pre': return `\`\`\`\n${inner.trim()}\n\`\`\`\n\n`
      case 'hr': return `---\n\n`
      case 'table': {
        // First row becomes the header, since Markdown tables require one.
        const rows = Array.from(el.querySelectorAll('tr')).filter(tr => tr.closest('table') === el)
          .map(tr => Array.from(tr.children).filter(c => /^t[hd]$/i.test(c.tagName))
            .map(c => walk(c).replace(/\s*\n+\s*/g, ' ').trim().replace(/\|/g, '\\|')))
          .filter(r => r.length)
        if (!rows.length) return inner
        const cols = Math.max(...rows.map(r => r.length))
        const row = (r: string[]) => `| ${Array.from({ length: cols }, (_, i) => r[i] ?? '').join(' | ')} |\n`
        return `\n\n${row(rows[0])}|${' --- |'.repeat(cols)}\n${rows.slice(1).map(row).join('')}\n`
      }
      case 'div': case 'section': case 'article': return inner.endsWith('\n') ? inner : inner + '\n'
      default: return inner
    }
  }
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim()
}

// Copies from Claude, ChatGPT or a Markdown editor already carry Markdown as
// plain text (tables, headings, bold, links, code fences); converting their
// HTML instead only loses detail.
const MD_SOURCE = /^\s*(?:#{1,6}\s|```|\|?\s*:?-{3,}:?\s*\|)|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\s]+\)/m

/* ── Markdown toolbar editor ── */
type MdCmd = { label: string; title: string; wrap?: [string, string]; line?: string; placeholder?: string }
const MD_TOOLS: MdCmd[] = [
  { label: 'H1',   title: 'Heading 1',      line: '# ',      placeholder: 'Heading' },
  { label: 'H2',   title: 'Heading 2',      line: '## ',     placeholder: 'Heading' },
  { label: 'H3',   title: 'Heading 3',      line: '### ',    placeholder: 'Heading' },
  { label: 'B',    title: 'Bold',           wrap: ['**', '**'], placeholder: 'bold text' },
  { label: 'I',    title: 'Italic',         wrap: ['_', '_'],   placeholder: 'italic text' },
  { label: '—',    title: 'Divider',        line: '\n---\n' },
  { label: '❝',   title: 'Blockquote',     line: '> ',      placeholder: 'quote' },
  { label: '• ',   title: 'Bullet list',    line: '- ',      placeholder: 'item' },
  { label: '1.',   title: 'Numbered list',  line: '1. ',     placeholder: 'item' },
  { label: '`—`',  title: 'Inline code',    wrap: ['`', '`'],   placeholder: 'code' },
  { label: '🔗',  title: 'Link',           wrap: ['[', '](url)'], placeholder: 'link text' },
]

function MarkdownEditor({ value, onChange, folder = 'journal' }: { value: string; onChange: (v: string) => void; folder?: string }) {
  const taRef = useRef<HTMLTextAreaElement>(null)
  const imgInputRef = useRef<HTMLInputElement>(null)
  const { busy: imgBusy, upload } = useUpload(folder)
  const [preview, setPreview] = useState(false)

  function insertAtCursor(text: string) {
    const ta = taRef.current
    if (!ta) { onChange(value + text); setPreview(false); return }  // in preview: append
    const start = ta.selectionStart
    const next = value.slice(0, start) + text + value.slice(ta.selectionEnd)
    onChange(next)
    const cur = start + text.length
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(cur, cur) })
  }

  function applyCmd(cmd: MdCmd) {
    if (preview) setPreview(false)
    const ta = taRef.current
    if (!ta) { setTimeout(() => applyCmd(cmd), 50); return }
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const sel = value.slice(start, end)
    let next = value
    let cursor = start

    if (cmd.wrap) {
      const [open, close] = cmd.wrap
      const inner = sel || cmd.placeholder || ''
      next = value.slice(0, start) + open + inner + close + value.slice(end)
      cursor = start + open.length + inner.length + close.length
    } else if (cmd.line) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const prefix = cmd.line
      if (cmd.placeholder && !sel) {
        next = value.slice(0, lineStart) + prefix + cmd.placeholder + value.slice(end)
        cursor = lineStart + prefix.length + cmd.placeholder.length
      } else {
        next = value.slice(0, lineStart) + prefix + value.slice(lineStart)
        cursor = start + prefix.length
      }
    }

    onChange(next)
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(cursor, cursor)
    })
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const html = e.clipboardData.getData('text/html')
    if (!html || MD_SOURCE.test(e.clipboardData.getData('text/plain'))) return
    const md = htmlToMd(html)
    if (!md) return
    e.preventDefault()
    const ta = e.currentTarget
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const next = value.slice(0, start) + md + value.slice(end)
    onChange(next)
    const cur = start + md.length
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(cur, cur) })
  }

  return (
    <div className={styles.mdWrap}>
      <div className={styles.mdBar}>
        {MD_TOOLS.map((cmd) => (
          <button
            key={cmd.title}
            type="button"
            title={cmd.title}
            className={styles.mdBtn}
            onMouseDown={(e) => { e.preventDefault(); applyCmd(cmd) }}
          >
            {cmd.label}
          </button>
        ))}
        {/* Image upload */}
        <label
          className={styles.mdBtn}
          title="Insert image"
          style={{ cursor: imgBusy ? 'wait' : 'pointer' }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {imgBusy ? '…' : '🖼'}
          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return
              const url = await upload(f)
              if (url) insertAtCursor(`\n![image](${url})\n`)
              e.target.value = ''
            }}
          />
        </label>
        {/* Video upload: large files go straight to R2 */}
        <label
          className={styles.mdBtn}
          title="Upload video"
          style={{ cursor: imgBusy ? 'wait' : 'pointer' }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {imgBusy ? '…' : '🎬'}
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return
              const url = await upload(f)
              if (url) insertAtCursor(`\n![video](${url})\n`)
              e.target.value = ''
            }}
          />
        </label>
        {/* YouTube / Vimeo / Instagram / X embed */}
        <button
          type="button"
          title="Embed a YouTube or Vimeo video, or an Instagram or X post"
          className={styles.mdBtn}
          onMouseDown={(e) => {
            e.preventDefault()
            const link = window.prompt('Paste a YouTube, Vimeo, Instagram or X link')?.trim()
            if (!link) return
            if (instagramEmbed(link)) { insertAtCursor(`\n![Instagram post](${link})\n`); return }
            if (tweetEmbed(link)) { insertAtCursor(`\n![Post on X](${link})\n`); return }
            if (!embedUrl(link)) { alert('That link is not a YouTube or Vimeo video, or an Instagram or X post.'); return }
            insertAtCursor(`\n![video](${link})\n`)
          }}
        >
          ▶
        </button>
        {/* Preview toggle */}
        <button
          type="button"
          className={`${styles.mdBtn} ${preview ? styles.mdBtnActive : ''}`}
          style={{ marginLeft: 'auto' }}
          onMouseDown={(e) => { e.preventDefault(); setPreview(p => !p) }}
          title={preview ? 'Back to editing' : 'Preview'}
        >
          {preview ? 'Edit' : 'Preview'}
        </button>
      </div>
      {preview ? (
        <div className={styles.mdPreview}>
          {value.trim()
            ? <MarkdownBody>{value}</MarkdownBody>
            : <span style={{ color: '#bbb', fontSize: 13 }}>Nothing to preview yet.</span>
          }
        </div>
      ) : (
        <textarea
          ref={taRef}
          className={styles.mdArea}
          rows={22}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handlePaste}
          placeholder="Write your article in Markdown…&#10;&#10;## Heading&#10;**bold**, _italic_, - list item, > blockquote"
          spellCheck
        />
      )}
    </div>
  )
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)

const TABS: { type: ContentType; label: string }[] = [
  { type: 'work', label: 'Work' },
  { type: 'case', label: 'Cases' },
  { type: 'journal', label: 'Journal' },
]

const blankCase = (type: 'work' | 'case'): CaseStudy => ({
  type, slug: '', title: '', client: '', category: '', tab: type === 'work' ? 'Branding' : '',
  year: '', accent: '#1a1a1a', cover: '', intro: '', services: [], sections: [],
})

const blankJournal = (): JournalPost => ({
  type: 'journal', slug: '', title: '', excerpt: '', category: '', author: '',
  date: new Date().toISOString().slice(0, 10),
  cover: '', size: 'md', featured: false, body: '',
})

function newSection(type: Section['type']): Section {
  const id = uid()
  switch (type) {
    case 'text': return { id, type, eyebrow: '', heading: '', body: '', align: 'left' }
    case 'image': return { id, type, src: '', caption: '', full: false }
    case 'video': return { id, type, src: '', poster: '', full: false }
    case 'columns': return { id, type, items: [{ heading: '', body: '' }, { heading: '', body: '' }] }
    case 'grid': return { id, type, columns: 2, items: [{ src: '', caption: '' }] }
  }
}

const isJournal = (d: ContentItem): d is JournalPost => (d as JournalPost).type === 'journal'

// R2 folder per content type
const folderFor = (t: ContentType): string => (t === 'case' ? 'cases' : t)

export default function CaseBuilder() {
  const [activeType, setActiveType] = useState<ContentType>('work')
  const [list, setList] = useState<{ slug: string; title: string }[]>([])
  const [draft, setDraft] = useState<ContentItem | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [msg, setMsg] = useState('')
  const lastSavedRef = useRef('')
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadList = useCallback((type: ContentType) =>
    fetch(`/api/cases?type=${type}`)
      .then((r) => r.json())
      .then((d: { items?: ContentItem[] }) => setList((d.items ?? []).map((c) => ({ slug: c.slug, title: c.title })))), [])

  useEffect(() => { loadList(activeType) }, [activeType, loadList])

  // Autosave: fires 5 s after the last change, only for existing (non-new) articles
  useEffect(() => {
    if (!draft || isNew || !draft.slug || !draft.title) return
    const serialized = JSON.stringify(draft)
    if (serialized === lastSavedRef.current) return
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current)
    autoTimerRef.current = setTimeout(async () => {
      setMsg('Autosaving…')
      const res = await fetch(`/api/cases/${draft.slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
      })
      if (res.ok) {
        lastSavedRef.current = serialized
        const t = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
        setMsg(`Autosaved · ${t}`)
        await loadList(activeType)
      } else {
        setMsg('Autosave failed')
      }
    }, 5000)
    return () => { if (autoTimerRef.current) clearTimeout(autoTimerRef.current) }
  }, [draft, isNew, activeType, loadList])

  const switchType = (type: ContentType) => {
    setActiveType(type); setDraft(null); setIsNew(false); setMsg('')
  }

  const selectItem = async (slug: string) => {
    const c = await fetch(`/api/cases/${slug}`).then((r) => r.json())
    setDraft(c); setIsNew(false); setMsg('')
    lastSavedRef.current = JSON.stringify(c)
  }

  const startNew = () => {
    setDraft(activeType === 'journal' ? blankJournal() : blankCase(activeType))
    setIsNew(true); setMsg('')
  }

  /* ── mutation ── */
  const set = (patch: Partial<ContentItem>) => setDraft((d) => (d ? ({ ...d, ...patch } as ContentItem) : d))

  const patchSection = (id: string, patch: Partial<Section>) =>
    setDraft((d) => d && !isJournal(d) ? { ...d, sections: d.sections.map((s) => s.id === id ? ({ ...s, ...patch } as Section) : s) } : d)
  const addSection = (type: Section['type']) =>
    setDraft((d) => d && !isJournal(d) ? { ...d, sections: [...d.sections, newSection(type)] } : d)
  const removeSection = (id: string) =>
    setDraft((d) => d && !isJournal(d) ? { ...d, sections: d.sections.filter((s) => s.id !== id) } : d)
  const moveSection = (id: string, dir: -1 | 1) =>
    setDraft((d) => {
      if (!d || isJournal(d)) return d
      const i = d.sections.findIndex((s) => s.id === id); const j = i + dir
      if (i < 0 || j < 0 || j >= d.sections.length) return d
      const next = [...d.sections]; [next[i], next[j]] = [next[j], next[i]]
      return { ...d, sections: next }
    })

  /* ── save / delete ── */
  const save = async (): Promise<boolean> => {
    if (!draft) return false
    if (!draft.slug || !draft.title) { setMsg('Slug and title are required.'); return false }
    const res = isNew
      ? await fetch('/api/cases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
      : await fetch(`/api/cases/${draft.slug}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      const reason = d.error || `HTTP ${res.status}`
      setMsg('Save failed')
      alert(`Save failed: ${reason}`)
      return false
    }
    setMsg('Saved ✓'); setIsNew(false); await loadList(activeType)
    lastSavedRef.current = JSON.stringify(draft)
    return true
  }

  const remove = async () => {
    if (!draft || isNew) return
    if (!confirm(`Delete "${draft.title}"?`)) return
    await fetch(`/api/cases/${draft.slug}`, { method: 'DELETE' })
    setDraft(null); await loadList(activeType)
  }

  const setSlug = (v: string) => set({ slug: v.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '') })

  return (
    <div className={styles.wrap}>
      {/* ── Sidebar ── */}
      <aside className={styles.side}>
        <div className={styles.typeTabs}>
          {TABS.map((t) => (
            <button key={t.type} className={`${styles.typeTab} ${activeType === t.type ? styles.typeActive : ''}`} onClick={() => switchType(t.type)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className={styles.sideHd}>
          <h2>{TABS.find((t) => t.type === activeType)?.label}</h2>
          <button className={styles.newBtn} onClick={startNew}>+ New</button>
        </div>
        <ul className={styles.list}>
          {list.map((c) => (
            <li key={c.slug}>
              <button className={`${styles.listItem} ${draft?.slug === c.slug && !isNew ? styles.active : ''}`} onClick={() => selectItem(c.slug)}>
                <span>{c.title}</span><small>/{c.slug}</small>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className={styles.empty}>Nothing here yet.</li>}
        </ul>
      </aside>

      {/* ── Editor ── */}
      <main className={styles.editor}>
        {!draft && <div className={styles.placeholder}>Select an item or create a new one →</div>}

        {draft && (
          <>
            <div className={styles.toolbar}>
              <h1>{isNew ? `New ${activeType}` : draft.title || draft.slug}</h1>
              <div className={styles.actions}>
                {msg && <span className={styles.msg}>{msg}</span>}
                {!isJournal(draft) && (
                  <button className={styles.ghost} onClick={async () => { if (await save()) window.open(`/cases/${draft.slug}`, '_blank', 'noopener') }}>Save &amp; Preview</button>
                )}
                <button className={styles.primary} onClick={save}>Save</button>
                {!isNew && <button className={styles.danger} onClick={remove}>Delete</button>}
              </div>
            </div>

            {isJournal(draft)
              ? <JournalEditor draft={draft} set={set} isNew={isNew} setSlug={setSlug} folder="journal" />
              : (
                <CaseEditor
                  draft={draft} set={set} isNew={isNew} setSlug={setSlug} activeType={activeType} folder={folderFor(activeType)}
                  patchSection={patchSection} addSection={addSection} removeSection={removeSection} moveSection={moveSection}
                />
              )}
          </>
        )}
      </main>
    </div>
  )
}

/* ─────────────────────────────────────────── Services multi-select ── */
const SERVICE_OPTIONS = [
  'Brand Strategy', 'Brand Identity', 'Logo Design', 'Visual Identity',
  'Brand Guidelines', 'Naming', 'Art Direction', 'Packaging',
  'Website Design', 'Website Development', 'UX/UI Design', 'E-commerce',
  'Motion Design', '3D & CGI', 'AI Creatives', 'Campaign',
  'Social Media', 'Content Creation', 'Photography', 'Copywriting',
]

function ServicesField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom] = useState('')
  const add = (raw: string) => {
    const v = raw.trim()
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase())) return
    onChange([...value, v])
  }
  const remove = (s: string) => onChange(value.filter((x) => x !== s))
  const available = SERVICE_OPTIONS.filter((o) => !value.some((x) => x.toLowerCase() === o.toLowerCase()))

  return (
    <div className={styles.full}>
      <span className={styles.fieldLbl}>Services</span>
      {value.length > 0 && (
        <div className={styles.chips}>
          {value.map((s) => (
            <span key={s} className={styles.chip}>
              {s}
              <button type="button" onClick={() => remove(s)} aria-label={`Remove ${s}`}>✕</button>
            </span>
          ))}
        </div>
      )}
      <div className={styles.chipAdd}>
        <select value="" onChange={(e) => add(e.target.value)}>
          <option value="" disabled>Add a service…</option>
          {available.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <input
          value={custom}
          placeholder="Or type a custom one"
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(custom); setCustom('') } }}
        />
        <button type="button" className={styles.addSub} onClick={() => { add(custom); setCustom('') }}>Add</button>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────── CASE / WORK editor ── */
function CaseEditor({
  draft, set, isNew, setSlug, activeType, folder, patchSection, addSection, removeSection, moveSection,
}: {
  draft: CaseStudy; set: (p: Partial<CaseStudy>) => void; isNew: boolean; setSlug: (v: string) => void; activeType: ContentType; folder: string
  patchSection: (id: string, p: Partial<Section>) => void; addSection: (t: Section['type']) => void
  removeSection: (id: string) => void; moveSection: (id: string, d: -1 | 1) => void
}) {
  return (
    <>
      <section className={styles.card}>
        <div className={styles.grid2}>
          <label>Title<input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
          <label>Slug<input value={draft.slug} disabled={!isNew} placeholder="kebab-case" onChange={(e) => setSlug(e.target.value)} /></label>
          <label>Client<input value={draft.client ?? ''} onChange={(e) => set({ client: e.target.value })} /></label>
          <label>Category<input value={draft.category ?? ''} onChange={(e) => set({ category: e.target.value })} /></label>
          {activeType === 'work' && (
            <label>Tab
              <select value={draft.tab ?? 'Branding'} onChange={(e) => set({ tab: e.target.value })}>
                <option>Branding</option><option>Web</option><option>Content</option>
              </select>
            </label>
          )}
          <label>Year<input value={draft.year ?? ''} onChange={(e) => set({ year: e.target.value })} /></label>
          <label>Accent (hero colour)<input type="color" value={draft.accent ?? '#1a1a1a'} onChange={(e) => set({ accent: e.target.value })} /></label>
          <label>Page background<input type="color" value={draft.bg ?? '#f3f1ee'} onChange={(e) => set({ bg: e.target.value })} /></label>
          <label>Page text colour<input type="color" value={draft.fg ?? '#161310'} onChange={(e) => set({ fg: e.target.value })} /></label>
          <label className={styles.inline}><input type="checkbox" checked={!!draft.featured} onChange={(e) => set({ featured: e.target.checked })} /> Featured (homepage grid)</label>
        </div>
        <ServicesField value={draft.services ?? []} onChange={(v) => set({ services: v })} />
        <ImageField label="Cover image (optional)" value={draft.cover ?? ''} onChange={(v) => set({ cover: v })} folder={folder} />
        <ImageField label="Card icon / logo (optional)" value={draft.icon ?? ''} onChange={(v) => set({ icon: v })} folder={folder} />
        <label className={styles.full}>Intro<textarea rows={3} value={draft.intro ?? ''} onChange={(e) => set({ intro: e.target.value })} /></label>

        <div className={styles.seoBlock}>
          <div className={styles.seoHd}>SEO overrides <span>(leave blank to use title / intro)</span></div>
          <label className={styles.full}>Meta title (Google headline)<input value={draft.metaTitle ?? ''} placeholder={`${draft.title} - Darwin Corp`} onChange={(e) => set({ metaTitle: e.target.value })} /></label>
          <label className={styles.full}>Meta description (Google snippet · 150–160 chars)<textarea rows={2} value={draft.metaDescription ?? ''} placeholder={draft.intro ?? 'Short summary shown in search results…'} onChange={(e) => set({ metaDescription: e.target.value })} /></label>
        </div>

        {/* ── Summary block ── */}
        <div className={styles.seoBlock}>
          <div className={styles.seoHd}>Summary <span>(optional intro block shown above the sections)</span></div>
          <label className={styles.full}>Summary heading<input value={draft.summaryTitle ?? ''} placeholder="Key takeaway or section title…" onChange={(e) => set({ summaryTitle: e.target.value })} /></label>
          <label className={styles.full}>Summary description<textarea rows={3} value={draft.summaryDescription ?? ''} placeholder="A short intro paragraph that appears before the sections…" onChange={(e) => set({ summaryDescription: e.target.value })} /></label>
        </div>

        {/* ── FAQ editor ── */}
        <div className={styles.seoBlock}>
          <div className={styles.seoHd}>FAQ <span>(renders as accordion below the case)</span></div>
          {(draft.faqs ?? []).map((faq, i) => {
            const faqs = draft.faqs ?? []
            const patchFaq = (patch: Partial<typeof faq>) => set({ faqs: faqs.map((f, j) => j === i ? { ...f, ...patch } : f) })
            return (
              <div key={i} className={styles.faqItem}>
                <div className={styles.faqHd}>
                  <span className={styles.faqNum}>Q{i + 1}</span>
                  <button type="button" className={`${styles.secCtrls} ${styles.x}`} onClick={() => set({ faqs: faqs.filter((_, j) => j !== i) })}>✕</button>
                </div>
                <label className={styles.full}>Question<input value={faq.q} placeholder="What is…?" onChange={(e) => patchFaq({ q: e.target.value })} /></label>
                <label className={styles.full}>Answer<textarea rows={3} value={faq.a} placeholder="Answer…" onChange={(e) => patchFaq({ a: e.target.value })} /></label>
              </div>
            )
          })}
          <button type="button" className={styles.addSub} onClick={() => set({ faqs: [...(draft.faqs ?? []), { q: '', a: '' }] })}>+ Add question</button>
        </div>

        {/* ── JSON-LD ── */}
        <div className={styles.seoBlock}>
          <div className={styles.seoHd}>JSON-LD schema <span>(for AI engines, paste full {"{ … }"} object)</span></div>
          <label className={styles.full}>
            <textarea
              className={styles.mdArea}
              rows={10}
              value={draft.jsonLd ?? ''}
              placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "CreativeWork",\n  "name": "Project title",\n  ...\n}'}
              onChange={(e) => set({ jsonLd: e.target.value })}
              spellCheck={false}
              style={{ fontFamily: "'Courier New', monospace", fontSize: 12 }}
            />
          </label>
        </div>
      </section>

      <h3 className={styles.sectionsHd}>Sections</h3>
      {draft.sections.map((s, i) => (
        <section key={s.id} className={styles.card}>
          <div className={styles.secHd}>
            <span className={styles.secType}>{s.type}</span>
            <div className={styles.secCtrls}>
              <button onClick={() => moveSection(s.id, -1)} disabled={i === 0} aria-label="Move up">↑</button>
              <button onClick={() => moveSection(s.id, 1)} disabled={i === draft.sections.length - 1} aria-label="Move down">↓</button>
              <button className={styles.x} onClick={() => removeSection(s.id)} aria-label="Remove">✕</button>
            </div>
          </div>
          <SectionEditor section={s} patch={(p) => patchSection(s.id, p)} folder={folder} />
        </section>
      ))}

      <div className={styles.addBar}>
        {(['text', 'image', 'video', 'columns', 'grid'] as Section['type'][]).map((t) => (
          <button key={t} onClick={() => addSection(t)}>+ {t}</button>
        ))}
      </div>
    </>
  )
}

/* ─────────────────────────────────────────── JOURNAL editor ── */
function JournalEditor({ draft, set, isNew, setSlug, folder }: {
  draft: JournalPost; set: (p: Partial<JournalPost>) => void; isNew: boolean; setSlug: (v: string) => void; folder: string
}) {
  return (
    <section className={styles.card}>
      <div className={styles.grid2}>
        <label>Title<input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label>Slug<input value={draft.slug} disabled={!isNew} placeholder="kebab-case" onChange={(e) => setSlug(e.target.value)} /></label>
        <label>Category<input value={draft.category ?? ''} placeholder="Essay / Interview…" onChange={(e) => set({ category: e.target.value })} /></label>
        <label>Author<input value={draft.author ?? ''} onChange={(e) => set({ author: e.target.value })} /></label>
        <label>Date<input value={draft.date ?? ''} placeholder="2026-05-12" onChange={(e) => set({ date: e.target.value })} /></label>
        <label>Size
          <select value={draft.size ?? 'md'} onChange={(e) => set({ size: e.target.value as JournalPost['size'] })}>
            <option value="lg">Large (with image)</option>
            <option value="md">Medium (with image)</option>
            <option value="sm">Small (text only)</option>
          </select>
        </label>
        <label className={styles.inline}><input type="checkbox" checked={!!draft.featured} onChange={(e) => set({ featured: e.target.checked })} /> Feature on homepage (website design guides only)</label>
        <label>Reader background<input type="color" value={draft.bg ?? '#f3f1ee'} onChange={(e) => set({ bg: e.target.value })} /></label>
        <label>Reader text colour<input type="color" value={draft.fg ?? '#161310'} onChange={(e) => set({ fg: e.target.value })} /></label>
      </div>
      <ImageField label="Cover image" value={draft.cover ?? ''} onChange={(v) => set({ cover: v })} folder={folder} />
      <label className={styles.full}>Excerpt<textarea rows={2} value={draft.excerpt ?? ''} onChange={(e) => set({ excerpt: e.target.value })} /></label>
      <div className={styles.full}>
        <span className={styles.fieldLbl}>Body</span>
        <MarkdownEditor value={draft.body ?? ''} onChange={(v) => set({ body: v })} />
      </div>
      <div className={styles.seoBlock}>
        <div className={styles.seoHd}>SEO overrides <span>(leave blank to use title / excerpt)</span></div>
        <label className={styles.full}>Meta title (Google headline)<input value={(draft as JournalPost & { metaTitle?: string }).metaTitle ?? ''} placeholder={`${draft.title} - Hasaka Sasaranga`} onChange={(e) => set({ metaTitle: e.target.value } as Partial<JournalPost>)} /></label>
        <label className={styles.full}>Meta description (Google snippet · 150–160 chars)<textarea rows={2} value={(draft as JournalPost & { metaDescription?: string }).metaDescription ?? ''} placeholder={draft.excerpt ?? 'Short summary shown in search results…'} onChange={(e) => set({ metaDescription: e.target.value } as Partial<JournalPost>)} /></label>
      </div>

      {/* ── Summary block ── */}
      <div className={styles.seoBlock}>
        <div className={styles.seoHd}>Summary <span>(optional intro block shown above the body)</span></div>
        <label className={styles.full}>Summary heading<input value={(draft as JournalPost).summaryTitle ?? ''} placeholder="Key takeaway or section title…" onChange={(e) => set({ summaryTitle: e.target.value } as Partial<JournalPost>)} /></label>
        <label className={styles.full}>Summary description<textarea rows={3} value={(draft as JournalPost).summaryDescription ?? ''} placeholder="A short intro paragraph that appears before the body…" onChange={(e) => set({ summaryDescription: e.target.value } as Partial<JournalPost>)} /></label>
      </div>

      {/* ── FAQ editor ── */}
      <div className={styles.seoBlock}>
        <div className={styles.seoHd}>FAQ <span>(renders as accordion below the article)</span></div>
        {(draft.faqs ?? []).map((faq, i) => {
          const faqs = draft.faqs ?? []
          const patchFaq = (patch: Partial<typeof faq>) => set({ faqs: faqs.map((f, j) => j === i ? { ...f, ...patch } : f) })
          return (
            <div key={i} className={styles.faqItem}>
              <div className={styles.faqHd}>
                <span className={styles.faqNum}>Q{i + 1}</span>
                <button type="button" className={`${styles.secCtrls} ${styles.x}`} onClick={() => set({ faqs: faqs.filter((_, j) => j !== i) })}>✕</button>
              </div>
              <label className={styles.full}>Question<input value={faq.q} placeholder="What is…?" onChange={(e) => patchFaq({ q: e.target.value })} /></label>
              <label className={styles.full}>Answer<textarea rows={3} value={faq.a} placeholder="Answer…" onChange={(e) => patchFaq({ a: e.target.value })} /></label>
            </div>
          )
        })}
        <button type="button" className={styles.addSub} onClick={() => set({ faqs: [...(draft.faqs ?? []), { q: '', a: '' }] })}>+ Add question</button>
      </div>

      {/* ── JSON-LD ── */}
      <div className={styles.seoBlock}>
        <div className={styles.seoHd}>JSON-LD schema <span>(for AI engines, paste full {"{ … }"} object)</span></div>
        <label className={styles.full}>
          <textarea
            className={styles.mdArea}
            rows={10}
            value={(draft as JournalPost).jsonLd ?? ''}
            placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "Person",\n  "name": "Hasaka Sasaranga",\n  ...\n}'}
            onChange={(e) => set({ jsonLd: e.target.value } as Partial<JournalPost>)}
            spellCheck={false}
            style={{ fontFamily: "'Courier New', monospace", fontSize: 12 }}
          />
        </label>
      </div>
    </section>
  )
}

/* ─────────────────────────────────────────── Section editor ── */
function SectionEditor({ section, patch, folder }: { section: Section; patch: (p: Partial<Section>) => void; folder: string }) {
  if (section.type === 'text') {
    return (
      <div className={styles.fields}>
        <label>Eyebrow<input value={section.eyebrow ?? ''} onChange={(e) => patch({ eyebrow: e.target.value })} /></label>
        <label>Heading<input value={section.heading ?? ''} onChange={(e) => patch({ heading: e.target.value })} /></label>
        <div>
          <span className={styles.fieldLbl}>Body</span>
          <MarkdownEditor value={section.body ?? ''} onChange={(v) => patch({ body: v })} folder={folder} />
        </div>
        <label className={styles.inline}><input type="checkbox" checked={section.align === 'center'} onChange={(e) => patch({ align: e.target.checked ? 'center' : 'left' })} /> Center</label>
        <label className={styles.inline}><input type="checkbox" checked={!!section.note} onChange={(e) => patch({ note: e.target.checked })} /> Small note / footer style</label>
      </div>
    )
  }
  if (section.type === 'image' || section.type === 'video') {
    return (
      <div className={styles.fields}>
        <ImageField label="Source" value={section.src} onChange={(v) => patch({ src: v })} folder={folder} accept={section.type === 'video' ? 'video/*' : 'image/*'} />
        {section.type === 'video' && <VideoSrcHint src={section.src} />}
        {section.type === 'image'
          ? <label>Caption<input value={section.caption ?? ''} onChange={(e) => patch({ caption: e.target.value })} /></label>
          : <ImageField label="Poster" value={section.poster ?? ''} onChange={(v) => patch({ poster: v })} folder={folder} />}
        <label className={styles.inline}><input type="checkbox" checked={!!section.full} onChange={(e) => patch({ full: e.target.checked })} /> Full-bleed</label>
      </div>
    )
  }
  if (section.type === 'columns') {
    const items = section.items
    return (
      <div className={styles.fields}>
        {items.map((it, i) => (
          <div key={i} className={styles.subRow}>
            <input placeholder="Heading" value={it.heading ?? ''} onChange={(e) => patch({ items: items.map((x, j) => j === i ? { ...x, heading: e.target.value } : x) })} />
            <textarea placeholder="Body" rows={2} value={it.body ?? ''} onChange={(e) => patch({ items: items.map((x, j) => j === i ? { ...x, body: e.target.value } : x) })} />
            <button className={styles.x} onClick={() => patch({ items: items.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button className={styles.addSub} onClick={() => patch({ items: [...items, { heading: '', body: '' }] })}>+ column</button>
      </div>
    )
  }
  const items = section.items
  return (
    <div className={styles.fields}>
      <label>Columns<input type="number" min={1} max={4} value={section.columns ?? 2} onChange={(e) => patch({ columns: Number(e.target.value) })} /></label>
      {items.map((it, i) => (
        <div key={i} className={styles.subRow}>
          <ImageFieldInline value={it.src} onChange={(v) => patch({ items: items.map((x, j) => j === i ? { ...x, src: v } : x) })} folder={folder} />
          <input placeholder="Caption" value={it.caption ?? ''} onChange={(e) => patch({ items: items.map((x, j) => j === i ? { ...x, caption: e.target.value } : x) })} />
          <button className={styles.x} onClick={() => patch({ items: items.filter((_, j) => j !== i) })}>✕</button>
        </div>
      ))}
      <button className={styles.addSub} onClick={() => patch({ items: [...items, { src: '', caption: '' }] })}>+ image</button>
    </div>
  )
}

/* ─────────────────────────────────────────── Image upload field ── */
// Vercel serverless functions cap the request body at ~4.5 MB, so anything
// larger (video) is uploaded straight to R2 with a presigned URL instead.
const DIRECT_UPLOAD_THRESHOLD = 4 * 1024 * 1024

function useUpload(folder: string) {
  const [busy, setBusy] = useState(false)

  // small files: proxy through the function (no R2 CORS needed)
  const uploadViaFunction = async (file: File): Promise<string | null> => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('folder', folder)
    const res = await fetch('/api/upload', { method: 'POST', body: fd })
    const d = await res.json().catch(() => ({}))
    if (!res.ok) { alert(d.error || `Upload failed (${res.status})`); return null }
    return d.url ?? null
  }

  // large files: presign, then PUT the bytes directly to R2 (bypasses Vercel)
  const uploadDirect = async (file: File): Promise<string | null> => {
    const presignRes = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, folder, contentType: file.type }),
    })
    const d = await presignRes.json().catch(() => ({}))
    if (!presignRes.ok || !d.uploadUrl) { alert(d.error || `Upload failed (${presignRes.status})`); return null }
    const put = await fetch(d.uploadUrl, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
    })
    if (!put.ok) {
      alert(`Upload failed (${put.status}). If this is a video, the R2 bucket needs a CORS policy allowing PUT from this site.`)
      return null
    }
    return d.url ?? null
  }

  const upload = async (file: File): Promise<string | null> => {
    setBusy(true)
    try {
      return file.size > DIRECT_UPLOAD_THRESHOLD ? await uploadDirect(file) : await uploadViaFunction(file)
    } catch {
      alert('Upload failed: network error')
      return null
    } finally {
      setBusy(false)
    }
  }
  return { busy, upload }
}

/**
 * Says up front whether a video source will actually play. A watch URL that
 * can't be parsed — a mistyped host, say — used to publish as a silent gap in
 * the article, with nothing to show the author anything was wrong.
 */
function VideoSrcHint({ src }: { src: string }) {
  const v = src.trim()
  if (!v) return null
  if (embedUrl(v)) return <p className={styles.hintOk}>YouTube / Vimeo embed ✓</p>
  if (VIDEO_FILE.test(v)) return <p className={styles.hintOk}>Video file ✓</p>
  return (
    <p className={styles.hintWarn}>
      Not a playable source — this will render as an empty gap. Use a direct
      video file (.mp4, .webm, .mov) or a full YouTube / Vimeo link.
    </p>
  )
}

function ImageField({ label, value, onChange, folder, accept = 'image/*' }: { label: string; value: string; onChange: (v: string) => void; folder: string; accept?: string }) {
  const { busy, upload } = useUpload(folder)
  return (
    <label className={styles.full}>{label}
      <div className={styles.uploadRow}>
        <input value={value} placeholder="/path.jpg or paste a URL" onChange={(e) => onChange(e.target.value)} />
        <label className={styles.uploadBtn}>
          {busy ? '…' : 'Upload'}
          <input type="file" accept={accept} hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return
            const url = await upload(f); if (url) onChange(url)
            e.target.value = ''
          }} />
        </label>
      </div>
      {value && <div className={styles.thumbPrev} style={{ backgroundImage: `url(${value})` }} />}
    </label>
  )
}

function ImageFieldInline({ value, onChange, folder }: { value: string; onChange: (v: string) => void; folder: string }) {
  const { busy, upload } = useUpload(folder)
  return (
    <div className={styles.uploadRow} style={{ flex: 1 }}>
      <input placeholder="Image / video URL" value={value} onChange={(e) => onChange(e.target.value)} />
      <label className={styles.uploadBtn}>
        {busy ? '…' : 'Upload'}
        <input type="file" accept="image/*,video/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return
          const url = await upload(f); if (url) onChange(url)
          e.target.value = ''
        }} />
      </label>
    </div>
  )
}
