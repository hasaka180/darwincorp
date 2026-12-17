/**
 * Assumptions and maths for the AI profit calculator (/tools/ai-profit-calculator).
 * All money is US dollars: the tool is aimed at established businesses outside the UAE
 * (Australia, New Zealand, North America, Europe) as well as here.
 *
 * Three benefits, each tied to one tool Darwin builds:
 *   - Missed enquiries answered      → an enquiry assistant (after hours, busy lines)
 *   - Unanswered quotes followed up  → quotation follow-up
 *   - Repetitive admin taken on      → workflow automation
 * The first two are extra gross profit. The third is staff time released, which is only
 * cash if those hours are cut or put to paid work, so it is shown separately and left out
 * of the cash payback.
 *
 * Change a rate or a price here and the calculator, its FAQ and the summary sent with an
 * enquiry all follow.
 */

export type Range = { low: number; high: number }

export type Inputs = {
  enquiries: number      // per month: calls, emails, forms, walk-ins
  missedPct: number      // % missed or answered too late to win
  convPct: number        // % of answered enquiries that become a sale
  avgSale: number        // US$
  marginPct: number      // gross margin %
  openQuotes: number     // quotes per month that get no reply
  adminHours: number     // hours a week across the team on repetitive work
  hourlyCost: number     // US$ per hour, fully loaded
}

export const DEFAULT_INPUTS: Inputs = {
  enquiries: 150, missedPct: 15, convPct: 20, avgSale: 3000, marginPct: 30,
  openQuotes: 30, adminHours: 25, hourlyCost: 35,
}

/** Bounds for each input, also used to clamp whatever is typed. */
export const LIMITS: Record<keyof Inputs, { min: number; max: number; step: number }> = {
  enquiries: { min: 0, max: 20000, step: 10 },
  missedPct: { min: 0, max: 100, step: 1 },
  convPct: { min: 0, max: 100, step: 1 },
  avgSale: { min: 0, max: 1000000, step: 100 },
  marginPct: { min: 0, max: 100, step: 1 },
  openQuotes: { min: 0, max: 5000, step: 5 },
  adminHours: { min: 0, max: 1000, step: 1 },
  hourlyCost: { min: 0, max: 500, step: 1 },
}

/** How an engagement runs: shown on the calculator and the industry landing page. */
export const PROCESS = [
  { title: "Free assessment", body: "We look at how enquiries, quotes and admin actually move through your business today, and where time or sales are being lost." },
  { title: "Agreed baseline", body: "Before anything is built we agree what we measure: enquiries answered, quotes followed up, hours spent. That is the starting line." },
  { title: "Build one tool", body: "We start with the tool with the fastest payback, connected to the systems you already use, not a new platform to learn." },
  { title: "Measure for 90 days", body: "We report against the baseline. We compare actual costs and outcomes with the estimate and agree what to change next." },
];

export type ScenarioKey = 'cautious' | 'expected' | 'optimistic'

/**
 * recover:    share of missed enquiries an assistant brings back to the sales process
 * quoteLift:  extra share of unanswered quotes won by consistent follow-up
 * adminShare: share of repetitive admin hours automation takes on
 * cost:       where in each build-cost range the scenario sits (0 = low end, 1 = high end)
 */
export const SCENARIOS: Record<ScenarioKey, { label: string; recover: number; quoteLift: number; adminShare: number; cost: number }> = {
  cautious: { label: 'Cautious', recover: 0.25, quoteLift: 0.02, adminShare: 0.2, cost: 1 },
  expected: { label: 'Expected', recover: 0.4, quoteLift: 0.04, adminShare: 0.35, cost: 0.5 },
  optimistic: { label: 'Optimistic', recover: 0.6, quoteLift: 0.06, adminShare: 0.5, cost: 0 },
}

/** Typical build and running costs per tool, in US$. Third-party subscriptions are billed at cost on top. */
export const TOOLS = {
  enquiries: { label: 'Enquiry assistant', build: { low: 1500, high: 3500 }, monthly: { low: 100, high: 250 } },
  quotes: { label: 'Quotation follow-up', build: { low: 2500, high: 5000 }, monthly: { low: 80, high: 200 } },
  admin: { label: 'Workflow automation', build: { low: 2000, high: 4500 }, monthly: { low: 100, high: 300 } },
} as const
export type ToolKey = keyof typeof TOOLS

