import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { Holder, Report } from '../shared.ts'

/** A holder before its icon is added. `file` is the app or program it belongs to. */
export type Found = Holder & { file?: string }
export type Findings = Omit<Report, 'holders' | 'onBattery'> & { holders: Found[] }

const run = (file: string, args: string[], timeout = 10_000) =>
  new Promise<string>((resolve, reject) =>
    execFile(file, args, { timeout, windowsHide: true, maxBuffer: 8 << 20 }, (error, stdout) =>
      error ? reject(error) : resolve(stdout),
    ),
  )

/** One row per app and reason: an app often holds several requests at once. */
function merge(found: Found[]) {
  const rows = new Map<string, Found>()
  for (const item of found) {
    const key = `${item.self}\n${item.name}\n${item.reason}\n${item.startedBy ?? ''}`
    const known = rows.get(key)
    if (!known) rows.set(key, { ...item })
    else {
      known.screen ||= item.screen
      known.seconds = Math.max(known.seconds ?? 0, item.seconds ?? 0) || undefined
    }
  }
  return [...rows.values()].sort((a, b) => Number(b.self) - Number(a.self))
}

// ---------- Mac ----------

type Processes = Map<number, { parent: number; file: string }>
export function parseProcesses(output: string): Processes {
  const processes: Processes = new Map()
  for (const line of output.split('\n')) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line)
    if (match) processes.set(Number(match[1]), { parent: Number(match[2]), file: match[3] })
  }
  return processes
}

/** The app a program belongs to: a helper deep inside Claude.app is shown as Claude. */
function owner(file: string) {
  const app = /^(.*?\/([^/]+)\.app)(?:\/|$)/.exec(file)
  return app ? { name: app[2], file: app[1], app: true } : { name: path.basename(file), file }
}

const screenTypes = new Set([
  'NoDisplaySleepAssertion',
  'PreventUserIdleDisplaySleep',
  'InternalPreventDisplaySleep',
])
const systemTypes = new Set([
  'NoIdleSleepAssertion',
  'PreventUserIdleSystemSleep',
  'PreventSystemSleep',
])

// Background programs of macOS that people may meet here, in words they know. powerd holds the screen
// for up to five minutes after an app lets go of it (`delayDisplayOff`), with a timer that ends it.
const systemNames: Record<string, { name: string; reason: Holder['reason'] }> = {
  bluetoothd: { name: 'Bluetooth', reason: 'bluetooth' },
  sharingd: { name: 'Handoff', reason: 'handoff' },
  useractivityd: { name: 'Handoff', reason: 'handoff' },
  powerd: { name: 'macOS', reason: 'display' },
}
// Their work normally takes seconds or minutes. One that lasts longer than this is a real cause.
const briefSeconds = 3600
const isSystem = (file = '') => /^\/(System|usr\/(libexec|sbin))\//.test(file) && !owner(file).app

/** Reads `pmset -g assertions`. Kinds that do not hold off idle sleep are left out. */
export function parseAssertions(output: string, processes: Processes, self: number): Found[] {
  const found: Found[] = []
  const lines = output.split('\n')
  lines.forEach((line, index) => {
    const match = /^\s+pid (\d+)\((.*?)\): \[\w+\] (\d+):(\d+):(\d+) (\w+) named: "(.*)"/.exec(line)
    if (!match) return
    const [, pidText, process, hours, minutes, secondsText, type, detail] = match
    if (!screenTypes.has(type) && !systemTypes.has(type)) return
    // macOS holds this one whenever the screen is on. It ends by itself when the screen turns off.
    if (process === 'powerd' && detail.includes('display is on')) return
    const seconds = Number(hours) * 3600 + Number(minutes) * 60 + Number(secondsText)
    let pid = Number(pidText)
    let reason: Holder['reason'] = 'request'
    if (process === 'coreaudiod') {
      reason = 'audio'
      const client = /Created for PID: (\d+)/.exec(lines[index + 1] ?? '')
      if (client) pid = Number(client[1])
    } else if (process === 'backupd') reason = 'backup'
    else if (process === 'caffeinate') reason = 'command'
    const program = processes.get(pid)
    let { name, file } = program ? owner(program.file) : { name: process, file: undefined }
    if (reason === 'backup') name = 'Time Machine'
    let brief = false
    if (reason === 'request' && (Object.hasOwn(systemNames, process) || isSystem(program?.file))) {
      ;({ name, reason } = systemNames[process] ?? { name, reason: 'system' })
      brief = seconds < briefSeconds
    }
    let startedBy: string | undefined
    if (reason === 'command') {
      // Name the nearest app above the command, or its direct parent when there is none.
      let parent = program && processes.get(program.parent)
      const nearest = parent && owner(parent.file).name
      for (let step = 0; parent && step < 20; step++) {
        const above = owner(parent.file)
        if (above.app) {
          startedBy = above.name
          break
        }
        parent = processes.get(parent.parent)
      }
      startedBy ??= nearest === 'launchd' ? undefined : nearest
    }
    found.push({
      name,
      file,
      self: pid === self,
      screen: screenTypes.has(type),
      reason,
      ...(brief && { brief }),
      startedBy,
      seconds,
    })
  })
  return merge(found)
}

