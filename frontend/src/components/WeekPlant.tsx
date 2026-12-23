import { CYCLE_TICKS } from '../lib/format'
import { useT } from '../lib/i18n'
import { useSim } from '../store/simStore'
import FoodGlyph from './FoodGlyph'

/** A point on the stem, p = share of the week (0 at the soil, 1 at the tip). */
const at = (p: number) => ({ x: 100 + 13 * Math.sin(p * Math.PI * 2), y: 142 - p * 112 })
const STEM = Array.from({ length: 29 }, (_, i) => at(i / 28))
  .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
  .join('')

/** The simulated week as a plant: the stem climbs each hour, a leaf opens for every finished day and
 *  it fruits when the week is complete. The kg below it is the food-diverted KPI, on every page. */
export default function WeekPlant() {
  const snap = useSim((s) => s.snapshot)
  const t = useT()
  if (!snap) return null
  const { tick } = snap
  const days = Math.floor(tick / 24)
  const steady = snap.status === 'playing' && snap.speed === 1
  return (
    <div className="hidden shrink-0 pt-3 [@media(min-height:700px)]:block">
      <svg viewBox="0 0 200 150" className="hidden w-full [@media(min-height:880px)]:block" aria-hidden>
        <path
          d={STEM}
          pathLength={1}
          fill="none"
          stroke="#4ADE80"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="1 2"
          className="transition-[stroke-dashoffset] ease-linear"
          style={{ strokeDashoffset: 1 - Math.max(tick / CYCLE_TICKS, 0.07), transitionDuration: steady ? '1s' : '.3s' }}
        />
        {Array.from({ length: 7 }, (_, i) => {
          const { x, y } = at((i + 1) / 7 - 0.03)
          const size = 1.05 - i * 0.07
          return (
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${i % 2 ? size : -size} ${size})`}>
              <g className={`plant-leaf ${i < days ? 'plant-leaf-open' : ''}`}>
                <path className="plant-sway" style={{ animationDelay: `${-i * 0.7}s` }} d="M0 0 C10 -20 34 -24 54 -12 C40 6 18 10 0 0 Z" fill={i % 2 ? '#22A55A' : '#34C46E'} />
              </g>
            </g>
          )
        })}
        {snap.status === 'finished' && (
          <g transform="translate(87 8)">
            <g className="plant-fruit">
              <FoodGlyph sku="TOMA-01" />
            </g>
          </g>
        )}
        <path d="M52 143 Q100 131 148 143 Z" fill="#5B4028" />
      </svg>
      <div className="flex items-end justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-xs text-white/70">{t('Food diverted')}</div>
          <div className="text-lg font-extrabold leading-tight tracking-tight">{snap.kpis.food_diverted_kg.toFixed(1)} kg</div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-white/80">{t('Day {n}', { n: Math.min(days + 1, 7) })}/7</span>
      </div>
    </div>
  )
}
