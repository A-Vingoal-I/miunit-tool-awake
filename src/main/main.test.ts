import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { languages, matchLanguage } from '../text.ts'
import { AgentWatcher, quietLimit, unknownLimit } from './agents.ts'
import {
  parseAssertions,
  parseMacSettings,
  parseProcesses,
  parseRequests,
  parseWindowsMinutes,
} from './check.ts'
import { Power } from './power.ts'

const claude = (type: string, content: unknown, stop_reason?: string) => ({
  type,
  message: { content, stop_reason },
})
const event = (type: string) => ({ type: 'event_msg', payload: { type } })
const step = (type: string, status: string, tool_calls?: unknown[]) => ({
  type,
  status,
  tool_calls,
})
const tool = { type: 'tool_use', name: 'Bash' }
const result = [{ type: 'tool_result' }]
const prompt = claude('user', 'Fix it')
const call = (toolRequests: unknown[]) => [
  { type: 'user.message' },
  { type: 'assistant.turn_start' },
  { type: 'assistant.message', data: { toolRequests } },
  { type: 'assistant.turn_end' },
  { type: 'hook.end' },
]

// name, file below the home folder, a record of a working agent, records of finished ones
const cases: [string, string, unknown[], unknown[][]][] = [
  [
    'Claude Code',
    '.claude/projects/p/s.jsonl',
    [prompt, claude('assistant', [tool], 'tool_use'), claude('user', result)],
    [
      [prompt, claude('assistant', [{ type: 'text' }], 'end_turn'), { type: 'system' }],
      [prompt, claude('user', [{ type: 'text', text: '[Request interrupted by user]' }])],
      [
        prompt,
        claude('assistant', [], 'end_turn'),
        claude('user', '<command-name>/model</command-name>'),
      ],
    ],
  ],
  [
    'Claude Code',
    '.claude/projects/p/s/subagents/agent-1.jsonl',
    [prompt, claude('assistant', [tool], 'tool_use'), claude('user', result)],
    [
      [
        prompt,
        claude('assistant', [{ type: 'tool_use', name: 'SubagentHandback' }], 'tool_use'),
        claude('user', result),
      ],
    ],
  ],
  [
    'Codex',
    '.codex/sessions/2026/12/21/rollout-1.jsonl',
    [event('task_complete'), event('task_started'), { type: 'response_item' }],
    [
      [event('task_started'), event('task_complete'), event('thread_settings_applied')],
      [event('task_started'), event('turn_aborted')],
    ],
  ],
  [
    'GitHub Copilot CLI',
    '.copilot/session-state/s/events.jsonl',
    call([{ name: 'bash' }]),
    [call([]), [...call([{ name: 'bash' }]), { type: 'abort' }]],
  ],
  [
    'Cursor',
    '.cursor/projects/p/agent-transcripts/s/s.jsonl',
    [{ type: 'turn_ended' }, { role: 'user' }, { role: 'assistant' }],
    [[{ role: 'user' }, { type: 'turn_ended', status: 'success' }]],
  ],
  [
    'Gemini CLI',
    '.gemini/tmp/p/chats/session-1.jsonl',
    [{ id: '1', type: 'gemini', tokens: { total: 1 }, toolCalls: [{}] }],
    [[{ id: '1', type: 'gemini', tokens: { total: 1 } }, { $set: {} }]],
  ],
  [
    'Antigravity',
    '.gemini/antigravity-cli/brain/s/.system_generated/logs/transcript.jsonl',
    [step('USER_INPUT', 'DONE'), step('PLANNER_RESPONSE', 'DONE', [{}])],
    [[step('USER_INPUT', 'DONE'), step('PLANNER_RESPONSE', 'DONE')]],
  ],
]

async function withHome(run: (home: string) => Promise<void>) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'keep-awake-'))
  try {
    await run(home)
  } finally {
    await rm(home, { recursive: true })
  }
}
async function write(home: string, name: string, rows: unknown[]) {
  const file = path.join(home, name)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, rows.map((row) => JSON.stringify(row) + '\n').join(''))
  return file
}

