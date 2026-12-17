'use client'

import { useState } from 'react'
import { track } from '@/lib/analytics'
import { landingSummary } from '@/lib/attribution'
import { COUNTRIES } from '@/lib/countries'
import styles from './WebsiteCostCalculator.module.css'

/**
 * The "send us your numbers" step shared by the calculators: a button that opens a short
 * form, posts to /api/lead with the visitor's selections, and tracks generate_lead.
 */
export default function EstimateRequestForm({ source, service, leadType, message, openLabel, submitLabel, sentText, defaultCc = '+971' }: {
  source: string
  service: string
  leadType: string
  message: () => string        // the selections, read at submit time
  openLabel: string
  submitLabel: string
  sentText: string
  defaultCc?: string
}) {
  const [asking, setAsking] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', cc: defaultCc, phone: '', note: '', website: '' })
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    if (status === 'sending' || status === 'sent') return
    const landing = landingSummary()
    setStatus('sending')
    setError('')
    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name, email: form.email, cc: form.cc, phone: form.phone,
          website: form.website, // honeypot
          service, source, landing,
          message: message() + (form.note.trim() ? `\n\nNotes: ${form.note.trim()}` : ''),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
      setStatus('sent')
      track('generate_lead', { form_source: source, lead_type: leadType, landing_page: landing?.landing_page })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setStatus('error')
    }
  }

  if (status === 'sent') return <p className={styles.sent}>{sentText}</p>
  if (!asking) return <button type="button" className={styles.cta} onClick={() => setAsking(true)}>{openLabel} <span aria-hidden="true">↗</span></button>

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.formIntro}>We&apos;ll send your selections with the request, so there&apos;s nothing to repeat.</p>
      <input required aria-label="Name" placeholder="Name" autoComplete="name" value={form.name} onChange={ev => setForm({ ...form, name: ev.target.value })} />
      <input required type="email" aria-label="Email" placeholder="Email" autoComplete="email" value={form.email} onChange={ev => setForm({ ...form, email: ev.target.value })} />
      <div className={styles.phone}>
        <select aria-label="Country code" value={form.cc} onChange={ev => setForm({ ...form, cc: ev.target.value })}>
          {COUNTRIES.map(c => <option key={c.name} value={c.dial}>{c.flag} {c.dial}</option>)}
        </select>
        <input required type="tel" aria-label="Phone" placeholder="Phone" autoComplete="tel-national" value={form.phone} onChange={ev => setForm({ ...form, phone: ev.target.value })} />
      </div>
      <textarea rows={3} aria-label="Anything else? (optional)" placeholder="Anything else? (optional)" value={form.note} onChange={ev => setForm({ ...form, note: ev.target.value })} />
      <input className={styles.trap} tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={ev => setForm({ ...form, website: ev.target.value })} />
      {status === 'error' && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className={styles.cta} disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : submitLabel} <span aria-hidden="true">↗</span>
      </button>
    </form>
  )
}
