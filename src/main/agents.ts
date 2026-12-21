import { lstat, open, readdir } from 'node:fs/promises'
import path from 'node:path'
import * as turns from './turns.ts'

const minute = 60_000
// An open turn stops counting after this long without a new record. It has to be long enough for
// a slow build or test run, and it is also what finally lets go of a turn that waits for the
// user's approval or whose agent was closed halfway: the records do not tell those apart.
export const quietLimit = 60 * minute
// A record in a format we cannot read counts only while it is being written.
export const unknownLimit = 5 * minute
const windows = [256 * 1024, 4 * 1024 * 1024, 32 * 1024 * 1024]

type Source = {
  name: string
  root: string
  /** Deepest folder level below the root that can hold a record. */
  depth: number
  /** Which file, by its path below the root, is a record, and how to read it. */
  reader(parts: string[]): (() => turns.Reader) | null
  /** Folders that never lead to a record. */
  enter?(parts: string[]): boolean
}

export function sources(home: string, env: NodeJS.ProcessEnv = {}): Source[] {
  const claude = env.CLAUDE_CONFIG_DIR || path.join(home, '.claude')
  const codex = env.CODEX_HOME || path.join(home, '.codex')
  const jsonl = (name?: string) => !!name?.endsWith('.jsonl')
  return [
    {
      name: 'Claude Code',
      root: path.join(claude, 'projects'),
      depth: 6,
      enter: (parts) => parts.length < 3 || parts[2] === 'subagents',
      reader: (parts) =>
        !jsonl(parts.at(-1))
          ? null
          : parts.length === 2
            ? turns.claudeCode
            : parts[2] === 'subagents' && parts.at(-1)!.startsWith('agent-')
              ? turns.claudeSubagent
              : null,
    },
    {
      name: 'Codex',
      root: path.join(codex, 'sessions'),
      depth: 3,
      reader: (parts) => (jsonl(parts.at(-1)) ? turns.codex : null),
    },
    {
      name: 'GitHub Copilot CLI',
      root: path.join(home, '.copilot', 'session-state'),
      depth: 1,
      reader: (parts) => (parts[1] === 'events.jsonl' ? turns.copilot : null),
    },
    {
      name: 'Cursor',
      root: path.join(home, '.cursor', 'projects'),
      depth: 3,
      enter: (parts) => parts.length < 2 || parts[1] === 'agent-transcripts',
      reader: (parts) => (parts[3] === `${parts[2]}.jsonl` ? turns.cursor : null),
    },
    {
      name: 'Gemini CLI',
      root: path.join(home, '.gemini', 'tmp'),
      depth: 2,
      enter: (parts) => parts.length < 2 || parts[1] === 'chats',
      reader: (parts) =>
        parts.length === 3 && parts[2].startsWith('session-') && jsonl(parts[2])
          ? turns.gemini
          : null,
    },
    ...['antigravity', 'antigravity-cli', 'antigravity-ide'].map((client) => ({
      name: 'Antigravity',
      root: path.join(home, '.gemini', client, 'brain'),
      depth: 3,
      enter: (parts: string[]) =>
        parts.length === 1 ||
        parts.slice(1).join('/') === '.system_generated' ||
        parts[2] === 'logs',
      reader: (parts: string[]) => (parts[3] === 'transcript.jsonl' ? turns.antigravity : null),
    })),
  ]
}

async function lastTurn(file: string, size: number, read: () => turns.Reader) {
  const handle = await open(file, 'r')
  try {
    for (const window of windows) {
      const start = Math.max(0, size - window)
      const bytes = Buffer.alloc(size - start)
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, start)
      const lines = bytes.toString('utf8', 0, bytesRead).split('\n')
      if (start > 0) lines.shift()
      const reader = read()
      for (const line of lines.reverse()) {
        let row: turns.Row
        try {
          row = turns.record(JSON.parse(line))
        } catch {
          continue // A line still being written.
        }
        const turn = reader(row)
        if (turn) return turn
      }
      if (start === 0) return null
    }
    // More than 32 MB since the last sign of a turn starting or ending: a very long turn.
    return 'open'
  } finally {
    await handle.close()
  }
}

/** Finds the agents that are in the middle of a turn. Reads files only; never writes or connects. */
export class AgentWatcher {
  private sources: Source[]
  private known = new Map<string, { version: string; turn: turns.Turn | null }>()

  constructor(home: string, env?: NodeJS.ProcessEnv) {
    this.sources = sources(home, env)
  }

  async working(now = Date.now()): Promise<string[]> {
    const names = new Set<string>()
    const seen = new Set<string>()
    for (const source of this.sources) await this.visit(source, [], now, names, seen)
    for (const file of this.known.keys()) if (!seen.has(file)) this.known.delete(file)
    return [...names]
  }

  private async visit(
    source: Source,
    parts: string[],
    now: number,
    names: Set<string>,
    seen: Set<string>,
  ): Promise<void> {
    const directory = path.join(source.root, ...parts)
    // An agent that is not installed, or a session removed meanwhile, is simply not working.
    const entries = await readdir(directory, { withFileTypes: true }).catch(() => [])
    await Promise.all(
      entries.map(async (entry) => {
        const next = [...parts, entry.name]
        if (entry.isDirectory()) {
          if (next.length <= source.depth && (source.enter?.(next) ?? true))
            await this.visit(source, next, now, names, seen)
          return
        }
        const read = entry.isFile() && source.reader(next)
        if (!read) return
        const file = path.join(directory, entry.name)
        try {
          const { size, mtimeMs } = await lstat(file)
          const quiet = now - mtimeMs
          if (quiet > quietLimit) return
          seen.add(file)
          const version = `${size}:${mtimeMs}`
          let known = this.known.get(file)
          if (known?.version !== version) {
            known = { version, turn: await lastTurn(file, size, read) }
            this.known.set(file, known)
          }
          if (known.turn === 'open' || (known.turn === null && quiet <= unknownLimit))
            names.add(source.name)
        } catch {
          // Unreadable right now; the next check tries again.
        }
      }),
    )
  }
}
