import type { Mode, Status } from './shared.ts'

/** The name people see. */
export const appName = 'Miunit Awake'

export const modeText: Record<Mode, { name: string; description: string }> = {
  off: { name: 'Off', description: 'Let the computer sleep by its own settings.' },
  agent: {
    name: 'While agents work',
    description: 'Stay awake while an AI agent on this computer is working, then let it sleep.',
  },
  on: { name: 'Always', description: `Stay awake whenever ${appName} is running.` },
  screen: {
    name: 'Always, screen on',
    description: 'Keep the display on for Computer Use. The agent needs an unlocked screen.',
  },
}

export function statusText({ mode, active, agents }: Status) {
  if (mode === 'off') return 'Off · not in effect'
  if (mode === 'agent' && !agents.length) return 'While agents work · no agent is working'
  if (!active) return `${modeText[mode].name} · the system did not accept the request`
  if (mode === 'agent')
    return `Awake · ${agents.join(', ')} ${agents.length > 1 ? 'are' : 'is'} working`
  return `${modeText[mode].name} · active now`
}
