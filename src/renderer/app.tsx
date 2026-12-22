import {
  Activity,
  Battery,
  ChevronRight,
  Coffee,
  Info,
  Languages,
  LockKeyhole,
  MoonStar,
  PanelTop,
  Power,
  ScanSearch,
  Sun,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { modes, type Api, type Mode, type Status } from '../shared.ts'
import {
  appName,
  languages,
  modeText,
  statusText,
  translator,
  type Key,
  type Language,
  type Translate,
} from '../text.ts'
import logo from './miunit-logo.png'
import { SleepCheck } from './check.tsx'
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

export function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const remove = api.onStatus(setStatus)
    void api.status().then(setStatus)
    return remove
  }, [])
  // The window is as tall as its content. On a screen too small for that, only the middle scrolls.
  useEffect(() => {
    if (!status) return
    const height = (element: HTMLElement | null) => element!.getBoundingClientRect().height
    const observer = new ResizeObserver(() => {
      const bars = height(page.current) - height(scroller.current)
      api.fit(Math.ceil(bars + height(content.current)))
    })
    observer.observe(scroller.current!)
    observer.observe(content.current!)
    return () => observer.disconnect()
  }, [!status])
  // In braces: scrollTo returns a promise, and React would call a returned value as a cleanup.
  useEffect(() => {
    void scroller.current?.scrollTo(0, 0)
  }, [checking])

  useEffect(() => {
    if (status) document.documentElement.lang = status.language
  }, [status?.language])

  const attempt = (work: Promise<unknown>, message: string) => {
    setError(null)
    work.catch(() => setError(message))
  }
  if (!status) return null
  const { mode, platform } = status
  const t = translator(status.language)
  return (
    <div ref={page} className="flex h-screen flex-col">
      <header className="drag flex shrink-0 items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
        <img src={logo} alt="Miunit" draggable={false} className="size-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-base leading-6 font-semibold">
            <Coffee aria-hidden className="size-[18px] shrink-0 text-accent" />
            {appName}
          </h1>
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
                {t('battery')}
              </span>
            )}
          </p>
        </div>
        <div className="no-drag flex items-center self-start">
          <Languages aria-hidden className="size-3.5 text-muted-foreground" />
          <select
            aria-label={t('language')}
            title={t('language')}
            className="field-sizing-content h-7 cursor-pointer rounded-md px-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            value={status.languageChoice}
            onChange={(event) =>
              attempt(
                api.setLanguage(event.target.value as Status['languageChoice']).then(setStatus),
                t('saveError'),
              )
            }
          >
            <option value="system">
              {t('languageSystem', { language: languages[status.systemLanguage].name })}
            </option>
            {(Object.keys(languages) as Language[]).map((id) => (
              <option key={id} value={id}>
                {languages[id].name}
              </option>
            ))}
          </select>
        </div>
        <Button
          aria-label={t('close')}
          title={t('close')}
          className="size-7 self-start rounded-full"
          onClick={api.hide}
        >
          <X aria-hidden />
        </Button>
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        <div ref={content} className="flow-root">
          {checking ? (
            <SleepCheck status={status} onBack={() => setChecking(false)} />
          ) : (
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
                    t={t}
                    selected={mode === item}
                    onSelect={() => attempt(api.setMode(item).then(setStatus), t('saveError'))}
                  />
                ))}
              </fieldset>
              <p className="text-xs leading-5 text-muted-foreground">
                {modeText(t, mode).description}{' '}
                {status.onBattery && (mode === 'on' || mode === 'screen') && t('batteryMore')}{' '}
                {status.onBattery && mode !== 'off' && platform === 'win32' && t('batteryLimit')}
              </p>
              <Timeline mode={mode} t={t} />
              {mode === 'on' && platform === 'win32' ? (
                <Button variant="outline" onClick={() => attempt(api.lockScreen(), t('lockError'))}>
                  <LockKeyhole aria-hidden />
                  {t('lock')}
                </Button>
              ) : mode === 'on' && platform === 'darwin' ? (
                <Note icon={<LockKeyhole />}>{t('lockShortcut')}</Note>
              ) : mode === 'screen' ? (
                <Note icon={<TriangleAlert />} warning>
                  {t('screenWarning')}
                </Note>
              ) : mode === 'agent' ? (
                <Note icon={<Info />}>{t('agentsNote')}</Note>
              ) : (
                <Note icon={<Info />}>{t('sleepNote')}</Note>
              )}
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-left text-xs outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-accent/60"
                onClick={() => setChecking(true)}
              >
                <ScanSearch aria-hidden className="size-4 shrink-0 text-accent-strong" />
                <span className="flex-1 font-medium">{t('check_ask')}</span>
                <span className="font-medium text-accent-strong">{t('check_open')}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <Comparison t={t} />
            </main>
          )}
        </div>
      </div>
      <footer className="mx-5 flex shrink-0 items-center gap-2 border-t border-border py-3 text-xs text-muted-foreground">
        <span className="flex-1 whitespace-nowrap">
          {t('by')}
          <Button
            variant="link"
            className="text-xs underline"
            aria-label={t('website')}
            title="miunit.com"
            onClick={api.openWebsite}
          >
            Miunit
          </Button>
        </span>
        <Button variant="outline" onClick={api.quit}>
          <Power aria-hidden />
          {t('quit')}
        </Button>
        <Button variant="primary" onClick={api.hide}>
          <PanelTop aria-hidden className={platform === 'darwin' ? '' : 'rotate-180'} />
          {t(platform === 'darwin' ? 'keepRunningMac' : 'keepRunningOther')}
        </Button>
      </footer>
    </div>
  )
}

