import { LIMITS, SCENARIOS, outcomes, type Inputs } from './ai-profit'
import { DEFAULT_ANSWERS, PRICES, SITE_TYPES, estimate, type Answers } from './website-cost'

type Field =
  | { type: 'integer' | 'number'; minimum: number; maximum: number; description: string }
  | { type: 'boolean'; description: string }
  | { type: 'string'; enum: string[]; description: string }

// Validate at the point of execution too. Browsers and agent clients differ in
// how much of a tool's JSON Schema they enforce before calling its handler.
function readOnlyTool<T extends object>(
  name: string, description: string, properties: Record<keyof T, Field>,
  required: (keyof T)[], run: (input: T) => object,
) {
  return {
    name, description, annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties, required, additionalProperties: false },
    async execute(input: unknown) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Expected an object')
      for (const key of required) {
        if (!Object.hasOwn(input, key)) throw new TypeError(`Missing ${String(key)}`)
      }
      for (const [key, value] of Object.entries(input)) {
        if (!Object.hasOwn(properties, key)) throw new TypeError('Unknown parameter')
        const field = properties[key as keyof T]
        const valid = field.type === 'boolean' ? typeof value === 'boolean'
          : field.type === 'string' ? typeof value === 'string' && field.enum.includes(value)
          : typeof value === 'number' && Number.isFinite(value) && value >= field.minimum && value <= field.maximum
            && (field.type !== 'integer' || Number.isInteger(value))
        if (!valid) throw new TypeError(`Invalid ${key}`)
      }
      return run(input as T)
    },
  }
}

const website = readOnlyTool<Partial<Answers> & Pick<Answers, 'type' | 'pages'>>(
  'darwin_website_estimate',
  'Estimate a Darwin website build in AED. Optional extras default to none. Starting prices have no fixed upper bound. No enquiry is submitted.',
  {
    type: { type: 'string', enum: Object.keys(SITE_TYPES), description: 'Website package' },
    pages: { type: 'integer', minimum: 1, maximum: 40, description: 'Number of pages' },
    project: { type: 'string', enum: ['new', 'redesign'], description: 'New website or redesign' },
    cms: { type: 'boolean', description: 'Editable content (included for business and ecommerce)' },
    language: { type: 'boolean', description: 'Add a second language' },
    booking: { type: 'string', enum: Object.keys(PRICES.booking), description: 'No booking, third-party tool or custom payments' },
    motion: { type: 'boolean', description: 'Add 3D and motion' },
    copy: { type: 'boolean', description: 'Include copywriting for every page' },
    branding: { type: 'string', enum: Object.keys(PRICES.branding), description: 'Additional brand identity work' },
    largeCatalogue: { type: 'boolean', description: 'Shop with more than 100 products' },
  },
  ['type', 'pages'],
  input => {
    if (input.largeCatalogue && input.type !== 'ecommerce') throw new TypeError('Large catalogues require ecommerce')
    return { currency: 'AED', ...estimate({ ...DEFAULT_ANSWERS, ...input }), path: '/tools/website-cost-calculator' }
  },
)

const labels: Record<keyof Inputs, string> = {
  enquiries: 'Monthly enquiries', missedPct: 'Percentage missed or answered too late',
  convPct: 'Percentage of answered enquiries that convert', avgSale: 'Average sale in USD',
  marginPct: 'Gross margin percentage', openQuotes: 'Unanswered quotes per month',
  adminHours: 'Hours of repetitive admin per week', hourlyCost: 'Staff cost in USD per hour',
}
const keys = Object.keys(LIMITS) as (keyof Inputs)[]
const ai = readOnlyTool<Inputs>(
  'darwin_ai_payback',
  'Compare three illustrative AI automation scenarios in USD. Supply all eight business figures. Payback excludes staff time. Null means no cash payback. No enquiry is submitted.',
  Object.fromEntries(keys.map(k => [k, {
    type: 'number', minimum: LIMITS[k].min, maximum: LIMITS[k].max, description: labels[k],
  }])) as Record<keyof Inputs, Field>,
  keys,
  input => ({
    currency: 'USD', path: '/tools/ai-profit-calculator',
    scenarios: outcomes(input).map(o => ({
      scenario: o.label, assumptions: SCENARIOS[o.key], build: o.build,
      monthlyRunningCost: o.running, monthlyNetCash: o.netCash, monthlyHoursSaved: o.hoursReleased,
      paybackMonths: o.paybackMonths, firstYearNetCash: o.firstYear,
    })),
  }),
)

export const webTools = [website, ai]
