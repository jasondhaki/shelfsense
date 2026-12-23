import { useState } from 'react'
import { usd } from '../lib/format'

/** A price that rolls like a shelf label when it changes: down for a cut, up for a rise. */
export default function RollingPrice({ value }: { value: number }) {
  const [last, setLast] = useState({ value, dir: '' })
  if (last.value !== value) setLast({ value, dir: value < last.value ? 'roll-down' : 'roll-up' })
  return (
    <span className="inline-block overflow-hidden align-bottom">
      <span key={value} className={`inline-block ${last.dir}`}>
        {usd(value)}
      </span>
    </span>
  )
}
