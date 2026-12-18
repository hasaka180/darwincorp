import 'server-only'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { clientIp } from '@/lib/mailer'
import { AREAS, DEPTH, GRID, TOKEN_RE, ZOOM, grid, metrics, type Point, type Report } from './geo'
import { PRICE_USD, configured, normalise, searchMaps, type Place } from './prismcrawl'
import { kv, update } from './store'

/**
 * The Maps rank checker: find the listing, then search one phrase from a 5 x 5 grid around it.
 *
 * The grid is searched a row at a time, one request per row, so no request comes near the
 * hosting time limit and the visitor sees the map fill in. The whole check is paid for out of
 * the monthly cap before its first search. Rankings come only from real answers: a point that
 * fails stays failed and nothing is estimated.
 */

const MONTHLY_CAP_USD = Number(process.env.MAPS_MONTHLY_CAP_USD) || 2
const DAILY_CHECKS = 40                                   // everyone together
const LIMITS = { find: { hour: 8, day: 20 }, check: { hour: 2, day: 4 } }  // per visitor
const REUSE_MS = 72 * 3600_000
const CLAIM_MS = 45_000                                   // a row still unfinished after this was interrupted

/** An error whose message is meant for the visitor. */
export class CheckError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

type Check = {
  name: string; address: string | null; category: string | null; rating: number | null; votes: number | null
  domain: string | null; cid: string | null; placeId: string | null; lat: number; lng: number
  keyword: string; createdAt: string
}
type Rival = { key: string; title: string; rating: number | null; votes: number | null; rank: number }
type Row = { points: Point[]; rivals: Rival[] }

const dayStamp = (t = Date.now()) => new Date(t).toISOString().slice(0, 10)
const newToken = () => `${dayStamp().replaceAll('-', '')}-${randomBytes(18).toString('base64url')}`
const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()

// Everything under tmp/<day>/ is deleted daily by netlify/functions/maps-cleanup.mts.
const tokenDay = (token: string) => `${token.slice(0, 4)}-${token.slice(4, 6)}-${token.slice(6, 8)}`
const findKey = (token: string) => `tmp/${tokenDay(token)}/find/${token}`
const checkKey = (token: string) => `checks/${token}/check`
const rowKey = (token: string, row: number) => `checks/${token}/row-${row}`

export function ready() {
  if (!configured()) throw new CheckError(503, "The Maps checker isn't available right now. Please contact us and we'll run it for you.")
}

// ── limits ──────────────────────────────────────────────────────────────────

/** Count this visitor's attempt. They're known only by a keyed hash of their IP that changes every day. */
async function limitVisitor(req: Request, kind: 'find' | 'check') {
  const ip = req.headers.get('x-nf-client-connection-ip') || clientIp(req)
  const who = createHmac('sha256', process.env.PRISMCRAWL_API_KEY!).update(`${dayStamp()}|${ip}`).digest('hex').slice(0, 32)
  const now = Date.now()
  const allowed = await update<number[]>(`tmp/${dayStamp()}/hits/${kind}-${who}`, [], hits =>
    hits.length >= LIMITS[kind].day || hits.filter(t => now - t < 3600_000).length >= LIMITS[kind].hour ? null : [...hits, now])
  if (!allowed) throw new CheckError(429, "You've run a few checks already. Please try again a little later.")
}

/** Take the cost out of this month's allowance before anything is searched. */
async function reserve(searches: number) {
  const cost = searches * PRICE_USD
  const ok = await update<{ usd: number }>(`spend/${dayStamp().slice(0, 7)}`, { usd: 0 }, m =>
    m.usd + cost > MONTHLY_CAP_USD ? null : { usd: +(m.usd + cost).toFixed(6) })
  if (!ok) throw new CheckError(429, "The Maps checker has reached its limit for this month. Contact us and we'll run it for you.")
}

// ── step 1: find the listing ────────────────────────────────────────────────

export async function findListing(req: Request, body: Record<string, unknown>) {
  const business = clean(body.business)
  if (business.length < 2 || business.length > 100) throw new CheckError(400, 'Enter your business name as it appears on Google Maps.')
  const area = clean(body.area)
  if (area && !Object.hasOwn(AREAS, area)) throw new CheckError(400, 'Choose an area from the list.')
  await limitVisitor(req, 'find')
  await reserve(1)
  const at = area ? AREAS[area] : { lat: 25.15, lng: 55.25 }
  let places: Place[]
  try {
    places = await searchMaps(business, at.lat, at.lng, area ? 14 : 12)
  } catch (err) {
    console.error('[maps] find', err)
    throw new CheckError(502, "Google Maps didn't answer just now. Please try again in a minute.")
  }
  const candidates = places.filter(p => p.lat !== null && p.lng !== null).slice(0, 6)
  const token = newToken()
  await kv().write(findKey(token), candidates)
  return {
    find: token,
    candidates: candidates.map(({ title, address, category, rating, votes }) => ({ title, address, category, rating, votes })),
  }
}

// ── step 2: start the check ─────────────────────────────────────────────────

