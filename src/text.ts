import type { Mode, Status } from './shared.ts'

/** The name people see. */
export const appName = 'Miunit Awake'

/** `tag` names the situation a mode is for, so people can choose without reading further. */
export const modeText: Record<Mode, { name: string; tag: string; description: string }> = {
  off: {
    name: 'Off',
    tag: 'Follows system',
    description: 'Let the computer sleep by its own settings.',
  },
  agent: {
    name: 'While agents work',
    tag: 'Balanced',
    description:
      'Stay awake while an AI agent on this computer is working, then let it sleep to save power.',
  },
  on: {
    name: 'Always',
    tag: 'For remote access',
    description: `Stay awake whenever ${appName} is running, so you can reach this computer from your phone or another device, like a personal server.`,
  },
  screen: {
    name: 'Always, screen on',
    tag: 'For Computer Use',
    description: 'Keep the display on for agents that use the screen. It has to stay unlocked.',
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
