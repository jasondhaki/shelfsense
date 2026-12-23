/** A stem with paired leaves, drawn once and reused behind the pages and the sidebar. */
export default function LeafBranch({ className }: { className: string }) {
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
