/**
 * Grid geometry and scoring for the Google Maps rank checker. Pure functions, ported from
 * Darwin Local Intelligence (automate/localseo_geo.py) so both tools measure the same way.
 * Safe to import from client components.
 */

export const GRID = 5            // 5 x 5 points around the listing
export const SPACING_KM = 1      // 1 km apart: a 4 x 4 km area
export const DEPTH = 20          // positions that count as "found"
export const ZOOM = 15

/** Where to look for the listing. The check itself is always centred on the listing. */
export const AREAS: Record<string, { name: string; lat: number; lng: number }> = {
  al_barsha: { name: 'Al Barsha', lat: 25.11, lng: 55.2 },
  al_quoz: { name: 'Al Quoz', lat: 25.14, lng: 55.229 },
  arjan: { name: 'Arjan', lat: 25.057, lng: 55.238 },
  bur_dubai: { name: 'Bur Dubai', lat: 25.255, lng: 55.295 },
  business_bay: { name: 'Business Bay', lat: 25.186, lng: 55.265 },
  difc: { name: 'DIFC', lat: 25.211, lng: 55.281 },
  deira: { name: 'Deira', lat: 25.27, lng: 55.315 },
  downtown: { name: 'Downtown Dubai', lat: 25.1972, lng: 55.2744 },
  d3: { name: 'Dubai Design District', lat: 25.1866, lng: 55.297 },
  dubai_hills: { name: 'Dubai Hills', lat: 25.103, lng: 55.245 },
  internet_city: { name: 'Dubai Internet City', lat: 25.0957, lng: 55.1597 },
  dip: { name: 'Dubai Investment Park', lat: 24.985, lng: 55.165 },
  knowledge_park: { name: 'Dubai Knowledge Park', lat: 25.1003, lng: 55.164 },
  marina: { name: 'Dubai Marina', lat: 25.0805, lng: 55.1403 },
  media_city: { name: 'Dubai Media City', lat: 25.0928, lng: 55.1545 },
  production_city: { name: 'Dubai Production City', lat: 25.04, lng: 55.19 },
  silicon_oasis: { name: 'Dubai Silicon Oasis', lat: 25.1188, lng: 55.379 },
  dubai_south: { name: 'Dubai South', lat: 24.92, lng: 55.17 },
  jebel_ali: { name: 'Jebel Ali', lat: 25.0, lng: 55.09 },
  jumeirah: { name: 'Jumeirah', lat: 25.195, lng: 55.25 },
  jbr: { name: 'Jumeirah Beach Residence', lat: 25.078, lng: 55.134 },
  jlt: { name: 'Jumeirah Lakes Towers', lat: 25.0693, lng: 55.1416 },
  jvc: { name: 'Jumeirah Village Circle', lat: 25.06, lng: 55.208 },
  meydan: { name: 'Meydan', lat: 25.158, lng: 55.3 },
  motor_city: { name: 'Motor City', lat: 25.045, lng: 55.24 },
  palm: { name: 'Palm Jumeirah', lat: 25.1124, lng: 55.139 },
  ras_al_khor: { name: 'Ras Al Khor', lat: 25.179, lng: 55.362 },
  szr: { name: 'Sheikh Zayed Road', lat: 25.205, lng: 55.27 },
}

export type LatLng = [number, number]

// A simple outline of Dubai's coast, south-west to north-east, closed far inland. Points on the
// sea side are skipped. Approximate to about 200-400 m near the shore.
const COAST: LatLng[] = [
  [24.84, 54.84], [24.93, 54.93], [24.985, 55.0], [25.015, 55.035], [25.04, 55.075], [25.062, 55.11],
  [25.078, 55.13], [25.092, 55.145], [25.1, 55.151], [25.12, 55.17], [25.14, 55.19], [25.16, 55.206],
  [25.18, 55.222], [25.2, 55.236], [25.225, 55.252], [25.245, 55.262], [25.266, 55.275], [25.272, 55.29],
  [25.285, 55.31], [25.3, 55.33], [25.302, 55.345], [25.33, 55.37], [25.38, 55.4],
]
const LAND: LatLng[] = [...COAST, [25.45, 55.5], [25.45, 56.4], [24.4, 56.4], [24.4, 54.6], [24.7, 54.6]]

