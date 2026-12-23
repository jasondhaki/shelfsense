import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useT, type Key } from '../lib/i18n'
import type { Evidence, EvidenceArm } from '../types/contracts'

const TARGET = 30

const LABEL: Record<string, Key> = {
  full: 'Everything on',
  no_ordering: 'Without smart ordering',
  no_pricing: 'Without dynamic pricing',
  no_boxes: 'Without surplus boxes',
  no_vision: 'Without camera checks',
  no_learning: 'Without learning from today’s sales',
  half_response: 'Shoppers react half as much to discounts',
  strong_response: 'Shoppers react 1.5× as much',
  slow_boxes: 'Surplus boxes sell at a third of the rate',
  wild_demand: 'Demand is much harder to predict',
  all_borrowed: 'Every discounted extra sale is borrowed from later',
  constant_elasticity: 'A different price-response curve',
  worst_case: 'All four pessimistic assumptions together',
}

const pct = (x: number | null) => (x === null ? '—' : `${x.toFixed(0)}%`)

/** A table whose main column is a bar, so the numbers are readable without the chart. */
function ArmTable({ title, lead, arms }: { title: Key; lead: Key; arms: EvidenceArm[] }) {
  const t = useT()
  return (
    <div className="min-w-0">
      <h4 className="text-sm font-bold">{t(title)}</h4>
      <p className="text-xs text-muted">{t(lead)}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[520px] text-xs">
          <thead>
            <tr className="border-b border-line text-left font-semibold text-muted">
              <th scope="col" className="w-[34%] py-2" />
              <th scope="col" className="py-2">{t('Waste reduction, disrupted week')}</th>
              <th scope="col" className="py-2 pl-3 text-right">{t('Calm week')}</th>
              <th scope="col" className="py-2 pl-3 text-right">{t('Worst week')}</th>
              <th scope="col" className="py-2 pl-3 text-right">{t('Extra margin')}</th>
            </tr>
          </thead>
          <tbody>
            {arms.map((a) => {
              const label = LABEL[a.id]
              return (
                <tr key={a.id} className="border-b border-line/60">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">{label ? t(label) : a.id}</th>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <div className="relative h-4 flex-1" aria-hidden>
                        <div
                          className={`h-full rounded-r ${a.id === 'full' ? 'bg-accent' : 'bg-chart-a'}`}
                          style={{ width: `${Math.min(100, Math.max(0, a.waste_reduction_pct))}%` }}
                        />
                        <div className="absolute -inset-y-1 border-l border-dashed border-muted" style={{ left: `${TARGET}%` }} />
                      </div>
                      <span className="w-20 whitespace-nowrap tabular-nums">
                        <strong>{pct(a.waste_reduction_pct)}</strong>{' '}
                        <span className="text-muted">± {a.waste_reduction_sd.toFixed(0)}</span>
                      </span>
                    </div>
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums">{pct(a.calm_reduction_pct)}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">{pct(a.waste_reduction_min)}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">${a.margin_usd.toLocaleString('en-US')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Precomputed 20-seed runs: which agent earns the result, and whether it survives wrong assumptions. */
export default function EvidenceCard() {
  const [data, setData] = useState<Evidence | null>(null)
  const [failed, setFailed] = useState(false)
  const t = useT()

  useEffect(() => {
    let live = true
    api.evidence().then(
      (e) => live && setData(e),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [])

  const [main, held] = data?.benchmark ?? []
  return (
    <section aria-labelledby="ev-title" className="zone mt-5 p-4">
      <h3 id="ev-title" className="h-card">{t('Does it hold up?')}</h3>
      {!data || !main || !held ? (
        <p className="mt-2 text-sm text-muted" role="status">
          {t(failed ? 'Couldn’t load the benchmark.' : 'Loading the benchmark…')}
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-[80ch] text-sm text-muted">
            {t(
              'Averages over 20 simulated weeks, not your current run. With no disruptions ShelfSense cuts waste by {a}% ± {asd}; on {n} further weeks kept aside to check that result, by {b}% ± {bsd}.',
              {
                a: main.waste_reduction_pct.toFixed(1),
                asd: main.waste_reduction_sd.toFixed(1),
                n: 40,
                b: held.waste_reduction_pct.toFixed(1),
                bsd: held.waste_reduction_sd.toFixed(1),
              },
            )}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-6 2xl:grid-cols-2">
            <ArmTable
              title="What each agent contributes"
              lead="One mechanism at a time goes back to the baseline store’s rule."
              arms={data.ablation}
            />
            <ArmTable
              title="What if our assumptions are wrong?"
              lead="One assumption about shoppers changes per row; everything else stays the same."
              arms={data.sensitivity}
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            {t('Dashed line: the 30% target. ± is the spread between weeks. Extra margin is vs the baseline store, disrupted week.')}
          </p>
        </>
      )}
    </section>
  )
}