function ModeCard(props: { mode: Mode; t: Translate; selected: boolean; onSelect(): void }) {
  const [Icon, color] = icons[props.mode]
  const { name, tag, description } = modeText(props.t, props.mode)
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
        aria-description={`${tag}. ${description}`}
        className="absolute top-2 right-2 size-3.5 accent-accent outline-none"
        checked={props.selected}
        onChange={props.onSelect}
      />
      <Icon aria-hidden className={cn('mb-0.5 size-5', color)} />
      <span className="font-semibold">{name}</span>
      <span
        className={cn(
          'rounded-md px-1.5 py-0.5 text-[10px] leading-3 font-medium',
          props.selected ? 'bg-accent/10 text-accent-strong' : 'bg-muted text-muted-foreground',
        )}
      >
        {tag}
      </span>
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

const rows: [Key, boolean, boolean, boolean][] = [
  ['asleep', false, false, false],
  ['locked', true, true, false],
  ['screenOff', true, true, false],
  ['unlocked', true, true, true],
]
function Comparison({ t }: { t: Translate }) {
  const title = t('tableTitle')
  return (
    <details className="group border-t border-border text-xs">
      <summary className="flex list-none items-center gap-1.5 rounded-sm py-3 font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
        <ChevronRight aria-hidden className="size-4 text-muted-foreground group-open:rotate-90" />
        {title}
        <span className="ml-auto font-normal text-muted-foreground">{t('tableDuration')}</span>
      </summary>
      <table
        aria-label={title}
        className="mb-3 w-full table-fixed text-center leading-4 [&_td]:p-1.5 [&_th]:p-1.5 [&_th]:font-medium"
      >
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <td className="w-[31%]" />
            <th scope="col">{t('tasks')}</th>
            <th scope="col">{t('remote')}</th>
            <th scope="col">{t('use')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(([name, ...values]) => (
            <tr key={name}>
              <th scope="row" className="text-left">
                {t(name)}
              </th>
              {values.map((yes, index) => (
                <td key={index} className={yes ? '' : 'text-muted-foreground'}>
                  {t(yes ? 'yes' : 'no')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-3 leading-5 text-muted-foreground">
        {t('sleepNote')}
        <br />
        {t('quitNote')}
      </p>
    </details>
  )
}