const WEEKS_PER_MONTH = 52 / 12
const at = (r: Range, t: number) => r.low + (r.high - r.low) * t

export type Outcome = {
  key: ScenarioKey
  label: string
  recoveredProfit: number   // monthly gross profit from answered enquiries
  quoteProfit: number       // monthly gross profit from followed-up quotes
  timeValue: number         // monthly value of staff time released
  hoursReleased: number     // per month
  cashBenefit: number       // recoveredProfit + quoteProfit
  running: number           // monthly running cost of the tools
  netCash: number           // cashBenefit - running
  build: number             // one-off
  paybackMonths: number | null   // on cash alone; null when it never pays back
  firstYear: number         // 12 × netCash − build
}

export function clamp(inputs: Inputs): Inputs {
  const out = { ...inputs }
  for (const k of Object.keys(LIMITS) as (keyof Inputs)[]) {
    const v = Number(out[k])
    out[k] = Number.isFinite(v) ? Math.min(LIMITS[k].max, Math.max(LIMITS[k].min, v)) : DEFAULT_INPUTS[k]
  }
  return out
}

/** The tools these numbers would call for: only those with something to work on. */
export function toolsFor(i: Inputs): ToolKey[] {
  const tools: ToolKey[] = []
  if (i.enquiries > 0 && i.missedPct > 0) tools.push('enquiries')
  if (i.openQuotes > 0) tools.push('quotes')
  if (i.adminHours > 0) tools.push('admin')
  return tools
}

export function outcome(raw: Inputs, key: ScenarioKey): Outcome {
  const i = clamp(raw)
  const s = SCENARIOS[key]
  const margin = i.marginPct / 100
  const tools = toolsFor(i)

  const recoveredProfit = i.enquiries * (i.missedPct / 100) * s.recover * (i.convPct / 100) * i.avgSale * margin
  const quoteProfit = i.openQuotes * s.quoteLift * i.avgSale * margin
  const hoursReleased = i.adminHours * WEEKS_PER_MONTH * s.adminShare
  const timeValue = hoursReleased * i.hourlyCost

  const build = tools.reduce((sum, t) => sum + at(TOOLS[t].build, s.cost), 0)
  const running = tools.reduce((sum, t) => sum + at(TOOLS[t].monthly, s.cost), 0)
  const cashBenefit = recoveredProfit + quoteProfit
  const netCash = cashBenefit - running

  return {
    key, label: s.label, recoveredProfit, quoteProfit, timeValue, hoursReleased, cashBenefit, running, netCash, build,
    paybackMonths: netCash > 0 && tools.length ? build / netCash : null,
    firstYear: 12 * netCash - build,
  }
}

export const outcomes = (i: Inputs) => (Object.keys(SCENARIOS) as ScenarioKey[]).map(k => outcome(i, k))

export const usd = (n: number) => {
  const sign = n < 0 ? '−' : ''
  return `${sign}US$${Math.round(Math.abs(n)).toLocaleString('en-US')}`
}

export function months(m: number | null) {
  if (m === null) return 'No cash payback'
  if (m < 1) return 'Under a month'
  const rounded = m < 10 ? Number(m.toFixed(1)) : Math.round(m)
  return rounded === 1 ? '1 month' : `${rounded} months`
}

/** Plain-text summary sent with an assessment request. */
export function summary(i: Inputs): string {
  const c = clamp(i)
  const lines = [
    'AI profit calculator · illustrative scenarios in USD',
    `Enquiries a month: ${c.enquiries}, missed or too late: ${c.missedPct}%, answered that become a sale: ${c.convPct}%`,
    `Average sale: ${usd(c.avgSale)}, gross margin: ${c.marginPct}%`,
    `Unanswered quotes a month: ${c.openQuotes}`,
    `Repetitive admin: ${c.adminHours} h a week at ${usd(c.hourlyCost)} an hour`,
    `Tools: ${toolsFor(c).map(t => TOOLS[t].label).join(', ') || 'none'}`,
    '',
    ...outcomes(c).map(o =>
      `${o.label}: ${usd(o.netCash)} a month net cash, ${Math.round(o.hoursReleased)} h a month released (${usd(o.timeValue)}), ` +
      `build ${usd(o.build)}, running ${usd(o.running)}/month, payback ${months(o.paybackMonths)}, first year ${usd(o.firstYear)}`),
  ]
  return lines.join('\n')
}
