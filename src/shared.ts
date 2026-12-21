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

export type Api = {
  status(): Promise<Status>
  setMode(mode: Mode): Promise<Status>
  setLanguage(choice: Status['languageChoice']): Promise<Status>
  lockScreen(): Promise<void>
  fit(height: number): void
  hide(): void
  quit(): void
  openWebsite(): void
  onStatus(listener: (status: Status) => void): () => void
}
