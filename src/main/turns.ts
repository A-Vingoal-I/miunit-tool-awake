// Whether the last turn of an agent's session is still open, read from the session record the
// agent keeps in the user's home folder. Rows arrive newest first. A reader answers as soon as
// one row settles it and returns null to see an older row. These formats come from real records,
// not from a published contract, so a row that is not recognized is skipped, never guessed at.
export type Turn = 'open' | 'ended'
export type Reader = (row: Row) => Turn | null
export type Row = Record<string, unknown>

export const record = (value: unknown): Row =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {}
const filled = (value: unknown) => Array.isArray(value) && value.length > 0

export const claudeCode = (): Reader => (row) => {
  if ((row.type !== 'user' && row.type !== 'assistant') || row.isMeta === true) return null
  const { content, stop_reason: stop } = record(row.message)
  const blocks = Array.isArray(content) ? content.map(record) : []
  if (row.type === 'assistant') {
    return stop === 'tool_use' || stop === 'pause_turn' || stop == null ? 'open' : 'ended'
  }
  const text = typeof content === 'string' ? content : String(blocks[0]?.text ?? '')
  if (text.startsWith('[Request interrupted by user')) return 'ended'
  // Slash commands such as /model leave rows without starting a turn.
  if (/^<(local-command-|command-name>|command-message>)/.test(text)) return null
  return 'open'
}

// A finished sub-agent's record stops at the result of this call instead of an `end_turn`.
export const claudeSubagent = (): Reader => {
  const read = claudeCode()
  let result = false
  return (row) => {
    const { content } = record(row.message)
    const blocks = Array.isArray(content) ? content.map(record) : []
    if (row.type === 'assistant' && blocks.some((block) => block.name === 'SubagentHandback'))
      return 'ended'
    if (!result && row.type === 'user' && blocks[0]?.type === 'tool_result') {
      result = true
      return null
    }
    return result && row.type === 'assistant' ? 'open' : read(row)
  }
}

export const codex = (): Reader => (row) => {
  if (row.type !== 'event_msg') return null
  switch (record(row.payload).type) {
    case 'task_started':
    case 'turn_started':
      return 'open'
    case 'task_complete':
    case 'turn_complete':
    case 'turn_aborted':
      return 'ended'
    default:
      return null
  }
}

// `assistant.turn_end` closes one model call. The turn is over when that call asked for no tools.
export const copilot = (): Reader => {
  let callEnded = false
  return (row) => {
    if (row.agentId !== undefined || row.checkpoint === true) return null
    const type = String(row.type)
    if (/^(abort|session\.(shutdown|completion_receipt|start|resume))$/.test(type)) return 'ended'
    if (type === 'assistant.turn_end') callEnded = true
    else if (type === 'assistant.message')
      return callEnded && !filled(record(row.data).toolRequests) ? 'ended' : 'open'
    else if (type === 'user.message') return 'open'
    else if (!callEnded && /^(assistant\.turn_start|tool\.|permission\.)/.test(type)) return 'open'
    return null
  }
}

export const cursor = (): Reader => (row) =>
  row.type === 'turn_ended'
    ? 'ended'
    : row.role === 'user' || row.role === 'assistant'
      ? 'open'
      : null

export const gemini = (): Reader => (row) => {
  if (typeof row.id !== 'string' || typeof row.type !== 'string') return null
  if (row.type === 'user') return 'open'
  if (row.type !== 'gemini') return 'ended'
  return Object.keys(record(row.tokens)).length && !filled(row.toolCalls) ? 'ended' : 'open'
}

export const antigravity = (): Reader => (row) => {
  if (typeof row.type !== 'string' || typeof row.status !== 'string') return null
  if (row.status === 'CANCELED') return 'ended'
  return row.type === 'PLANNER_RESPONSE' && row.status === 'DONE' && !filled(row.tool_calls)
    ? 'ended'
    : 'open'
}
