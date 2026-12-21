import {
  AppWindow,
  ArrowLeft,
  Bluetooth,
  MonitorSmartphone,
  Coffee,
  Cog,
  HardDrive,
  Info,
  LoaderCircle,
  Monitor,
  MoonStar,
  Plug,
  BatteryMedium,
  RefreshCw,
  ShieldCheck,
  SquareTerminal,
  Volume2,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { Holder, Report, Status } from '../shared.ts'
import { appName, modeText, translator } from '../text.ts'
import logo from './miunit-logo.png'
import { Button, cn } from './ui.tsx'

const reasonIcons = {
  request: AppWindow,
  audio: Volume2,
  backup: HardDrive,
  command: SquareTerminal,
  bluetooth: Bluetooth,
  handoff: MonitorSmartphone,
  display: Monitor,
  system: Cog,
}

/** Shows what holds off sleep right now, with a one-line answer on top. */
export function SleepCheck({ status, onBack }: { status: Status; onBack(): void }) {
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState(true)
  const [failed, setFailed] = useState(false)
  const t = translator(status.language)

  const look = (asAdministrator: boolean) => {
    setBusy(true)
    setFailed(false)
    window.keepAwake
      .check(asAdministrator)
      .then(setReport, () => setFailed(true))
      .finally(() => setBusy(false))
  }
  useEffect(() => look(false), [])

  const time = (minutes: number, short = false) => {
    const unit = (value: number, name: 'day' | 'hour' | 'minute') =>
      new Intl.NumberFormat(status.language, {
        style: 'unit',
        unit: name,
        unitDisplay: short ? 'short' : 'long',
      }).format(value)
    if (minutes >= 1440 && short) return unit(Math.floor(minutes / 1440), 'day')
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return [hours && unit(hours, 'hour'), (rest || !hours) && unit(rest, 'minute')]
      .filter(Boolean)
      .join(' ')
  }
  const after = (minutes: number | null) =>
    minutes === null ? '–' : minutes ? t('check_after', { time: time(minutes) }) : t('check_never')

  const causes = report?.holders.filter((holder) => !holder.brief) ?? []
  const brief = report?.holders.filter((holder) => holder.brief) ?? []
  const row = (holder: Holder, index: number) => (
    <Row
      key={index}
      holder={holder}
      status={status}
      time={(seconds) => time(Math.floor(seconds / 60), true)}
    />
  )

  return (
    <main className="space-y-3 px-5 pt-3">
      <div className="flex items-center gap-1">
        <Button
          aria-label={t('check_back')}
          title={t('check_back')}
          className="size-7"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden className="size-4!" />
        </Button>
        <h2 className="flex-1 text-sm font-semibold">{t('check_title')}</h2>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => look(!!report && status.platform === 'win32' && !report.needsPermission)}
        >
          <RefreshCw aria-hidden className={busy ? 'animate-spin' : ''} />
          {t('check_again')}
        </Button>
      </div>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          {t('check_error')}
        </p>
      )}
      {!report ? (
        <div className="flex h-40 items-center justify-center text-muted-foreground">
          {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
        </div>
      ) : (
        <>
          <Summary report={report} status={status} time={time} />
          <section>
            <h3 className="mb-1.5 text-xs font-semibold">{t('check_settings')}</h3>
            <dl className="grid grid-cols-3 gap-2">
              <Fact
                icon={report.onBattery ? <BatteryMedium /> : <Plug />}
                name={t('check_power')}
                value={t(report.onBattery ? 'check_battery' : 'check_plugged')}
              />
              <Fact
                icon={<Monitor />}
                name={t('check_screenOff')}
                value={after(report.screenMinutes)}
              />
              <Fact
                icon={<MoonStar />}
                name={t('check_sleeps')}
                value={after(report.sleepMinutes)}
              />
            </dl>
          </section>
          <section>
            <h3 className="mb-1.5 text-xs font-semibold">{t('check_list')}</h3>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {causes.map(row)}
              {!causes.length && !report.needsPermission && (
                <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                  {t('check_empty')}
                </li>
              )}
              {report.needsPermission && (
                <li className="flex items-center gap-3 bg-muted/50 px-3 py-2.5 text-xs">
                  <ShieldCheck aria-hidden className="size-5 shrink-0 text-accent-strong" />
                  <span className="flex-1 leading-5 text-muted-foreground">
                    {t('check_permission')}
                  </span>
                  <Button variant="outline" disabled={busy} onClick={() => look(true)}>
                    {t('check_allow')}
                  </Button>
                </li>
              )}
            </ul>
          </section>
          {brief.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-xs font-semibold">{t('check_brief')}</h3>
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {brief.map(row)}
              </ul>
            </section>
          )}
          <p className="flex gap-2 border-b border-border pb-3 text-xs leading-5 text-muted-foreground">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
            {t('check_note')}
          </p>
        </>
      )}
    </main>
  )
}