/** Reads `pmset -g`: minutes, 0 for never. */
export function parseMacSettings(output: string) {
  const read = (name: string) => {
    const match = new RegExp(`^\\s*${name}\\s+(\\d+)`, 'm').exec(output)
    return match ? Number(match[1]) : null
  }
  const screenMinutes = read('displaysleep')
  const sleep = read('sleep')
  // A Mac does not sleep from being idle while its screen is on, so the later of the two counts.
  const sleepMinutes =
    sleep === null || screenMinutes === null
      ? sleep
      : sleep && screenMinutes
        ? Math.max(sleep, screenMinutes)
        : 0
  return { screenMinutes, sleepMinutes }
}

async function checkMac(self: number): Promise<Findings> {
  const [assertions, settings, processes] = await Promise.all([
    run('/usr/bin/pmset', ['-g', 'assertions']),
    run('/usr/bin/pmset', ['-g']),
    run('/bin/ps', ['-axo', 'pid=,ppid=,comm=']),
  ])
  return {
    holders: parseAssertions(assertions, parseProcesses(processes), self),
    ...parseMacSettings(settings),
    needsPermission: false,
  }
}

// ---------- Windows ----------

/** Reads `powercfg /q` for one setting. The texts are translated, the two values come last. */
export function parseWindowsMinutes(output: string, onBattery: boolean) {
  const values = [...output.matchAll(/0x([0-9a-f]{8})\s*$/gim)].slice(-2)
  if (values.length < 2) return null
  const seconds = parseInt(values[onBattery ? 1 : 0][1], 16)
  return seconds ? Math.max(1, Math.round(seconds / 60)) : 0
}

/**
 * Reads `powercfg /requests`. Headings may be translated, so sections go by their order. Fails when
 * sections are missing: an empty list would wrongly say that nothing prevents sleep.
 */
export function parseRequests(output: string, selfFile: string): Found[] {
  const found: Found[] = []
  let section = -1 // display, system, away mode, execution; later ones do not hold off sleep
  let afterBlank = true // a reason may end with a colon too, but only a heading follows a blank line
  for (const line of output.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (afterBlank && /^[^\s[].*[:：]\s*$/.test(line)) section++
    afterBlank = !line.trim()
    const match = /^\[[^\]]+\]\s+(.+?)\s*$/.exec(line)
    if (!match || section < 0 || section > 3) continue
    const file = match[1]
    const program = /^\\Device\\.*\.exe$/i.test(file)
    const base = program ? path.win32.basename(file) : file
    const audio = /audio/i.test(file) && !program
    found.push({
      name: program ? base.replace(/\.exe$/i, '') : base,
      self: program && base.toLowerCase() === path.win32.basename(selfFile).toLowerCase(),
      screen: section === 0,
      reason: audio ? 'audio' : 'request',
    })
  }
  if (section < 3) throw new Error('Could not read the list of power requests')
  return merge(found)
}

const system32 = (...parts: string[]) =>
  path.win32.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', ...parts)

async function windowsRequests(selfFile: string) {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'miunit-awake-'))
  try {
    const file = path.join(folder, 'requests.txt')
    const encode = (script: string) => Buffer.from(script, 'utf16le').toString('base64')
    const quote = (value: string) => `'${value.replaceAll("'", "''")}'`
    const powershell = system32('WindowsPowerShell', 'v1.0', 'powershell.exe')
    // Only this one command runs as administrator, after the user agrees in the Windows prompt.
    const inner = `& ${quote(system32('powercfg.exe'))} /requests | Out-File -Encoding utf8 -LiteralPath ${quote(file)}`
    const outer = `$ErrorActionPreference = 'Stop'; Start-Process -FilePath ${quote(powershell)} -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-NonInteractive','-EncodedCommand','${encode(inner)}'`
    await run(
      powershell,
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encode(outer)],
      120_000,
    )
    return parseRequests(await readFile(file, 'utf8'), selfFile)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

async function checkWindows(asAdministrator: boolean, onBattery: boolean): Promise<Findings> {
  const setting = async (group: string, name: string) =>
    parseWindowsMinutes(
      await run(system32('powercfg.exe'), ['/q', 'SCHEME_CURRENT', group, name]).catch(() => ''),
      onBattery,
    )
  const [screenMinutes, sleepMinutes, holders] = await Promise.all([
    setting('SUB_VIDEO', 'VIDEOIDLE'),
    setting('SUB_SLEEP', 'STANDBYIDLE'),
    asAdministrator ? windowsRequests(process.execPath) : [],
  ])
  return { holders, screenMinutes, sleepMinutes, needsPermission: !asAdministrator }
}

/** Finds out what holds off sleep right now. It only looks; it never stops or changes anything. */
export const check = (asAdministrator: boolean, onBattery: boolean) =>
  process.platform === 'win32' ? checkWindows(asAdministrator, onBattery) : checkMac(process.pid)
