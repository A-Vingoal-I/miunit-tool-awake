import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  powerSaveBlocker,
  screen,
  shell,
  Tray,
} from 'electron'
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { modes, type Mode, type Report, type Status } from '../shared.ts'
import { appName, isLanguage, matchLanguage, modeText, statusText, translator } from '../text.ts'
import { AgentWatcher } from './agents.ts'
import { check as findHolders } from './check.ts'
import { Power } from './power.ts'

const checkEvery = 15_000
const mac = process.platform === 'darwin'
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
const asset = (name: string) => path.join(__dirname, '../assets', name)

let mode: Mode = 'agent'
let languageChoice: Status['languageChoice'] = 'system'
let agents: string[] = []
let active = false
let window: BrowserWindow | undefined
let tray: Tray | undefined
let quitting = false
let watcher: AgentWatcher
const power = new Power(powerSaveBlocker)

const isMode = (value: unknown): value is Mode => modes.includes(value as Mode)
const systemLanguage = () => matchLanguage(app.getPreferredSystemLanguages()[0])
const language = () => (languageChoice === 'system' ? systemLanguage() : languageChoice)
const status = (): Status => ({
  mode,
  active,
  agents,
  onBattery: powerMonitor.isOnBatteryPower(),
  platform: process.platform,
  language: language(),
  languageChoice,
  systemLanguage: systemLanguage(),
})

function loadSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile(), 'utf8'))
    if (isMode(saved.mode)) mode = saved.mode
    if (isLanguage(saved.language)) languageChoice = saved.language
  } catch {
    // First start, or a file that cannot be read: keep the defaults.
  }
}
const save = (change: { mode?: Mode; language?: Status['languageChoice'] }) =>
  writeFileSync(settingsFile(), JSON.stringify({ mode, language: languageChoice, ...change }))

function update() {
  active = power.apply(mode, agents.length > 0)
  const current = status()
  window?.webContents.send('status', current)
  if (!tray) return
  const t = translator(current.language)
  const name = `tray-${active ? 'awake' : 'idle'}${mac ? 'Template' : ''}.png`
  tray.setImage(nativeImage.createFromPath(asset(name)))
  tray.setToolTip(`${appName}: ${statusText(current)}`)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: statusText(current), enabled: false },
      { type: 'separator' },
      ...modes.map((item) => ({
        label: modeText(t, item).name,
        type: 'radio' as const,
        checked: item === mode,
        click: () => void setMode(item),
      })),
      { type: 'separator' },
      { label: t('open'), click: open },
      { label: t('quit'), click: () => app.quit() },
    ]),
  )
}

let checking: Promise<void> | undefined
function check() {
  if (mode !== 'agent') return Promise.resolve()
  checking ??= watcher
    .working()
    .then((names) => {
      if (mode !== 'agent' || names.join() === agents.join()) return
      agents = names
      update()
    })
    .finally(() => (checking = undefined))
  return checking
}

async function setMode(next: Mode) {
  save({ mode: next })
  mode = next
  agents = []
  // Look before showing the mode, so a working agent never sees a gap.
  if (next === 'agent') {
    await checking
    await check()
  }
  update()
  return status()
}

function setLanguage(next: Status['languageChoice']) {
  save({ language: next })
  languageChoice = next
  update()
  return status()
}

async function report(asAdministrator: boolean): Promise<Report> {
  const onBattery = powerMonitor.isOnBatteryPower()
  const { holders, ...findings } = await findHolders(asAdministrator, onBattery)
  // Without the list from Windows, this app at least knows about itself.
  if (findings.needsPermission && active)
    holders.push({ name: appName, self: true, screen: mode === 'screen', reason: 'request' })
  return {
    ...findings,
    onBattery,
    holders: await Promise.all(
      holders.map(async ({ file, ...holder }) => ({
        ...holder,
        name: holder.self ? appName : holder.name,
        icon: holder.self
          ? undefined
          : file?.endsWith('.app')
            ? await nativeImage.createThumbnailFromPath(file, { width: 64, height: 64 }).then(
                (icon) => icon.toDataURL(),
                () => undefined,
              )
            : undefined,
      })),
    ),
  }
}

function lockScreen() {
  const root = process.env.SystemRoot
  if (process.platform !== 'win32' || !root) throw new Error('Only available on Windows')
  return new Promise<void>((resolve, reject) =>
    execFile(
      path.join(root, 'System32', 'rundll32.exe'),
      ['user32.dll,LockWorkStation'],
      { windowsHide: true, timeout: 5000 },
      (error) => (error ? reject(error) : resolve()),
    ),
  )
}

function open() {
  if (window) {
    window.show()
    window.focus()
    return
  }
  window = new BrowserWindow({
    width: 688,
    height: 640,
    useContentSize: true,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: appName,
    icon: mac ? undefined : asset('icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    window?.hide()
  })
  window.on('closed', () => (window = undefined))
  void window.loadFile(path.join(__dirname, 'renderer/index.html'))
}

function registerCalls() {
  ipcMain.handle('status', status)
  ipcMain.handle('set-mode', (_event, value: unknown) => {
    if (!isMode(value)) throw new Error('Unknown mode')
    return setMode(value)
  })
  ipcMain.handle('set-language', (_event, value: unknown) => {
    if (value !== 'system' && !isLanguage(value)) throw new Error('Unknown language')
    return setLanguage(value)
  })
  ipcMain.handle('check', (_event, asAdministrator: unknown) => report(asAdministrator === true))
  ipcMain.handle('lock-screen', lockScreen)
  ipcMain.on('fit', (_event, height: unknown) => {
    if (!window || typeof height !== 'number' || !Number.isFinite(height)) return
    const area = screen.getDisplayMatching(window.getBounds()).workArea
    const next = Math.round(Math.min(Math.max(height, 200), area.height - 24))
    const [width, current] = window.getContentSize()
    if (next !== current) {
      window.setContentSize(width, next)
      const bounds = window.getBounds()
      const lowest = area.y + area.height - bounds.height
      if (bounds.y > lowest) window.setPosition(bounds.x, Math.max(area.y, lowest))
    }
    if (!window.isVisible() && !shown) {
      window.center()
      window.show()
      shown = true
    }
  })
  ipcMain.on('hide', () => window?.hide())
  ipcMain.on('quit', () => app.quit())
  ipcMain.on('open-website', () => void shell.openExternal('https://miunit.com'))
}
let shown = false

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', open)
  app.on('activate', open)
  app.on('before-quit', () => (quitting = true))
  // Closing the window leaves the tool running in the menu bar or system tray.
  app.on('window-all-closed', () => {})
  void app
    .whenReady()
    .then(async () => {
      app.setAppUserModelId('com.miunit.awake')
      // A packaged Mac app has this icon already.
      if (!app.isPackaged) app.dock?.setIcon(asset('icon.png'))
      watcher = new AgentWatcher(app.getPath('home'), process.env)
      loadSettings()
      registerCalls()
      tray = new Tray(nativeImage.createFromPath(asset(`tray-idle${mac ? 'Template' : ''}.png`)))
      if (!mac) tray.on('click', open)
      await check()
      update()
      powerMonitor.on('on-ac', update)
      powerMonitor.on('on-battery', update)
      setInterval(() => void check(), checkEvery)
      open()
    })
    .catch((error: unknown) => {
      dialog.showErrorBox(translator(language())('startError'), String(error))
      app.exit(1)
    })
}
