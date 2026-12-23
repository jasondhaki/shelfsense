import { ArrowRight, CloudRain, ThermometerSun } from 'lucide-react'
import type { CSSProperties } from 'react'
import { atRisk, freshness } from '../lib/insights'
import { useT } from '../lib/i18n'
import { useSim } from '../store/simStore'
import type { EslView } from '../types/contracts'
import FoodGlyph from './FoodGlyph'

const OPEN_HOUR = 7 // same trading hours as backend/app/sim/state.py
const CLOSE_HOUR = 22
const DELIVERY_HOUR = 6
const BIN_KG = 220 // a full bin; a heavier week rescales both bins together
const DROP_KG = 4 // one bag falls per this many kg thrown away

const BIN = { top: 86, height: 62 }

/** The food thrown away so far. Fill height is kg on a scale both stores share. */
function Bin({ kg, full }: { kg: number; full: number }) {
  const level = Math.min(kg / full, 1) * BIN.height * 0.94
  const n = Math.floor(kg / DROP_KG)
  return (
    <g>
      <g clipPath="url(#ts-bin)">
        <g className="stage-ease" style={{ transform: `translateY(${kg > 0 ? -level : 10}px)` }}>
          <rect x="226" y={BIN.top + BIN.height} width="60" height={BIN.height + 8} fill="#8A6A45" />
          {[230, 241, 252, 263, 274, 283].map((x, i) => (
            <circle key={x} cx={x} cy={BIN.top + BIN.height + 1} r={i % 2 ? 7 : 5.5} fill={['#8A6A45', '#A9824F', '#75593A'][i % 3]} />
          ))}
        </g>
      </g>
      <path d="M228 86 L232 148 H280 L284 86" fill="#ffffff" fillOpacity=".14" stroke="#33473D" strokeWidth="3" strokeLinejoin="round" />
      <path d="M224 86 H288" stroke="#33473D" strokeWidth="5" strokeLinecap="round" />
      {/* keyed by count: each bag mounts, falls once and stays invisible, so no timers are needed */}
      {[n - 2, n - 1, n].map(
        (i) =>
          i > 0 && (
            <g key={i} className="bag-drop" style={{ '--land': `${70 - level}px`, animationDelay: `${(i % 3) * 110}ms` } as CSSProperties}>
              <path d={`M${244 + (i % 3) * 9} 58 q-9 5 -7 14 q8 5 16 0 q2 -9 -7 -14 Z`} fill="#6B5236" />
              <path d={`M${241 + (i % 3) * 9} 56 h6`} stroke="#4C3A26" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          ),
      )}
    </g>
  )
}

