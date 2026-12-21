import type { Language } from './text.ts'

export const modes = ['off', 'agent', 'on', 'screen'] as const
export type Mode = (typeof modes)[number]

export type Status = {
  mode: Mode
  /** The system confirmed that sleep is being prevented right now. */
  active: boolean
  /** Names of the agents that are working. Only looked up in `agent` mode. */
  agents: string[]
  onBattery: boolean
  platform: string
  /** The language in use. */
  language: Language
  /** What the user chose. `system` follows the computer. */
  languageChoice: Language | 'system'
  systemLanguage: Language
}

/** Something that holds off sleep right now. */
export type Holder = {
  name: string
  /** This app itself. */
  self: boolean
  /** It keeps the screen on too, not only the computer awake. */
  screen: boolean
  reason:
    'request' | 'audio' | 'backup' | 'command' | 'bluetooth' | 'handoff' | 'display' | 'system'
  /** The system's own short activity. It ends by itself, so it does not count as a cause. */
  brief?: boolean
  startedBy?: string
  seconds?: number
  icon?: string
}
export type Report = {
  holders: Holder[]
  /** Windows shows the holders to administrators only, and the user has not agreed yet. */
  needsPermission: boolean
  /** Idle minutes until the screen turns off and the computer sleeps. 0 is never. */
  screenMinutes: number | null
  sleepMinutes: number | null
  onBattery: boolean
}

export type Api = {
  status(): Promise<Status>
  setMode(mode: Mode): Promise<Status>
  setLanguage(choice: Status['languageChoice']): Promise<Status>
  check(asAdministrator: boolean): Promise<Report>
  lockScreen(): Promise<void>
  fit(height: number): void
  hide(): void
  quit(): void
  openWebsite(): void
  onStatus(listener: (status: Status) => void): () => void
}
