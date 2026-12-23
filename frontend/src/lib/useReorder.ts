import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from './format'

/** Slides `[data-row]` children to their new place when `order` changes, so a product that has just
 *  become urgent is seen moving up the list. offsetTop/Left ignore running transforms, so a reorder
 *  in the middle of a slide still measures correctly. */
export function useReorder<E extends HTMLElement>(order: string) {
  const root = useRef<E>(null)
  const seen = useRef(new Map<string, { x: number; y: number }>())
  useLayoutEffect(() => {
    const before = seen.current
    const now = new Map<string, { x: number; y: number }>()
    const still = prefersReducedMotion()
    root.current?.querySelectorAll<HTMLElement>('[data-row]').forEach((el) => {
      if (!el.offsetParent) return // the other breakpoint's copy
      const id = el.dataset.row ?? ''
      const at = { x: el.offsetLeft, y: el.offsetTop }
      now.set(id, at)
      const was = before.get(id)
      if (still || !was || (was.x === at.x && was.y === at.y)) return
      el.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: 'none' }], {
        duration: 380,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      })
    })
    seen.current = now
  }, [order])
  return root
}
