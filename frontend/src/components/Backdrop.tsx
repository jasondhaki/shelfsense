import type { CSSProperties } from 'react'
import { useSim } from '../store/simStore'

/** A stem with paired leaves, drawn once and reused at three sizes. */
function Branch({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 400 600" className={`leaf-shade absolute ${className}`} fill="currentColor">
      <path d="M196 0 C190 200 214 380 200 590 L206 590 C222 380 200 200 204 0 Z" />
      {[60, 160, 260, 360, 460].map((y, i) => (
        <g key={y} transform={`translate(200 ${y}) scale(${1 - i * 0.11})`}>
          <path d="M0 0 C-50 -46 -140 -40 -190 40 C-130 84 -40 66 0 0 Z" />
          <path d="M4 40 C54 -6 144 0 194 80 C134 124 44 106 4 40 Z" />
        </g>
      ))}
    </svg>
  )
}

// left %, top %, size px, seconds per drift
const MOTES = [
  [22, 82, 6, 23], [31, 58, 5, 31], [40, 94, 8, 27], [48, 60, 5, 35], [57, 88, 7, 25],
  [66, 76, 8, 33], [74, 97, 5, 29], [83, 70, 6, 37], [91, 90, 8, 26], [97, 62, 5, 32],
] as const

/** Page background: leaf shadows swaying in window light, with drifting pollen (fireflies in the
 *  dark theme). Decorative only. Blur is painted once; only transform and opacity animate.
 *  Holds still during fast-forward, when the data needs the frames. */
export default function Backdrop() {
  const fast = useSim((s) => s.snapshot?.status === 'playing' && s.snapshot.speed > 1)
  return (
    <div className={`backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden ${fast ? 'backdrop-still' : ''}`} aria-hidden>
      <div className="light-pool absolute -right-[10%] -top-[30%] h-[90vh] w-[70vw]" />
      <div className="light-pool light-pool-b absolute -bottom-[35%] left-[5%] h-[90vh] w-[65vw]" />
      <Branch className="-right-16 -top-24 h-[720px]" />
      <Branch className="leaf-b -bottom-48 -left-10 h-[680px] lg:left-[250px]" />
      <Branch className="leaf-c left-[46%] -top-52 h-[560px]" />
      {MOTES.map(([x, y, s, d], i) => (
        <span
          key={x}
          className="mote absolute rounded-full"
          style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDuration: `${d}s`, animationDelay: `${-i * 4.7}s` } as CSSProperties}
        />
      ))}
    </div>
  )
}
