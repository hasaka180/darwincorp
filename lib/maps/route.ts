import 'server-only'
import { NextResponse } from 'next/server'
import { CheckError, ready } from './check'

/** Shared wrapper for the /api/maps routes: JSON only, honeypot, and errors safe to show. */
export async function handle(req: Request, run: (body: Record<string, unknown>) => Promise<unknown>) {
  const reply = (status: number, body: unknown) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    ready()
    let body: Record<string, unknown> = {}
    if (req.method === 'POST') {
      // Requiring JSON makes browsers ask first, so other sites can't spend the allowance from a visitor's browser.
      if (!req.headers.get('content-type')?.includes('application/json')) return reply(415, { error: 'JSON only.' })
      const raw = await req.text()
      if (raw.length > 4_000) return reply(413, { error: 'Request too large.' })
      const parsed: unknown = JSON.parse(raw || '{}')
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return reply(400, { error: 'Bad request.' })
      body = parsed as Record<string, unknown>
      if (body.website) return reply(400, { error: 'Something went wrong. Please reload and try again.' })
    }
    return reply(200, await run(body))
  } catch (err) {
    if (err instanceof CheckError) return reply(err.status, { error: err.message })
    if (err instanceof SyntaxError) return reply(400, { error: 'Bad request.' })
    console.error('[maps]', err)
    return reply(500, { error: 'Something went wrong. Please try again.' })
  }
}
