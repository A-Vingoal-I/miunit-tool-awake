// The installers of a release: the names electron-builder gives them, where they go on the download
// site, and the check that they are signed.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
export const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const site = 'https://download.miunit.com'
const folder = 'tools/awake'
const platforms = {
  mac: { system: 'darwin', type: 'application/x-apple-diskimage' },
  win: { system: 'win32', type: 'application/vnd.microsoft.portable-executable' },
}
// `{version}` becomes the version, or `latest` at the end for the address the website links to.
const names = {
  mac: ['Miunit-Awake-{version}-mac-arm64.dmg', 'Miunit-Awake-{version}-mac-x64.dmg'],
  win: ['Miunit-Awake-{version}-windows-x64-Setup.exe'],
}
const latestName = (name) =>
  name.replace('{version}-', '').replace(/(-Setup)?(\.\w+)$/, '-latest$1$2')

export const publicUrl = (key) => `${site}/${key}`

export function checkPlatform(platform) {
  if (!Object.hasOwn(platforms, platform ?? '')) throw new Error('Name the platform: mac or win')
  if (process.platform !== platforms[platform].system)
    throw new Error(`Run this on ${platform === 'mac' ? 'a Mac' : 'Windows'}`)
}

export const installers = (platform) =>
  names[platform].map((name) => {
    const file = name.replace('{version}', version)
    return {
      file: path.join(root, 'release', file),
      key: `${folder}/${file}`,
      latest: `${folder}/${latestName(name)}`,
      type: platforms[platform].type,
    }
  })

function run(command, args, options) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options })
  return { ok: result.status === 0, text: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() }
}

function checkMac(file) {
  const gatekeeper = ['-a', '-t', 'open', '--context', 'context:primary-signature', '-vv', file]
  const { ok, text } = run('spctl', gatekeeper)
  if (!ok || !text.includes('Notarized Developer ID'))
    throw new Error(`${path.basename(file)} is not signed and notarized:\n${text}`)
  if (!run('xcrun', ['stapler', 'validate', file]).ok)
    throw new Error(`${path.basename(file)} has no notarization ticket attached`)
}

function checkWindows(file) {
  // Windows PowerShell 5.1 fails to load its security module with PowerShell 7's module path.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'),
  )
  const powershell = path.win32.join(
    process.env.SystemRoot ?? 'C:\\Windows',
    'System32\\WindowsPowerShell\\v1.0\\powershell.exe',
  )
  const command = `(Get-AuthenticodeSignature -LiteralPath '${file.replaceAll("'", "''")}').Status`
  const { ok, text } = run(powershell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    env,
    timeout: 60_000,
  })
  if (!ok || text !== 'Valid')
    throw new Error(`${path.basename(file)} has no valid signature (${text || 'no answer'})`)
}

/** Fails unless every installer of this version exists and is signed. */
export function checkInstallers(platform) {
  const list = installers(platform)
  for (const { file } of list) {
    if (!existsSync(file)) throw new Error(`Not found, run release:${platform} first: ${file}`)
    if (platform === 'mac') checkMac(file)
    else checkWindows(file)
  }
  return list
}