export async function startCheck(req: Request, body: Record<string, unknown>) {
  const find = clean(body.find)
  const hit = TOKEN_RE.test(find) ? await kv().read<Place[]>(findKey(find)) : null
  if (!hit) throw new CheckError(404, 'Please search for your business again.')
  const place = typeof body.pick === 'number' ? hit.data[body.pick] : undefined
  if (!place || place.lat === null || place.lng === null) throw new CheckError(400, 'Choose your business from the list.')
  const keyword = clean(body.keyword).toLowerCase()
  if (keyword.length < 2 || keyword.length > 80) throw new CheckError(400, 'Enter the search your customers use, for example “dentist” or “car repair”.')

  const identity = place.cid ?? place.placeId ?? `${normalise(place.title)}|${place.lat}|${place.lng}`
  const reuseKey = `reuse/${createHash('sha256').update(`${identity}|${keyword}`).digest('hex')}`
  const earlier = await kv().read<{ token: string; at: number }>(reuseKey)
  if (earlier && Date.now() - earlier.data.at < REUSE_MS) {
    const report = await getReport(earlier.data.token).catch(() => null)
    if (report && (report.metrics.measured > 0 || !report.complete)) return { token: earlier.data.token }
  }

  await limitVisitor(req, 'check')
  const allowed = await update<number>(`tmp/${dayStamp()}/checks`, 0, n => (n >= DAILY_CHECKS ? null : n + 1))
  if (!allowed) throw new CheckError(429, 'The Maps checker is busy today. Please try again tomorrow.')
  await reserve(grid(place.lat, place.lng).filter(p => !p.sea).length)

  const token = newToken()
  const { title: name, address, category, rating, votes, domain, cid, placeId, lat, lng } = place
  const check: Check = { name, address, category, rating, votes, domain, cid, placeId, lat, lng, keyword, createdAt: new Date().toISOString() }
  await kv().write(checkKey(token), check)
  await kv().write(reuseKey, { token, at: Date.now() })
  return { token }
}

// ── step 3: search one row ──────────────────────────────────────────────────

const isListing = (p: Place, c: Check) =>
  (c.cid && p.cid ? p.cid === c.cid : false) ||
  (c.placeId && p.placeId ? p.placeId === c.placeId : false) ||
  // Without ids to compare, fall back to the name. Branches share a name and a website, so this is the last resort.
  (!(c.cid && p.cid) && !(c.placeId && p.placeId) && normalise(p.title) === normalise(c.name))

async function readCheck(token: string) {
  const hit = TOKEN_RE.test(token) ? await kv().read<Check>(checkKey(token)) : null
  if (!hit) throw new CheckError(404, "We couldn't find that check. Please run it again.")
  return hit.data
}

/** Search a row, once. Returns null while another request is already searching it. */
export async function runRow(token: string, row: unknown): Promise<Point[] | null> {
  const check = await readCheck(token)
  if (typeof row !== 'number' || !Number.isInteger(row) || row < 0 || row >= GRID) throw new CheckError(400, 'Bad request.')
  const store = kv()
  const done = await store.read<Row>(rowKey(token, row))
  if (done) return done.data.points

  // The check is already paid for, so a row may be searched once, or once more if the first try was cut off.
  const claimed = await update<{ at: number; tries: number }>(`checks/${token}/claim-${row}`, { at: 0, tries: 0 }, c =>
    Date.now() - c.at < CLAIM_MS ? null : { at: Date.now(), tries: c.tries + 1 })
  if (!claimed) return null
  const claim = await store.read<{ tries: number }>(`checks/${token}/claim-${row}`)
  const giveUp = (claim?.data.tries ?? 1) > 2

  const rivals: Rival[] = []
  const points = await Promise.all(grid(check.lat, check.lng).filter(p => p.row === row).map(async (p): Promise<Point> => {
    const base = { idx: p.idx, row: p.row, col: p.col, rank: null }
    if (p.sea) return { ...base, status: 'sea' }
    if (giveUp) return { ...base, status: 'failed' }
    const started = Date.now()
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const places = await searchMaps(check.keyword, p.lat, p.lng, ZOOM)
        const own = places.find(x => isListing(x, check))
        for (const x of places.slice(0, 3)) {
          if (x === own || isListing(x, check)) continue
          rivals.push({ key: x.cid ?? x.placeId ?? normalise(x.title), title: x.title, rating: x.rating, votes: x.votes, rank: x.rank })
        }
        return { ...base, status: 'ok', rank: own && own.rank <= DEPTH ? own.rank : null }
      } catch (err) {
        console.error(`[maps] ${token} point ${p.idx}`, err)
        if (Date.now() - started > 8_000) break            // a slow failure leaves no time for a second try
      }
    }
    return { ...base, status: 'failed' }
  }))
  await store.write(rowKey(token, row), { points, rivals } satisfies Row)
  return points
}

// ── the report ──────────────────────────────────────────────────────────────

export async function getReport(token: string): Promise<Report> {
  const check = await readCheck(token)
  const rows = await Promise.all(Array.from({ length: GRID }, (_, i) => kv().read<Row>(rowKey(token, i))))
  const points = rows.flatMap(r => r?.data.points ?? [])
  const m = metrics(points)
  const rivals = new Map<string, { title: string; rating: number | null; votes: number | null; top3: number; ranks: number }>()
  for (const r of rows.flatMap(x => x?.data.rivals ?? [])) {
    const e = rivals.get(r.key) ?? { title: r.title, rating: r.rating, votes: r.votes, top3: 0, ranks: 0 }
    e.top3 += 1
    e.ranks += r.rank
    rivals.set(r.key, e)
  }
  const { name, address, category, rating, votes, keyword, createdAt } = check
  const rowsDone = rows.flatMap((r, i) => (r ? [i] : []))
  return {
    token, name, address, category, rating, votes, keyword, checkedAt: createdAt,
    rowsDone, complete: rowsDone.length === GRID, points, metrics: m,
    competitors: [...rivals.values()]
      .sort((a, b) => b.top3 - a.top3 || a.ranks / a.top3 - b.ranks / b.top3)
      .slice(0, 5)
      .map(e => ({ title: e.title, rating: e.rating, votes: e.votes, top3Share: e.top3 / Math.max(1, m.measured) })),
  }
}