test('tells a working agent from a finished one for every supported agent', async () => {
  for (const [name, file, working, finished] of cases)
    await withHome(async (home) => {
      const watcher = new AgentWatcher(home)
      assert.deepEqual(await watcher.working(), [], 'nothing installed')
      await write(home, file, working)
      assert.deepEqual(await watcher.working(), [name], file)
      for (const rows of finished) {
        await write(home, file, rows)
        assert.deepEqual(await watcher.working(), [], `${file} ${JSON.stringify(rows)}`)
      }
    })
})

test('lets go of a turn that stays quiet, and of an unknown format sooner', () =>
  withHome(async (home) => {
    const now = Date.now()
    const watcher = new AgentWatcher(home)
    const at = (file: string, quiet: number) =>
      utimes(file, new Date(now - quiet), new Date(now - quiet))
    const file = await write(home, '.claude/projects/p/s.jsonl', [prompt])
    await at(file, quietLimit - 1000)
    assert.deepEqual(await watcher.working(now), ['Claude Code'])
    await at(file, quietLimit + 1000)
    assert.deepEqual(await watcher.working(now), [])
    const unknown = await write(home, '.claude/projects/p/s.jsonl', [{ type: 'new-format' }])
    await at(unknown, unknownLimit - 1000)
    assert.deepEqual(await watcher.working(now), ['Claude Code'])
    await at(unknown, unknownLimit + 1000)
    assert.deepEqual(await watcher.working(now), [])
  }))

test('holds exactly the system request each mode needs', () => {
  const held = new Map<number, string>()
  let id = 0
  let accept = true
  const power = new Power({
    start: (type) => (accept && held.set(++id, type), id),
    stop: (blocker) => held.delete(blocker),
    isStarted: (blocker) => held.has(blocker),
  })
  const apply = (...input: Parameters<Power['apply']>) => [power.apply(...input), ...held.values()]
  assert.deepEqual(apply('off', true), [false])
  assert.deepEqual(apply('agent', false), [false])
  assert.deepEqual(apply('agent', true), [true, 'prevent-app-suspension'])
  assert.deepEqual(apply('on', false), [true, 'prevent-app-suspension'])
  assert.deepEqual(apply('screen', false), [true, 'prevent-display-sleep'])
  assert.deepEqual(apply('off', false), [false])
  accept = false
  assert.deepEqual(apply('on', false), [false], 'a refused request is not reported as active')
})

test('offers complete text in every language and follows the system language', () => {
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
  const english = Object.entries(languages.en.text)
  for (const [id, { text }] of Object.entries(languages)) {
    assert.deepEqual(Object.keys(text), Object.keys(languages.en.text), id)
    for (const [key, value] of english)
      assert.deepEqual(
        placeholders(text[key as keyof typeof text]),
        placeholders(value),
        `${id} ${key}`,
      )
  }
  assert.deepEqual(
    ['zh-Hans-CN', 'zh-TW', 'pt-PT', 'de_DE', 'ja', 'ko-KR', undefined].map((locale) =>
      matchLanguage(locale),
    ),
    ['zh-Hans', 'zh-Hans', 'pt-BR', 'de', 'ja', 'en', 'en'],
  )
})

