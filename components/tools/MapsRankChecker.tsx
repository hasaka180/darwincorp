'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AREAS, DEPTH, GRID, REPORT_PATH, type Point, type Report } from '@/lib/maps/geo'
import { absoluteUrl } from '@/lib/seo'
import EstimateRequestForm from './EstimateRequestForm'
import base from './WebsiteCostCalculator.module.css'
import styles from './MapsRankChecker.module.css'

type Candidate = { title: string; address: string | null; category: string | null; rating: number | null; votes: number | null }
type Stage = 'ask' | 'pick' | 'running' | 'done'

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/maps/${path}`, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { cache: 'no-store' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data as T
}

const say = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Please try again.')
const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)}%`)
const reviews = (rating: number | null, votes: number | null) => (rating ? `${rating}★ · ${votes ?? 0}` : 'None yet')

function cell(p?: Point) {
  if (!p) return { className: styles.waiting, text: '', label: 'still searching' }
  if (p.status === 'sea') return { className: styles.sea, text: '~', label: 'at sea, not searched' }
  if (p.status === 'failed') return { className: styles.failed, text: '?', label: 'no answer' }
  if (p.rank === null) return { className: styles.absent, text: `${DEPTH}+`, label: `not in the top ${DEPTH}` }
  return { className: p.rank <= 3 ? styles.top : p.rank <= 10 ? styles.mid : styles.low, text: String(p.rank), label: `position ${p.rank}` }
}

function Heatmap({ points }: { points: Point[] }) {
  const mid = (GRID - 1) / 2
  return (
    <div>
      <ul className={styles.grid} style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)` }} aria-label="Your Google Maps position at each search point, north at the top">
        {Array.from({ length: GRID * GRID }, (_, idx) => {
          const c = cell(points.find(p => p.idx === idx))
          const row = Math.floor(idx / GRID), col = idx % GRID
          const centre = row === mid && col === mid
          return (
            <li key={idx} className={`${styles.cell} ${c.className} ${centre ? styles.centre : ''}`}>
              <span aria-hidden="true">{c.text}</span>
              <span className={styles.sr}>Row {row + 1}, column {col + 1}{centre ? ' (your location)' : ''}: {c.label}</span>
            </li>
          )
        })}
      </ul>
      <p className={styles.legend}>
        <span><i className={styles.top} />1–3</span><span><i className={styles.mid} />4–10</span>
        <span><i className={styles.low} />11–{DEPTH}</span><span><i className={styles.absent} />Not in top {DEPTH}</span>
      </p>
      <p className={styles.scale}>North is up. Points are 1 km apart. The outlined square is your listing.{points.some(p => p.status === 'sea') && ' Points marked ~ are at sea.'}{points.some(p => p.status === 'failed') && ' Points marked ? got no answer.'}</p>
    </div>
  )
}

function verdict(r: Report) {
  const { top3, found } = r.metrics
  if ((top3 ?? 0) >= 0.6) return `Strong. Most nearby customers searching “${r.keyword}” see you in the top three.`
  if ((top3 ?? 0) > 0) return 'You reach the top three in part of your area. A short distance away, customers see competitors first.'
  if (found) return 'You appear, but below the top three results that Google shows first.'
  return `Customers searching “${r.keyword}” near you don't see you in the top ${DEPTH}.`
}

