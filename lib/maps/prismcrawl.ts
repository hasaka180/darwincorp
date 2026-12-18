import 'server-only'

/**
 * PrismCrawl's Google Maps search: one request per search, up to 20 places in Google's order.
 * Prepaid credits, charged only for searches that complete. Configure:
 *   PRISMCRAWL_API_KEY   → prismcrawl.com → Dashboard
 */

/** Published price on the smallest package ($0.30 per 1,000), so the cap never under-counts. */
export const PRICE_USD = 0.0003

export type Place = {
  rank: number; title: string; domain: string | null; cid: string | null; placeId: string | null
  rating: number | null; votes: number | null; category: string | null; address: string | null
  lat: number | null; lng: number | null
}

export const configured = () => Boolean(process.env.PRISMCRAWL_API_KEY)

const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export const normalise = (s: string | null) => (s ?? '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim()

function domainOf(raw: unknown) {
  const s = str(raw)
  if (!s) return null
  try {
    return new URL(s.includes('//') ? s : `https://${s}`).hostname.toLowerCase().replace(/^www\./, '') || null
  } catch {
    return null
  }
}

/** Google's CID is the second half of the Maps feature id "0x…:0x…", in decimal. */
function cidFromMapId(id: unknown) {
  const hex = str(id)?.split(':')[1]
  try {
    return hex ? BigInt(hex).toString() : null
  } catch {
    return null
  }
}

type Raw = Record<string, unknown>

/** Places in Google's order. Sponsored results are dropped before ranking, so an ad never pushes anyone down. */
export function parsePlaces(content: Raw): Place[] {
  const items = Array.isArray(content.results) ? (content.results as Raw[]) : []
  return items
    .map((it, i) => ({ it, order: num(it.rank) ?? i + 1 }))
    .filter(({ it }) => (!it.type || it.type === 'place') && !it.sponsored && !it.ad)
    .sort((a, b) => a.order - b.order)
    .map(({ it }, i) => {
      const gps = (it.gps_coordinates ?? {}) as Raw
      const categories = Array.isArray(it.categories) ? it.categories : []
      return {
        rank: i + 1,
        title: str(it.title) ?? 'Unnamed listing',
        domain: domainOf(it.domain) ?? domainOf(it.website),
        cid: it.data_cid ? String(it.data_cid) : cidFromMapId(it.data_id),
        placeId: str(it.place_id),
        rating: num(it.rating),
        votes: num(it.reviews),
        category: str(categories[0]) ?? str(it.category),
        address: str(it.address),
        lat: num(gps.latitude),
        lng: num(gps.longitude),
      }
    })
}

export async function searchMaps(query: string, lat: number, lng: number, zoom: number, timeoutMs = 20_000): Promise<Place[]> {
  const key = process.env.PRISMCRAWL_API_KEY
  if (!key) throw new Error('PRISMCRAWL_API_KEY is not set')
  const res = await fetch(`${process.env.PRISMCRAWL_API_URL || 'https://api.prismcrawl.com'}/v1/google/maps/search`, {
    method: 'POST',
    headers: { 'x-api-key': key.trim(), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, coordinates: { latitude: lat, longitude: lng }, zoom, gl: 'ae', hl: 'en' }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`PrismCrawl HTTP ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
  const data = (await res.json()) as Raw
  if (data.success === false) throw new Error(`PrismCrawl: ${JSON.stringify(data.error ?? 'request failed').slice(0, 200)}`)
  const content = (data.data as Raw | undefined)?.content
  // An unexpected shape must not read as "nobody ranks here".
  if (!content || typeof content !== 'object') throw new Error('PrismCrawl returned no content')
  return parsePlaces(content as Raw)
}
