export const modes = ['off', 'agent', 'on', 'screen'] as const
export type Mode = (typeof modes)[number]

/** The agents whose session records show reliably whether a turn is still open. */
export const agentNames = ['Claude Code', 'Codex', 'Antigravity'] as const
export type AgentName = (typeof agentNames)[number]

export type Status = {
  mode: Mode
  /** The system confirmed that sleep is being prevented right now. */
  active: boolean
  /** The agents that are working. Only looked up in `agent` mode. */
  agents: AgentName[]
  onBattery: boolean
  platform: string
}

export type Api = {
  status(): Promise<Status>
  setMode(mode: Mode): Promise<Status>
  lockScreen(): Promise<void>
  fit(height: number): void
  hide(): void
  quit(): void
  openWebsite(): void
  onStatus(listener: (status: Status) => void): () => void
}
