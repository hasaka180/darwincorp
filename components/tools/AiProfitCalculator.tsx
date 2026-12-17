'use client'

import { useMemo, useState } from 'react'
import EstimateRequestForm from './EstimateRequestForm'
import {
  DEFAULT_INPUTS, LIMITS, SCENARIOS, TOOLS, clamp, months, outcomes, summary, toolsFor, usd,
  type Inputs, type ScenarioKey,
} from '@/lib/tools/ai-profit'
import base from './WebsiteCostCalculator.module.css'
import styles from './AiProfitCalculator.module.css'

function Field({ k, value, onChange, label, hint, prefix, suffix }: {
  k: keyof Inputs; value: number; onChange: (k: keyof Inputs, v: number) => void
  label: string; hint?: string; prefix?: string; suffix?: string
}) {
  const { min, max } = LIMITS[k]
  const invalid = !Number.isFinite(value) || value < min || value > max
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <span className={styles.input}>
        {prefix && <span className={styles.affix}>{prefix}</span>}
        <input type="number" inputMode="decimal" min={min} max={max} step="any" aria-invalid={invalid} aria-label={label} value={Number.isNaN(value) ? '' : value}
          onChange={ev => onChange(k, ev.target.value === '' ? NaN : Number(ev.target.value))} />
        {suffix && <span className={styles.affix}>{suffix}</span>}
      </span>
      {invalid && <span className={styles.error}>Enter a number from {min} to {max}.</span>}
      {hint && <span className={styles.fieldHint}>{hint}</span>}
    </label>
  )
}

export default function AiProfitCalculator({ source = 'tool:ai-profit-calculator', defaultCc }: { source?: string; defaultCc?: string }) {
  const [raw, setRaw] = useState<Inputs>(DEFAULT_INPUTS)
  const set = (k: keyof Inputs, v: number) => setRaw(prev => ({ ...prev, [k]: v }))
  const inputs = useMemo(() => clamp(raw), [raw])
  const invalid = (Object.keys(raw) as (keyof Inputs)[]).some(k => raw[k] !== inputs[k])
  const all = useMemo(() => outcomes(inputs), [inputs])
  const [pick, setPick] = useState<ScenarioKey>('expected')
  const o = all.find(x => x.key === pick)!
  const tools = toolsFor(inputs)
  const scenario = SCENARIOS[pick]
  const F = (k: keyof Inputs) => ({ k, value: raw[k], onChange: set })

  return (
    <div className={base.calc}>
      <div className={base.questions}>
        <fieldset>
          <legend><span>01</span>Enquiries</legend>
          <div className={styles.fields}>
            <Field {...F('enquiries')} label="Enquiries a month" hint="Calls, emails, forms and walk-ins" />
            <Field {...F('missedPct')} label="Missed or answered too late" suffix="%" hint="After hours, busy lines, slow replies" />
            <Field {...F('convPct')} label="Answered enquiries that buy" suffix="%" />
          </div>
        </fieldset>

        <fieldset>
          <legend><span>02</span>Sales</legend>
          <div className={styles.fields}>
            <Field {...F('avgSale')} label="Average sale" prefix="US$" />
            <Field {...F('marginPct')} label="Gross margin" suffix="%" hint="What's left after the cost of the goods or job" />
          </div>
        </fieldset>

        <fieldset>
          <legend><span>03</span>Quotes</legend>
          <div className={styles.fields}>
            <Field {...F('openQuotes')} label="Quotes a month that get no reply" hint="Sent, then never followed up or never answered" />
          </div>
        </fieldset>

        <fieldset>
          <legend><span>04</span>Repetitive work</legend>
          <div className={styles.fields}>
            <Field {...F('adminHours')} label="Hours a week on repetitive admin" hint="Across the team: re-typing orders, answering the same questions, preparing similar quotes" />
            <Field {...F('hourlyCost')} label="Cost of an hour" prefix="US$" hint="Wage plus on-costs" />
          </div>
        </fieldset>
      </div>

      <aside className={base.result} aria-live="polite">
        <div className={styles.switch} role="group" aria-label="Scenario">
          {(Object.keys(SCENARIOS) as ScenarioKey[]).map(k => (
            <button key={k} type="button" aria-pressed={pick === k} className={pick === k ? styles.active : ''} onClick={() => setPick(k)}>
              {SCENARIOS[k].label}
            </button>
          ))}
        </div>

        {invalid && <p role="alert">Check the highlighted values to see your estimate.</p>}
        <div hidden={invalid}>
          <span className={base.resultLabel}>Monthly cash impact after running costs</span>
          <p className={base.total}>{usd(o.netCash)}</p>
          <div className={styles.kpis}>
            <div><span>Pays back in</span><strong>{months(o.paybackMonths)}</strong></div>
            <div><span>First year, after the build</span><strong>{usd(o.firstYear)}</strong></div>
          </div>

          <ul className={base.lines}>
            <li><span>Missed enquiries answered</span><span>{usd(o.recoveredProfit)} / mo</span></li>
            <li><span>Unanswered quotes followed up</span><span>{usd(o.quoteProfit)} / mo</span></li>
            <li><span>Running costs</span><span>{usd(-o.running)} / mo</span></li>
            <li><span>Build ({tools.map(t => TOOLS[t].label.toLowerCase()).join(', ') || 'nothing to build'})</span><span>{usd(o.build)} once</span></li>
            <li><span>Staff time released</span><span>{Math.round(o.hoursReleased)} h / mo · {usd(o.timeValue)}</span></li>
          </ul>
          <p className={base.note}>
            This example assumes you recover {Math.round(scenario.recover * 100)}% of missed enquiries, win {Math.round(scenario.quoteLift * 100)}% of unanswered quotes
            and save {Math.round(scenario.adminShare * 100)}% of repetitive work. Payback uses gross profit less running costs. It excludes staff time, optional support and third-party subscriptions.
          </p>

          <a className={styles.report} download="darwin-ai-estimate.txt"
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(summary(inputs))}`}>Download all three scenarios ↓</a>
          <EstimateRequestForm
            source={source} service="AI profitability assessment" leadType="ai_profit_estimate" defaultCc={defaultCc}
            message={() => summary(inputs)} openLabel="Get a free AI profitability assessment" submitLabel="Send my numbers"
            sentText="Thank you. We have your numbers and will come back with where AI could pay for itself, and where it wouldn't." />
        </div>
      </aside>
    </div>
  )
}