export default function MapsRankChecker({ token: initialToken }: { token?: string }) {
  const [stage, setStage] = useState<Stage>(initialToken ? 'running' : 'ask')
  const [business, setBusiness] = useState('')
  const [area, setArea] = useState('')
  const [trap, setTrap] = useState('')
  const [find, setFind] = useState<{ token: string; candidates: Candidate[] } | null>(null)
  const [pick, setPick] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [points, setPoints] = useState<Point[]>([])
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pickRef = useRef<HTMLHeadingElement>(null)
  const resultRef = useRef<HTMLElement>(null)
  const run = useRef(0)                                   // bumps to abandon a check the visitor has left

  /** Search whatever rows are missing, one at a time, then load the finished report. Also resumes a shared link. */
  const follow = useCallback(async (token: string) => {
    const mine = ++run.current
    const stale = () => run.current !== mine
    setStage('running')
    setError('')
    setReport(null)
    setPoints([])
    try {
      const start = await api<Report>(`report?token=${encodeURIComponent(token)}`)
      if (stale()) return
      setPoints(start.points)
      let final = start
      if (!start.complete) {
        for (let row = 0; row < GRID; row++) {
          if (start.rowsDone.includes(row)) continue
          for (let wait = 0; ; wait++) {
            const r = await api<{ points?: Point[]; pending?: boolean }>('row', { token, row })
            if (stale()) return
            if (r.points) {
              const found = r.points
              setPoints(prev => [...prev.filter(p => p.row !== row), ...found])
              break
            }
            if (wait > 30) throw new Error('This is taking longer than usual. Reload the page in a minute to see the result.')
            await new Promise(done => setTimeout(done, 2000))
            if (stale()) return
          }
        }
        final = await api<Report>(`report?token=${encodeURIComponent(token)}`)
        if (stale()) return
      }
      if (!final.metrics.measured) throw new Error("Google Maps didn't answer any of the searches. Please try again later.")
      setPoints(final.points)
      setReport(final)
      setStage('done')
    } catch (err) {
      if (stale()) return
      setError(say(err))
      setStage('ask')
    }
  }, [])

  useEffect(() => {
    if (initialToken) void follow(initialToken)
    return () => { run.current++ }
  }, [initialToken, follow])

  useEffect(() => {
    if (stage === 'pick') pickRef.current?.focus()
    if (stage === 'running' && !initialToken) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [stage, initialToken])

  async function onFind(ev: React.FormEvent) {
    ev.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = await api<{ find: string; candidates: Candidate[] }>('find', { business, area, website: trap })
      if (!r.candidates.length) throw new Error("We couldn't find that business on Google Maps. Try the exact name on your listing, or choose your area.")
      setFind({ token: r.find, candidates: r.candidates })
      setPick(0)
      setStage('pick')
    } catch (err) {
      setError(say(err))
    } finally {
      setBusy(false)
    }
  }

  async function onCheck(ev: React.FormEvent) {
    ev.preventDefault()
    if (busy || !find) return
    setBusy(true)
    setError('')
    try {
      const { token } = await api<{ token: string }>('check', { find: find.token, pick, keyword, website: trap })
      window.history.replaceState(null, '', `${REPORT_PATH}/${token}`)
      void follow(token)
    } catch (err) {
      setError(say(err))
    } finally {
      setBusy(false)
    }
  }

  function restart() {
    run.current++
    window.history.replaceState(null, '', REPORT_PATH)
    setStage('ask')
    setFind(null)
    setReport(null)
    setPoints([])
    setError('')
  }

  const m = report?.metrics
  const link = report ? absoluteUrl(`${REPORT_PATH}/${report.token}`) : ''

  return (
    <div className={styles.checker}>
      {stage === 'ask' && (
        <form className={styles.panel} onSubmit={onFind}>
          <div className={styles.fields}>
            <label className={styles.field}><span>Business name</span>
              <input required minLength={2} maxLength={100} placeholder="As it appears on Google Maps" value={business} onChange={ev => setBusiness(ev.target.value)} />
            </label>
            <label className={styles.field}><span>Area</span>
              <select value={area} onChange={ev => setArea(ev.target.value)}>
                <option value="">Anywhere in Dubai</option>
                {Object.entries(AREAS).map(([key, a]) => <option key={key} value={key}>{a.name}</option>)}
              </select>
            </label>
            <button className={styles.go} disabled={busy}>{busy ? 'Searching…' : 'Find my business'}</button>
          </div>
          <input className={base.trap} tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={ev => setTrap(ev.target.value)} />
        </form>
      )}

      {stage === 'pick' && find && (
        <form className={styles.panel} onSubmit={onCheck}>
          <h2 ref={pickRef} tabIndex={-1} className={styles.title}>Which one is yours?</h2>
          <div className={base.stack} role="radiogroup" aria-label="Matching businesses">
            {find.candidates.map((c, i) => (
              <label key={i} className={`${base.toggle} ${pick === i ? base.on : ''}`}>
                <input type="radio" name="listing" checked={pick === i} onChange={() => setPick(i)} />
                <span className={base.toggleText}>
                  <strong>{c.title}</strong>
                  <span>{[c.category, c.address, c.rating ? `${c.rating}★ (${c.votes ?? 0} reviews)` : 'No reviews yet'].filter(Boolean).join(' · ')}</span>
                </span>
              </label>
            ))}
          </div>
          <div className={styles.fields} style={{ marginTop: 24 }}>
            <label className={`${styles.field} ${styles.wide}`}><span>What would a customer search for?</span>
              <input required minLength={2} maxLength={80} placeholder="For example dentist, car repair, interior design" value={keyword} onChange={ev => setKeyword(ev.target.value)} />
            </label>
            <button className={styles.go} disabled={busy}>{busy ? 'Starting…' : 'Check my ranking'}</button>
          </div>
          <button type="button" className={styles.back} onClick={restart}>Search for a different business</button>
        </form>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}

      {(stage === 'running' || stage === 'done') && (
        <section ref={resultRef} className={styles.result} aria-busy={stage === 'running'}>
          <Heatmap points={points} />
          <div className={styles.detail}>
            {!report || !m ? (
              <div role="status">
                <span className={base.resultLabel}>Searching Google Maps</span>
                <p className={styles.verdict}>Looking for you from {GRID * GRID} places around your business.</p>
                <p className={base.note}>This usually takes about half a minute. Keep the page open.</p>
              </div>
            ) : (
              <>
                <span className={base.resultLabel}>“{report.keyword}” · {new Date(report.checkedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <h2 className={styles.name}>{report.name}</h2>
                <p className={styles.verdict}>{verdict(report)}</p>
                <dl className={styles.stats}>
                  <div><dt>Locations where you&apos;re in the top 3</dt><dd>{pct(m.top3)}</dd></div>
                  <div><dt>Locations where you&apos;re in the top {DEPTH}</dt><dd>{pct(m.top20)}</dd></div>
                  <div><dt>Average position where you appear</dt><dd>{m.average === null ? '–' : m.average.toFixed(1)}</dd></div>
                </dl>
                {m.failed > 0 && <p className={base.note}>{m.failed} of the searches got no answer and {m.failed === 1 ? "isn't" : "aren't"} counted.</p>}
                <table className={styles.table}>
                  <caption>Who holds the top three around you</caption>
                  <thead><tr><th scope="col">Business</th><th scope="col">In top 3</th><th scope="col">Reviews</th></tr></thead>
                  <tbody>
                    <tr className={styles.you}><td>{report.name} (you)</td><td>{pct(m.top3)}</td><td>{reviews(report.rating, report.votes)}</td></tr>
                    {report.competitors.map((c, i) => <tr key={i}><td>{c.title}</td><td>{pct(c.top3Share)}</td><td>{reviews(c.rating, c.votes)}</td></tr>)}
                  </tbody>
                </table>
                <EstimateRequestForm
                  source="tool:google-maps-rank-checker" service="Local SEO" leadType="maps_rank_report"
                  message={() => [
                    `Google Maps rank check: ${report.name}`, `Search: ${report.keyword}`,
                    `Top 3 at ${pct(m.top3)} of locations, top ${DEPTH} at ${pct(m.top20)} (${m.measured} measured)`,
                    `Competitors: ${report.competitors.map(c => `${c.title} (${pct(c.top3Share)})`).join(', ') || 'none recorded'}`,
                    `Report: ${link}`,
                  ].join('\n')}
                  openLabel="Ask us how to improve this" submitLabel="Send my report"
                  sentText="Thank you. We have your report. We'll look at your listing beside the businesses around it and reply with what we'd change first." />
                <button type="button" className={styles.again} onClick={restart}>Run another check</button>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
