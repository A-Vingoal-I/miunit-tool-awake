import {
  Activity,
  Battery,
  ChevronRight,
  Coffee,
  Info,
  LockKeyhole,
  MoonStar,
  Sun,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { agentNames, modes, type Api, type Mode, type Status } from '../shared.ts'
import { modeText, statusText } from '../text.ts'
import { Timeline } from './timeline.tsx'
import { Button, cn } from './ui.tsx'

declare global {
  interface Window {
    keepAwake: Api
  }
}
const api = window.keepAwake

const icons = {
  off: [MoonStar, 'text-violet-600 dark:text-violet-300'],
  agent: [Activity, 'text-accent-strong'],
  on: [Zap, 'text-teal-700 dark:text-teal-300'],
  screen: [Sun, 'text-amber-700 dark:text-amber-300'],
} as const
const sleepNote = 'Closing the lid or choosing Sleep still puts the computer to sleep.'

export function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const remove = api.onStatus(setStatus)
    void api.status().then(setStatus)
    return remove
  }, [])
  // The window is as tall as its content.
  useEffect(() => {
    if (!status) return
    const observer = new ResizeObserver(() => api.fit(page.current!.offsetHeight))
    observer.observe(page.current!)
    return () => observer.disconnect()
  }, [!status])

  const attempt = (work: Promise<unknown>, message: string) => {
    setError(null)
    work.catch(() => setError(message))
  }
  if (!status) return null
  const { mode, platform } = status
  return (
    <div ref={page}>
      <header className="drag flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"
        >
          <Coffee className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-base leading-6 font-semibold">Keep this computer awake</h1>
          <p className="flex flex-wrap items-center gap-x-3 text-[0.8rem] text-muted-foreground">
            <span aria-live="polite" className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  status.active ? 'bg-emerald-500' : 'bg-muted-foreground',
                )}
              />
              {statusText(status)}
            </span>
            {status.onBattery && (
              <span className="inline-flex items-center gap-1">
                <Battery aria-hidden className="size-4" />
                On battery power
              </span>
            )}
          </p>
        </div>
        <Button
          aria-label="Close window"
          className="size-7 self-start rounded-full"
          onClick={api.hide}
        >
          <X aria-hidden />
        </Button>
      </header>
      <main className="space-y-3 px-5 pt-4">
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <fieldset aria-label="Mode" className="grid grid-cols-4 gap-2">
          {modes.map((item) => (
            <ModeCard
              key={item}
              mode={item}
              selected={mode === item}
              onSelect={() =>
                attempt(api.setMode(item).then(setStatus), 'Could not save this setting.')
              }
            />
          ))}
        </fieldset>
        <p className="text-xs leading-5 text-muted-foreground">
          {modeText[mode].description}{' '}
          {status.onBattery && (mode === 'on' || mode === 'screen') && 'Uses more battery.'}
        </p>
        <Timeline mode={mode} />
        {mode === 'on' && platform === 'win32' ? (
          <Button
            variant="outline"
            onClick={() => attempt(api.lockScreen(), 'Could not lock the screen.')}
          >
            <LockKeyhole aria-hidden />
            Lock screen, keep working
          </Button>
        ) : mode === 'on' && platform === 'darwin' ? (
          <Note icon={<LockKeyhole />}>
            To lock and keep working, press Control-Command-Q or your keyboard&apos;s lock key.
          </Note>
        ) : mode === 'screen' ? (
          <Note icon={<TriangleAlert />} warning>
            No screen saver or auto-lock. Anyone nearby can use this computer. A work policy may
            still lock it.
          </Note>
        ) : mode === 'agent' ? (
          <>
            <ul aria-label="Supported agents" className="grid grid-cols-3 gap-2">
              {agentNames.map((name) => {
                const working = status.agents.includes(name)
                return (
                  <li
                    key={name}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        working ? 'bg-emerald-500' : 'bg-foreground/20',
                      )}
                    />
                    <span className="font-medium">{name}</span>
                    <span className="ml-auto text-muted-foreground">
                      {working ? 'Working' : 'Not working'}
                    </span>
                  </li>
                )
              })}
            </ul>
            <Note icon={<Info />}>
              Using another agent? Choose Always. Keep Awake only reads session files on this
              computer and sends nothing anywhere.
            </Note>
          </>
        ) : (
          <Note icon={<Info />}>{sleepNote}</Note>
        )}
        <Comparison />
      </main>
      <footer className="flex items-center gap-2 px-5 py-3 text-xs text-muted-foreground">
        <span className="flex-1">
          Closing this window keeps it running in the{' '}
          {platform === 'darwin' ? 'menu bar' : 'system tray'}.
        </span>
        <Button variant="link" className="text-xs" onClick={api.openWebsite}>
          By Miunit
        </Button>
        <Button variant="outline" className="text-xs" onClick={api.quit}>
          Quit
        </Button>
      </footer>
    </div>
  )
}