test('finds what holds off sleep on Mac and Windows', () => {
  const processes = parseProcesses(`
    1     0 /sbin/launchd
   10     1 /Applications/Claude.app/Contents/MacOS/Claude
   11    10 /Applications/Claude.app/Contents/Frameworks/Claude Helper.app/Contents/MacOS/Claude Helper
   12    11 /bin/zsh
   13    12 /usr/bin/caffeinate
   30     1 /usr/libexec/someworkd
   20     1 /Applications/Miunit Awake.app/Contents/MacOS/Miunit Awake
  `)
  const row = (pid: number, name: string, type: string, detail = 'x') =>
    `   pid ${pid}(${name}): [0x0010] 01:00:05 ${type} named: "${detail}"  `
  const mac = parseAssertions(
    [
      row(20, 'Miunit Awake', 'NoIdleSleepAssertion'),
      row(5, 'coreaudiod', 'PreventUserIdleSystemSleep', 'com.apple.audio.context'),
      '\tCreated for PID: 11. ',
      row(13, 'caffeinate', 'PreventUserIdleSystemSleep'),
      row(10, 'Claude', 'NoIdleSleepAssertion'),
      row(10, 'Claude', 'NoDisplaySleepAssertion'),
      row(3, 'powerd', 'PreventUserIdleSystemSleep', 'Powerd - Prevent sleep while display is on'),
      row(
        3,
        'powerd',
        'InternalPreventDisplaySleep',
        'com.apple.powermanagement.delayDisplayOff',
      ).replace('01:00:05', '00:02:05'),
      row(6, 'bluetoothd', 'PreventUserIdleSystemSleep', 'com.apple.BTStack'),
      row(30, 'someworkd', 'PreventUserIdleSystemSleep').replace('01:00:05', '00:00:05'),
      row(4, 'WindowServer', 'UserIsActive'),
    ].join('\n'),
    processes,
    20,
  )
  assert.deepEqual(
    mac.map(({ name, self, screen, reason, startedBy }) => [name, self, screen, reason, startedBy]),
    [
      ['Miunit Awake', true, false, 'request', undefined],
      ['Claude', false, false, 'audio', undefined],
      ['caffeinate', false, false, 'command', 'Claude'],
      ['Claude', false, true, 'request', undefined],
      ['macOS', false, true, 'display', undefined],
      ['Bluetooth', false, false, 'bluetooth', undefined],
      ['someworkd', false, false, 'system', undefined],
    ],
  )
  assert.deepEqual(
    mac.map(({ brief }) => !!brief),
    // Bluetooth has lasted longer than an hour here, so it counts.
    [false, false, false, false, true, false, true],
  )
  assert.equal(mac[0].seconds, 3605)
  const settings = (sleep: number, screen: number) =>
    parseMacSettings(
      ` disksleep  5\n sleep   ${sleep} (sleep prevented by x)\n displaysleep  ${screen}`,
    )
  assert.deepEqual(settings(1, 10), { screenMinutes: 10, sleepMinutes: 10 })
  assert.deepEqual(settings(0, 10), { screenMinutes: 10, sleepMinutes: 0 })

  const windows = parseRequests(
    '\uFEFFDISPLAY:\r\n[PROCESS] \\Device\\HarddiskVolume3\\Program Files\\Chrome\\chrome.exe\r\nVideo Wake Lock\r\n\r\n' +
      'SYSTEM:\r\n[DRIVER] Realtek High Definition Audio (HDAUDIO\\FUNC_01)\r\nAn audio stream is currently in use.\r\n' +
      '[PROCESS] \\Device\\HarddiskVolume3\\App\\Miunit Awake.exe\r\n\r\nAWAYMODE:\r\nNone.\r\n\r\nEXECUTION:\r\nNone.\r\n\r\n' +
      'PERFBOOST:\r\n[DRIVER] Something else\r\n',
    'C:\\App\\Miunit Awake.exe',
  )
  assert.deepEqual(
    windows.map(({ name, self, screen, reason }) => [name, self, screen, reason]),
    [
      ['Miunit Awake', true, false, 'request'],
      ['chrome', false, true, 'request'],
      ['Realtek High Definition Audio (HDAUDIO\\FUNC_01)', false, false, 'audio'],
    ],
  )
  // Translated headings, one with a full-width colon, and a reason that ends like a heading.
  const translated = parseRequests(
    '显示：\r\n[PROCESS] \\Device\\HarddiskVolume3\\chrome.exe\r\n原因：\r\n\r\n系统:\r\n' +
      '[PROCESS] \\Device\\HarddiskVolume3\\backup.exe\r\n\r\n离开模式：\r\n无。\r\n\r\n执行：\r\n无。\r\n',
    'C:\\App\\Miunit Awake.exe',
  )
  assert.deepEqual(
    translated.map(({ name, screen }) => [name, screen]),
    [
      ['chrome', true],
      ['backup', false],
    ],
  )
  for (const unreadable of [
    '',
    'Access denied.\r\n',
    'DISPLAY:\r\nNone.\r\n\r\nSYSTEM:\r\nNone.\r\n',
  ])
    assert.throws(
      () => parseRequests(unreadable, 'x.exe'),
      'an unknown answer is not an empty list',
    )
  const query = '  GUID: 29f6\r\n  Max: 0xffffffff\r\n  AC: 0x00000708\r\n  DC: 0x00000000\r\n'
  assert.equal(parseWindowsMinutes(query, false), 30)
  assert.equal(parseWindowsMinutes(query, true), 0)
})
