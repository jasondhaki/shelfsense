import { CloudRain, FastForward, Pause, Play, RotateCcw, StepForward } from 'lucide-react'
import { useState } from 'react'
import ColdChainPopover from '../components/ColdChainPopover'
import { CYCLE_TICKS, simClock } from '../lib/format'
import { useT } from '../lib/i18n'
import { useSim } from '../store/simStore'

const DEBUG = new URLSearchParams(location.search).has('debug')

/** Week playback and disruption triggers — the demo's controls, on every tab. */
export default function SimBar() {
  const snap = useSim((s) => s.snapshot)
  const control = useSim((s) => s.control)
  const triggerEvent = useSim((s) => s.triggerEvent)
  const [confirmReset, setConfirmReset] = useState(false)
  const t = useT()

  if (!snap) return <div className="zone h-[58px]" aria-busy />

  const finished = snap.status === 'finished'
  const playing = snap.status === 'playing'
  const storm = snap.active_events.find((e) => e.type === 'rainstorm')
  const stormLeft = storm?.active_until_tick != null ? storm.active_until_tick - snap.tick : 0
  const coldPending = snap.active_events.some((e) => e.type === 'cold_chain_delay')

  return (
    <section aria-label={t('Simulation controls')} className="zone flex flex-wrap items-center gap-x-2 gap-y-3 p-4 lg:gap-x-4 lg:gap-y-2 lg:px-4 lg:py-2.5">
      <div className="flex flex-wrap items-center gap-1 max-lg:[&>.btn-icon]:h-10 max-lg:[&>.btn-icon]:w-10 lg:gap-1.5" role="group" aria-label={t('Playback')}>
        <button
          type="button"
          className={`btn-icon ${playing && snap.speed === 1 ? 'btn-on' : ''}`}
          aria-label={t('Play at 1 simulated hour per second')}
          disabled={finished}
          onClick={() => control('play')}
        >
          <Play size={15} aria-hidden />
        </button>
        <button
          type="button"
          className={`btn-icon ${playing && snap.speed > 1 ? 'btn-on' : ''}`}
          aria-label={t('Fast-forward')}
          disabled={finished}
          onClick={() => control('fast_forward')}
        >
          <FastForward size={15} aria-hidden />
        </button>
        <button type="button" className="btn-icon" aria-label={t('Pause')} disabled={!playing} onClick={() => control('pause')}>
          <Pause size={15} aria-hidden />
        </button>
        {DEBUG && (
          <button type="button" className="btn-icon" aria-label={t('Step one hour')} disabled={finished} onClick={() => control('step')}>
            <StepForward size={15} aria-hidden />
          </button>
        )}
        {confirmReset ? (
          <span className="ml-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold" role="alertdialog" aria-label={t('Confirm reset')}>
            {t('Restart the week?')}
            <button
              type="button"
              className="btn"
              autoFocus
              onClick={() => {
                setConfirmReset(false)
                void control('reset')
              }}
            >
              {t('Restart')}
            </button>
            <button
              type="button"
              className="btn"
              title={t('Rain on Day 2 10:00, cold-chain delay on Day 3, a Frame 3 scan on Day 4 14:00')}
              onClick={() => {
                setConfirmReset(false)
                void control('reset', { scenario: 'demo' })
              }}
            >
              {t('Demo script')}
            </button>
            <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
              {t('Keep run')}
            </button>
          </span>
        ) : (
          <button type="button" className="btn-icon" aria-label={t('Restart the week')} onClick={() => setConfirmReset(true)}>
            <RotateCcw size={15} aria-hidden />
          </button>
        )}
      </div>

      <div className="min-w-[230px] flex-1 max-lg:order-first max-lg:basis-full lg:max-w-xs">
        <div className="flex items-baseline justify-between gap-2 whitespace-nowrap text-sm font-bold lg:text-xs lg:font-semibold">
          <span>
            {t('Simulated week')} · <span className="text-accent">{simClock(snap.tick)}</span>
          </span>
          <span className="text-muted">
            {t('hour')} {snap.tick}/{CYCLE_TICKS}
          </span>
        </div>
        <div
          className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={t('Week progress')}
          aria-valuemin={0}
          aria-valuemax={CYCLE_TICKS}
          aria-valuenow={snap.tick}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] ease-linear"
            style={{ width: `${(snap.tick / CYCLE_TICKS) * 100}%`, transitionDuration: playing && snap.speed === 1 ? '1s' : '.15s' }}
          />
          <div className="week-days absolute inset-0" aria-hidden />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 max-lg:ml-auto max-lg:flex-col max-lg:items-stretch max-lg:border-l max-lg:border-line max-lg:pl-2 max-lg:[&_.btn]:px-2 lg:ml-auto" role="group" aria-label={t('Disruptions')}>
        <span className="hidden text-xs font-semibold text-muted lg:inline">{t('Test a disruption:')}</span>
        <button type="button" className="btn" disabled={finished || !!storm} onClick={() => triggerEvent('rainstorm')}>
          <CloudRain size={14} aria-hidden />
          {storm ? t('Storm: {h} h left', { h: stormLeft }) : t('Rainstorm')}
        </button>
        <ColdChainPopover
          skus={snap.esl}
          pending={coldPending}
          disabled={finished}
          onTrigger={(skus, immediate) => triggerEvent('cold_chain_delay', { skus, immediate })}
        />
      </div>
    </section>
  )
}