function ModeCard(props: { mode: Mode; selected: boolean; onSelect(): void }) {
  const [Icon, color] = icons[props.mode]
  const { name, description } = modeText[props.mode]
  return (
    <label
      className={cn(
        'relative flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1.5 py-2.5 text-center text-xs leading-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/60',
        props.selected ? 'border-accent bg-accent/5' : 'border-border hover:bg-muted/50',
      )}
    >
      <input
        type="radio"
        name="mode"
        aria-label={name}
        aria-description={description}
        className="absolute top-2 right-2 size-3.5 accent-accent outline-none"
        checked={props.selected}
        onChange={props.onSelect}
      />
      <Icon aria-hidden className={cn('mb-0.5 size-5', color)} />
      <span className="font-semibold">{name}</span>
      {props.mode === 'agent' && (
        <span className="rounded-md bg-accent/10 px-1.5 py-0.5 text-[10px] leading-3 font-medium text-accent-strong">
          Recommended
        </span>
      )}
    </label>
  )
}

function Note(props: { icon: ReactNode; warning?: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        'flex gap-2 text-xs leading-5 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0',
        props.warning
          ? 'text-amber-800 dark:text-amber-300'
          : 'text-muted-foreground [&_svg]:text-accent-strong',
      )}
    >
      {props.icon}
      <span>{props.children}</span>
    </p>
  )
}

const rows: [string, boolean, boolean, boolean][] = [
  ['Asleep', false, false, false],
  ['Locked', true, true, false],
  ['Screen off or screen saver', true, true, false],
  ['Screen on and unlocked', true, true, true],
]
function Comparison() {
  const title = 'Sleep, lock and screen off'
  return (
    <details className="group border-y border-border text-xs">
      <summary className="flex list-none items-center gap-1.5 rounded-sm py-3 font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
        <ChevronRight aria-hidden className="size-4 text-muted-foreground group-open:rotate-90" />
        {title}
        <span className="ml-auto font-normal text-muted-foreground">
          Only while Keep Awake is running
        </span>
      </summary>
      <table
        aria-label={title}
        className="mb-3 w-full table-fixed text-center leading-4 [&_td]:p-1.5 [&_th]:p-1.5 [&_th]:font-medium"
      >
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <td className="w-[31%]" />
            <th scope="col">Tasks keep running</th>
            <th scope="col">Remote access works</th>
            <th scope="col">Computer Use works</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(([name, ...values]) => (
            <tr key={name}>
              <th scope="row" className="text-left">
                {name}
              </th>
              {values.map((yes, index) => (
                <td key={index} className={yes ? '' : 'text-muted-foreground'}>
                  {yes ? 'Yes' : 'No'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-3 leading-5 text-muted-foreground">
        {sleepNote} Quit Keep Awake and your computer goes back to its own settings.
      </p>
    </details>
  )
}