const rad = (d: number) => (d * Math.PI) / 180
const KM_LAT = 110.574
const kmLng = (lat: number) => 111.32 * Math.cos(rad(lat))

const circle = (lat: number, lng: number, km: number, n = 24): LatLng[] =>
  Array.from({ length: n }, (_, i) => [
    lat + (km / KM_LAT) * Math.sin((2 * Math.PI * i) / n),
    lng + (km / kmLng(lat)) * Math.cos((2 * Math.PI * i) / n),
  ])

const ISLANDS: LatLng[][] = [
  circle(25.117, 55.1325, 1.9),                                        // Palm Jumeirah
  [[25.1, 55.151], [25.104, 55.155], [25.114, 55.14], [25.11, 55.136]], // its trunk
  circle(25.08, 55.1205, 0.45),                                        // Bluewaters
  circle(25.0935, 55.1405, 0.5),                                       // Dubai Harbour
  circle(25.299, 55.3, 1.2),                                           // Deira Islands
]

function inPolygon(lat: number, lng: number, poly: LatLng[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i]
    const [yj, xj] = poly[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi) inside = !inside
  }
  return inside
}

export const onLand = (lat: number, lng: number) =>
  inPolygon(lat, lng, LAND) || ISLANDS.some(p => inPolygon(lat, lng, p))

/** The outline above only describes Dubai, so it can't judge a listing anywhere else. */
const maskApplies = (lat: number, lng: number) => lat > 24.75 && lat < 25.4 && lng > 54.85 && lng < 55.65

export type GridPoint = { idx: number; row: number; col: number; lat: number; lng: number; sea: boolean }

/** GRID x GRID points centred on the listing. Row 0 is the north edge. The centre is never skipped. */
export function grid(lat: number, lng: number): GridPoint[] {
  const half = (GRID - 1) / 2
  const masked = maskApplies(lat, lng)
  const points: GridPoint[] = []
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const pLat = +(lat + ((half - row) * SPACING_KM) / KM_LAT).toFixed(7)
      const pLng = +(lng + ((col - half) * SPACING_KM) / kmLng(lat)).toFixed(7)
      const centre = row === half && col === half
      points.push({ idx: row * GRID + col, row, col, lat: pLat, lng: pLng, sea: masked && !centre && !onLand(pLat, pLng) })
    }
  }
  return points
}

/** One grid point once searched. `rank` is null when the listing wasn't in the top DEPTH. */
export type Point = { idx: number; row: number; col: number; status: 'ok' | 'failed' | 'sea'; rank: number | null }

export type Metrics = {
  measured: number; failed: number; sea: number; found: number
  top3: number | null; top20: number | null; average: number | null
}

/** Only points that answered count. A failed search is reported as failed, never as a poor ranking. */
export function metrics(points: Point[]): Metrics {
  const measured = points.filter(p => p.status === 'ok')
  const ranks = measured.flatMap(p => (p.rank !== null && p.rank <= DEPTH ? [p.rank] : []))
  const n = measured.length
  return {
    measured: n,
    failed: points.filter(p => p.status === 'failed').length,
    sea: points.filter(p => p.status === 'sea').length,
    found: ranks.length,
    top3: n ? ranks.filter(r => r <= 3).length / n : null,
    top20: n ? ranks.length / n : null,
    average: ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : null,
  }
}

export type Competitor = { title: string; rating: number | null; votes: number | null; top3Share: number }

export type Report = {
  token: string; name: string; address: string | null; category: string | null
  rating: number | null; votes: number | null; keyword: string; checkedAt: string
  rowsDone: number[]; complete: boolean
  points: Point[]; metrics: Metrics; competitors: Competitor[]
}

export const REPORT_PATH = '/tools/google-maps-rank-checker'
export const TOKEN_RE = /^\d{8}-[A-Za-z0-9_-]{20,32}$/
