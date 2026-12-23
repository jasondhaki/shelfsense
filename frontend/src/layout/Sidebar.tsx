import { Leaf } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import LeafBranch from '../components/LeafBranch'
import WeekPlant from '../components/WeekPlant'
import { useLang, useT } from '../lib/i18n'
import { useSim } from '../store/simStore'
import { FOOT, NAV } from './nav'

function Item({ id, label, Icon }: (typeof NAV)[number]) {
  const page = useSim((s) => s.page)
  const setPage = useSim((s) => s.setPage)
  const on = page === id
  const t = useT()
  return (
    <li>
      <a
        href={`#/${id}`}
        onClick={(e) => {
          e.preventDefault()
          setPage(id)
        }}
        aria-current={on ? 'page' : undefined}
        className={`group flex items-center gap-3 rounded-xl border border-transparent px-3.5 py-2.5 text-[15px] font-semibold transition-colors ${
          on ? 'text-white' : 'text-white/80 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Icon
          size={20}
          aria-hidden
          strokeWidth={1.8}
          className={`transition duration-300 group-hover:-rotate-12 group-hover:scale-125 ${on ? 'scale-110 text-[#86EFAC]' : 'group-hover:text-[#86EFAC]'}`}
        />
        {t(label)}
      </a>
    </li>
  )
}

export default function Sidebar() {
  const page = useSim((s) => s.page)
  const setPage = useSim((s) => s.setPage)
  const lang = useLang((s) => s.lang)
  const t = useT()
  // one highlight for the whole menu, so it glides from the old page to the new one
  const nav = useRef<HTMLElement>(null)
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const a = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    setPill(a?.offsetParent ? { top: a.offsetTop, height: a.offsetHeight } : null)
  }, [page, lang])

  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col bg-gradient-to-b from-forest-900 to-forest-950 px-4 py-6 text-white lg:flex">
      <div className="side-leaves pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <LeafBranch className="-right-40 -top-10 h-[520px]" />
        <LeafBranch className="leaf-b -bottom-40 -left-44 h-[560px]" />
      </div>
      <a
        href="#/dashboard"
        onClick={(e) => {
          e.preventDefault()
          setPage('dashboard')
        }}
        aria-label={t('ShelfSense: go to dashboard')}
        className="group relative flex items-center gap-3 rounded-2xl px-2"
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#4ADE80] to-[#15803D] shadow-lg">
          <Leaf size={24} aria-hidden className="logo-leaf text-white" />
        </span>
        <div>
          <div className="text-xl font-extrabold leading-tight tracking-tight">ShelfSense</div>
          <div className="text-xs text-white/70">{t('Food Waste Zero')}</div>
        </div>
      </a>

      <nav ref={nav} aria-label={t('Main')} className="relative mt-8 flex min-h-0 flex-1 flex-col overflow-y-auto">
        {pill && (
          <span
            className="nav-pill absolute inset-x-0 top-0 rounded-xl border border-white/10 bg-forest-700"
            style={{ transform: `translateY(${pill.top}px)`, height: pill.height }}
            aria-hidden
          />
        )}
        <ul className="relative space-y-1">
          {NAV.map((n) => (
            <Item key={n.id} {...n} />
          ))}
        </ul>
        <hr className="mx-3 my-5 border-white/10" />
        <ul className="relative space-y-1">
          {FOOT.map((n) => (
            <Item key={n.id} {...n} />
          ))}
        </ul>
      </nav>
      <div className="relative">
        <WeekPlant />
      </div>
    </aside>
  )
}
