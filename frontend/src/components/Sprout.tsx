/** Waiting state: a seedling that grows, holds and starts again. */
export default function Sprout() {
  return (
    <svg viewBox="0 0 80 80" className="mx-auto h-20 w-20" fill="none" aria-hidden>
      <path className="sprout-stem" pathLength={1} d="M40 66 C40 52 39 44 40 28" stroke="rgb(var(--c-accent))" strokeWidth="4" strokeLinecap="round" />
      <path className="sprout-leaf" style={{ transformOrigin: '40px 46px' }} d="M40 46 C28 46 21 39 20 28 C32 28 39 35 40 46 Z" fill="rgb(var(--c-accent))" />
      <path className="sprout-leaf sprout-leaf-b" style={{ transformOrigin: '40px 36px' }} d="M40 36 C40 24 47 17 59 16 C59 28 52 35 40 36 Z" fill="rgb(var(--c-ok))" />
      <path d="M18 66 H62" stroke="rgb(var(--c-line))" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}