function Summary(props: { report: Report; status: Status; time(minutes: number): string }) {
  const { report, status } = props
  const t = translator(status.language)
  const { sleepMinutes, needsPermission } = report
  const holders = report.holders.filter((holder) => !holder.brief)
  const names = (list: Holder[]) => {
    const unique = [...new Set(list.map(({ name }) => name))]
    return status.language === 'zh-Hans'
      ? unique.join('、')
      : new Intl.ListFormat(status.language).format(unique)
  }
  const screen = holders.filter((holder) => holder.screen)
  const awake = holders.length > 0 || sleepMinutes === 0
  const unknown = needsPermission && !awake
  const lines = holders.length
    ? [
        t('check_by', { apps: names(holders) }),
        screen.length > 0 && t('check_screenBy', { apps: names(screen) }),
        holders.some(({ self }) => self) &&
          (sleepMinutes === 0 || holders.some(({ self }) => !self)) &&
          t('check_others'),
      ]
    : [
        unknown
          ? t('check_unknown')
          : sleepMinutes === 0
            ? t('check_byNever')
            : sleepMinutes === null
              ? t('check_empty')
              : t('check_none', { time: props.time(sleepMinutes) }),
      ]
  if (!awake && report.holders.length) lines.push(t('check_briefLine'))
  const Icon = unknown ? ShieldCheck : awake ? Coffee : MoonStar
  return (
    <section
      aria-live="polite"
      className={cn(
        'flex items-center gap-4 rounded-xl px-4 py-4',
        unknown
          ? 'bg-muted'
          : awake
            ? 'bg-amber-500/10 dark:bg-amber-400/10'
            : 'bg-violet-500/10 dark:bg-violet-400/10',
      )}
    >
      <span
        className={cn(
          'flex size-12 shrink-0 items-center justify-center rounded-full bg-popover shadow-sm',
          unknown
            ? 'text-accent-strong'
            : awake
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-violet-600 dark:text-violet-300',
        )}
      >
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-base font-semibold">
          {t(
            unknown
              ? 'check_unknownTitle'
              : screen.length
                ? 'check_screenTitle'
                : awake
                  ? 'staysAwake'
                  : 'canSleep',
          )}
        </p>
        {lines.filter(Boolean).map((line) => (
          <p key={String(line)} className="text-xs leading-5 wrap-break-word">
            {line}
          </p>
        ))}
      </div>
    </section>
  )
}

function Fact({ icon, name, value }: { icon: ReactNode; name: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
        {icon}
        {name}
      </dt>
      <dd className="mt-0.5 text-[0.8rem] font-semibold">{value}</dd>
    </div>
  )
}

function Row(props: { holder: Holder; status: Status; time(seconds: number): string }) {
  const { holder, status } = props
  const t = translator(status.language)
  const Icon = reasonIcons[holder.reason]
  const image = holder.self ? logo : holder.icon
  const details = [
    holder.self
      ? `${t('check_self')} · ${modeText(t, status.mode).name}`
      : t(`check_${holder.reason}`),
    holder.startedBy && t('check_startedBy', { name: holder.startedBy }),
    holder.seconds !== undefined && holder.seconds >= 60 && props.time(holder.seconds),
  ]
  return (
    <li className="flex items-center gap-3 px-3 py-2 text-xs">
      {image ? (
        <img src={image} alt="" draggable={false} className="size-7 shrink-0" />
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Icon aria-hidden className="size-4" />
        </span>
      )}
      <div className="min-w-0 flex-1 leading-4">
        <p className="truncate text-[0.8rem] font-medium" title={holder.name}>
          {holder.self ? appName : holder.name}
        </p>
        <p className="text-muted-foreground">{details.filter(Boolean).join(' · ')}</p>
      </div>
      <span
        className={cn(
          'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] leading-3 font-medium',
          holder.brief
            ? 'bg-muted text-muted-foreground'
            : holder.screen
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              : 'bg-accent/10 text-accent-strong',
        )}
      >
        {t(
          holder.brief
            ? 'check_kindBrief'
            : holder.screen
              ? 'check_kindScreen'
              : 'check_kindSystem',
        )}
      </span>
    </li>
  )
}