/** One storefront: every product on its shelves, a freshness bar under each, and the bin beside it. */
function Store({ rows, kg, full, open, ours }: { rows: EslView[]; kg: number; full: number; open: boolean; ours: boolean }) {
  const [a, b] = ours ? ['#1E7556', '#E9F7EF'] : ['#74838F', '#EEF1F3']
  return (
    <svg viewBox="0 0 300 152" preserveAspectRatio="xMidYMax meet" className="h-full w-full" aria-hidden>
      <rect x="16" y="46" width="196" height="106" rx="3" fill={ours ? '#F3F7F1' : '#E3E7EA'} />
      <rect x="12" y="38" width="204" height="10" rx="3" fill={ours ? '#0E4232' : '#55636E'} />
      {/* window; lit during trading hours */}
      <rect x="28" y="72" width="140" height="70" rx="2" className="stage-ease" fill={open ? '#FFF4D2' : '#33474F'} />
      <path d="M28 107 H168 M28 141 H168" stroke="#9A7B52" strokeWidth="3" />
      {rows.slice(0, 8).map((e, i) => {
        const x = 34 + (i % 4) * 34
        const y = i < 4 ? 76 : 110
        const f = freshness(e)
        const tone = atRisk(e) ? '#DC2626' : f < 0.5 ? '#D97706' : '#16A34A'
        return (
          <g key={e.sku_id} transform={`translate(${x} ${y})`}>
            <g className="stage-ease" style={{ opacity: e.on_hand ? 1 : 0.13 }}>
              <FoodGlyph sku={e.sku_id} />
            </g>
            <rect x="0" y="26.5" width="26" height="3" rx="1.5" fill="#CFC5AE" />
            <rect x="0" y="26.5" width="26" height="3" rx="1.5" fill={tone} className="stage-ease" style={{ transform: `scaleX(${f})` }} />
          </g>
        )
      })}
      <rect x="178" y="78" width="26" height="74" rx="2" className="stage-ease" fill={open ? '#FFE7A8' : '#2B3C44'} />
      <circle cx="199" cy="117" r="1.8" fill="#55636E" />
      {/* awning */}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${18 + i * 16} 48 h16 v15 a8 8 0 0 1 -16 0 Z`} fill={i % 2 ? b : a} />
      ))}
      <Bin kg={kg} full={full} />
    </svg>
  )
}

function Shopper({ i, wet }: { i: number; wet: boolean }) {
  const coat = ['#C2410C', '#1D4ED8', '#7C3AED', '#0F766E', '#BE185D'][i]
  const skin = ['#8D5B3F', '#E0AC82', '#5C3A28', '#C68B5F', '#F0C6A0'][i]
  return (
    <div className="walk absolute inset-x-0 bottom-0" style={{ animationDuration: `${17 + i * 3}s`, animationDelay: `${-i * 5.3}s` }}>
      <svg width="24" height="42" viewBox="0 0 24 42" className="walk-bob">
        {wet && <path d="M1 9 a10 9 0 0 1 20 0 Z M11 9 V24" fill={coat} stroke="#26343B" strokeWidth="1.2" />}
        <circle cx="11" cy={wet ? 14 : 11} r="4.5" fill={skin} />
        <path d="M6 32 V23 q0 -6 5 -6 t5 6 V32 Z" fill={coat} />
        <path className="leg" d="M9 31 V41" stroke="#26343B" strokeWidth="3" strokeLinecap="round" />
        <path className="leg leg-b" d="M13 31 V41" stroke="#26343B" strokeWidth="3" strokeLinecap="round" />
        <path d="M16 27 h6 v7 h-6 Z" fill="#D9B77E" />
      </svg>
    </div>
  )
}

function Truck({ warm }: { warm: boolean }) {
  return (
    <svg viewBox="0 0 86 46" className="w-[52px] sm:w-[86px]" aria-hidden>
      <rect x="2" y="4" width="54" height="32" rx="3" fill={warm ? '#FBE3D6' : '#F4F8F6'} stroke="#33473D" strokeWidth="1.5" />
      <path d="M58 14 h13 l9 10 v12 h-22 Z" fill={warm ? '#C2410C' : '#1E7556'} />
      <path d="M62 18 h8 l6 7 h-14 Z" fill="#CFE8F3" />
      {warm ? (
        <path d="M29 11 v12 m-4 5 a4 4 0 1 0 8 0 a4 4 0 0 0 -8 0" stroke="#C2410C" strokeWidth="3" strokeLinecap="round" fill="#C2410C" />
      ) : (
        <path d="M29 11 v18 M21 15.5 l16 9 M37 15.5 l-16 9" stroke="#4BA3C7" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {warm && <circle className="hazard" cx="79" cy="33" r="3" fill="#F59E0B" />}
      <circle cx="17" cy="38" r="6.5" fill="#26343B" />
      <circle cx="66" cy="38" r="6.5" fill="#26343B" />
      <circle cx="17" cy="38" r="2.5" fill="#B7C4BD" />
      <circle cx="66" cy="38" r="2.5" fill="#B7C4BD" />
    </svg>
  )
}

/** Both stores under one sky, drawn from the live snapshot: time of day, weather, deliveries, what is
 *  on each shelf and how much each store has thrown away. Shoppers and bags are illustrative; the
 *  shelves, bars, bins and numbers are the data. The scene freezes when the week is paused. */
export default function TwinStage() {
  const snap = useSim((s) => s.snapshot)
  const name = useSim((s) => s.profile.store)
  const setPage = useSim((s) => s.setPage)
  const t = useT()
  if (!snap) return null

  const { tick, kpis: k } = snap
  const hour = tick % 24
  const playing = snap.status === 'playing'
  const open = hour >= OPEN_HOUR && hour < CLOSE_HOUR
  const storm = snap.weather.storm_active
  const warm = snap.active_events.some((e) => e.type === 'cold_chain_delay')
  const dusk = (hour >= 5 && hour < 7) || (hour >= 17 && hour < 20)
  const night = hour < 5 || hour >= 20
  const full = Math.max(BIN_KG, k.waste_kg_a, k.waste_kg_b)
  const won = snap.status === 'finished' && (k.waste_reduction_pct ?? 0) > 0
  // one simulated hour per beat while playing at 1×, so the sun moves without stepping
  const beat = playing ? (snap.speed === 1 ? 1000 : 140) : 400
  const layer = 'stage-ease absolute inset-0'

  return (
    <section aria-labelledby="ts-title" className="zone overflow-hidden">
      <h2 id="ts-title" className="sr-only">
        {t('Both stores, live')}
      </h2>
      <div
        className={`stage relative h-[150px] overflow-hidden sm:h-[196px] ${playing ? '' : 'stage-paused'}`}
        style={{ '--beat': `${beat}ms`, '--truck': playing && snap.speed > 1 ? '.95s' : '4s' } as CSSProperties}
        aria-hidden
      >
        <div className="absolute inset-0 bg-gradient-to-b from-[#A9D8F0] to-[#E6F5EC]" />
        <div className={`${layer} bg-gradient-to-b from-[#7C8FC4] via-[#F2A77B] to-[#FBE0B5]`} style={{ opacity: dusk ? 1 : 0 }} />
        <div className={`${layer} stars bg-gradient-to-b from-[#0A1730] to-[#27405C]`} style={{ opacity: night ? 1 : 0 }} />
        {/* sun and moon share one wheel, a full turn a day, so days never jump back */}
        <div className="stage-spin absolute bottom-4 left-1/2 h-0 w-0" style={{ transform: `rotate(${(tick - 12) * 15}deg)` }}>
          <div className="absolute -left-5 -top-[135px] h-10 w-10 rounded-full bg-[#FFD35C] shadow-[0_0_44px_12px_rgba(255,211,92,0.55)] sm:-top-[176px]" />
          <div className="absolute -left-4 top-[104px] h-8 w-8 rounded-full bg-[#EEF2F7] shadow-[inset_7px_-3px_0_#C6D0DC] sm:top-[140px]" />
        </div>
        <div className={`${layer} bg-gradient-to-b from-[#465560] to-[#93A3AC]`} style={{ opacity: storm ? 0.92 : 0 }} />

        <div className="absolute inset-x-0 bottom-0 h-5 bg-[#B9BFB4]" />
        <div className="absolute inset-x-0 bottom-0 h-2 bg-[#59645F]" />
        <svg width="0" height="0" className="absolute">
          <clipPath id="ts-bin">
            <path d="M228 40 V86 L232 148 H280 L284 86 V40 Z" />
          </clipPath>
        </svg>
        <div className="absolute inset-x-0 bottom-3 top-0 mx-auto grid max-w-[1240px] grid-cols-2 gap-2 px-1 sm:gap-24 sm:px-6">
          <Store rows={snap.esl_a} kg={k.waste_kg_a} full={full} open={open} ours={false} />
          <Store rows={snap.esl} kg={k.waste_kg_b} full={full} open={open} ours />
        </div>
        <div className={`${layer} bg-[#0A1730]`} style={{ opacity: night ? 0.28 : 0 }} />

        <div className="stage-ease absolute inset-x-0 bottom-1 max-sm:scale-90" style={{ opacity: open ? 1 : 0 }}>
          {(storm ? [0, 2] : [0, 1, 2, 3, 4]).map((i) => (
            <Shopper key={i} i={i} wet={storm} />
          ))}
        </div>
        {warm ? (
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
            <Truck warm />
          </div>
        ) : (
          tick >= DELIVERY_HOUR && (
            <div key={Math.floor((tick - DELIVERY_HOUR) / 24)} className="truck-run absolute inset-x-0 bottom-0">
              <Truck warm={false} />
            </div>
          )
        )}
        {storm && <div className="rain absolute -inset-x-10 -top-32 bottom-0" />}
      </div>

      {/* what the picture says, as text */}
      <div className="relative grid grid-cols-2 divide-x divide-line border-t border-line/70">
        {(
          [
            [t('Baseline twin'), k.waste_kg_a, 'bg-baseline'],
            [name, k.waste_kg_b, 'bg-accent'],
          ] as const
        ).map(([label, kg, dot], i) => (
          <div key={i} className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-2.5 px-3 py-2 text-center">
            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
              <span className="truncate">{label}</span>
            </span>
            <span className="whitespace-nowrap text-sm text-muted">
              <strong className="text-base font-extrabold text-text">{kg.toFixed(1)} kg</strong> {t('thrown away')}
            </span>
          </div>
        ))}
      </div>
      {(storm || warm || won) && (
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-line/70 px-4 py-2 text-center text-sm font-semibold">
          {storm && (
            <span className="inline-flex items-center gap-2 text-agent-demand">
              <CloudRain size={16} aria-hidden /> {t('Rainstorm: fewer shoppers reach either store')}
            </span>
          )}
          {warm && (
            <span className="inline-flex items-center gap-2 text-warn">
              <ThermometerSun size={16} aria-hidden /> {t('A delivery is running warm: it will spoil before its label says')}
            </span>
          )}
          {won && (
            <span className="week-won inline-flex flex-wrap items-center justify-center gap-x-4">
              <span className="text-lg font-extrabold tracking-tight">
                {t('Same shoppers, {pct}% less food wasted', { pct: (k.waste_reduction_pct ?? 0).toFixed(1) })}
              </span>
              <button type="button" className="link text-sm" onClick={() => setPage('analytics')}>
                {t('See what earned it')} <ArrowRight size={14} aria-hidden />
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  )
}
