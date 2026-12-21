import { Play, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Mode } from '../shared.ts'
import type { Key, Translate } from '../text.ts'
import { AwakeLandscape } from './landscape.tsx'
import './scene.css'
import { Button, cn } from './ui.tsx'

const phases = ['running', 'approval', 'finished'] as const
type Phase = (typeof phases)[number]

// An example task. It explains the modes and never drives the real status.
const keepsAwake = (mode: Mode, phase: Phase) =>
  mode === 'screen' || mode === 'on' || (mode === 'agent' && phase !== 'finished')

function explanation(mode: Mode, phase: Phase): Key {
  if (mode === 'off') return 'explainOff'
  if (mode === 'on') return 'explainOn'
  if (mode === 'screen') return phase === 'finished' ? 'explainScreenDone' : 'explainScreen'
  return phase === 'running'
    ? 'explainRunning'
    : phase === 'approval'
      ? 'explainApproval'
      : 'explainFinished'
}

export function Timeline({ mode, t }: { mode: Mode; t: Translate }) {
  const [phase, setPhase] = useState<Phase>('running')
  const [playing, setPlaying] = useState(false)
  // Pause on mode changes so the same phase can be compared across modes.
  useEffect(() => setPlaying(false), [mode])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => {
        const next = phases[phases.indexOf(phase) + 1]
        setPhase(next)
        if (next === 'finished') setPlaying(false)
      },
      phase === 'approval' ? 3400 : 2400,
    )
    return () => clearTimeout(timer)
  }, [phase, playing])

  const awake = keepsAwake(mode, phase)
  const scene = !awake ? 'sleep' : mode === 'screen' ? 'bright' : mode === 'on' ? 'lock' : 'work'
  const title = t('timelineTitle')
  return (
    <>
      <div role="group" aria-label={title} className="rounded-xl bg-muted/70 px-4 py-2.5">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <Button
            variant="link"
            onClick={() => {
              if (!playing) setPhase('running')
              setPlaying(!playing)
            }}
          >
            {playing ? <Square aria-hidden /> : <Play aria-hidden />}
            {t(playing ? 'stop' : 'play')}
          </Button>
        </div>
        <div className="grid grid-cols-3">
          {phases.map((step) => {
            const active = keepsAwake(mode, step)
            const selected = phase === step
            return (
              <Button
                key={step}
                aria-pressed={selected}
                className="flex-col gap-2 py-1.5 text-xs font-normal text-muted-foreground hover:bg-popover/70"
                onClick={() => {
                  setPlaying(false)
                  setPhase(step)
                }}
              >
                <span className={cn(selected && 'font-semibold text-foreground')}>{t(step)}</span>
                <span
                  aria-hidden
                  className={cn(
                    'relative h-1.5 w-[calc(100%-2px)] rounded-full',
                    active ? 'bg-accent' : 'bg-foreground/15',
                  )}
                >
                  {selected && (
                    <span className="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent bg-popover shadow-sm" />
                  )}
                </span>
                <span className={cn(active && 'font-medium text-accent-strong')}>
                  {!active
                    ? t('maySleep')
                    : mode === 'agent' && step === 'approval'
                      ? t('awakeHour')
                      : t('awake')}
                </span>
              </Button>
            )
          })}
        </div>
      </div>
      <div className="awake-scene" data-scene={scene}>
        <div aria-live="polite" aria-atomic="true" className="z-10 py-3 pl-4">
          <p className="text-xs text-muted-foreground">{t('preview', { stage: t(phase) })}</p>
          <h2 className="mt-1 text-base font-semibold tracking-tight">
            {!awake ? t('canSleep') : mode === 'screen' ? t('screenStays') : t('staysAwake')}
          </h2>
          <p className="mt-1 min-h-[3.375rem] text-xs leading-[1.125rem] text-pretty">
            {t(explanation(mode, phase))}
          </p>
        </div>
        <AwakeLandscape />
      </div>
    </>
  )
}
