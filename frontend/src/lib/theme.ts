import { flushSync } from 'react-dom'
import { create } from 'zustand'
import { prefersReducedMotion } from './format'

export type Theme = 'light' | 'dark'
const KEY = 'shelfsense.theme'

function initial(): Theme {
  try {
    const t = localStorage.getItem(KEY)
    if (t === 'light' || t === 'dark') return t
  } catch {
    // storage blocked: fall back to the OS preference
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const apply = (t: Theme) => document.documentElement.classList.toggle('dark', t === 'dark')

/** Opens the new theme as a circle from the button that was pressed; a plain swap where the browser
 *  has no view transitions or the user prefers less motion. */
function wipe(swap: () => void, x: number, y: number) {
  if (!('startViewTransition' in document) || prefersReducedMotion()) return swap()
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document
    .startViewTransition(() => flushSync(swap))
    .ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => undefined) // skipped (hidden tab, second press): the theme has still changed
}

/** Light/dark choice: remembered per browser, defaults to the OS setting. */
export const useTheme = create<{ theme: Theme; toggle: (x: number, y: number) => void }>((set, get) => ({
  theme: initial(),
  toggle: (x, y) => {
    const theme: Theme = get().theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // not remembered, still applied
    }
    wipe(() => {
      apply(theme)
      set({ theme })
    }, x, y)
  },
}))

apply(useTheme.getState().theme)
