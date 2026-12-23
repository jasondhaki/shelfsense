import { Moon, Sun } from 'lucide-react'
import { useT } from '../lib/i18n'
import { useTheme } from '../lib/theme'

export default function ThemeToggle({ className = 'grid h-11 w-11 place-items-center rounded-full text-text hover:bg-panel' }: { className?: string }) {
  const theme = useTheme((s) => s.theme)
  const toggle = useTheme((s) => s.toggle)
  const dark = theme === 'dark'
  const t = useT()
  return (
    <button type="button" className={className} onClick={(e) => {
        const b = e.currentTarget.getBoundingClientRect() // keyboard presses have no pointer position
        toggle(b.x + b.width / 2, b.y + b.height / 2)
      }} aria-label={t(dark ? 'Switch to light theme' : 'Switch to dark theme')} title={t(dark ? 'Light theme' : 'Dark theme')}>
      {dark ? <Sun size={22} aria-hidden strokeWidth={1.8} /> : <Moon size={22} strokeWidth={1.8} aria-hidden />}
    </button>
  )
}
