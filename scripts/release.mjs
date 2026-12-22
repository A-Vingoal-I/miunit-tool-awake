// Builds the signed installers in release/: `npm run release:mac` on a Mac, `npm run release:win` on
// Windows. It uploads nothing; that is publish.mjs.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import path from 'node:path'
import { checkInstallers, checkPlatform, installers, version } from './installers.mjs'
import { releaseEnv } from './release-env.mjs'

const root = path.join(import.meta.dirname, '..')
const tool = (name) => path.join(root, 'node_modules', name)

/** Runs `work` with the signing keychain unlocked, and locks it again however that ends. */
function withKeychain(keychain, work) {
  if (!keychain) return work()
  if (!existsSync(keychain)) throw new Error(`Signing keychain not found: ${keychain}`)
  const security = (...args) => spawnSync('security', args, { stdio: 'inherit' }).status === 0
  const before = execFileSync('security', ['list-keychains', '-d', 'user'], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim().replace(/^"|"$/g, ''))
    .filter(Boolean)
  console.info('Unlock the signing keychain for this release:')
  if (!security('unlock-keychain', keychain)) throw new Error('The keychain stayed locked')
  // Ctrl-C ends the build; this process stays to lock the keychain.
  const ignore = () => undefined
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, ignore)
  try {
    // codesign finds an identity only in keychains of the search list.
    if (!before.includes(keychain))
      security('list-keychains', '-d', 'user', '-s', keychain, ...before)
    return work()
  } finally {
    if (!before.includes(keychain)) security('list-keychains', '-d', 'user', '-s', ...before)
    security('lock-keychain', keychain)
    for (const signal of ['SIGINT', 'SIGTERM']) process.off(signal, ignore)
    console.info('Signing keychain locked.')
  }
}

function build(platform, env) {
  const node = (...args) =>
    execFileSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' })
  // Windows starts .cmd files only through a shell, so the tools are run as Node scripts.
  node('--test', 'src/**/*.test.ts', 'scripts/*.test.mjs')
  node(tool('typescript/bin/tsc'), '--noEmit')
  node('scripts/build.mjs')
  node(tool('vite/bin/vite.js'), 'build')
  rmSync(path.join(root, 'release'), { recursive: true, force: true })
  node(
    tool('electron-builder/cli.js'),
    ...['--config', 'electron-builder.config.cjs', `--${platform}`],
    ...['--publish', 'never', '-c.forceCodeSigning=true'],
  )
}

// electron-builder signs and notarizes the app. The disk image around it needs the same.
function finishDiskImage(file, env) {
  const run = (command, ...args) => execFileSync(command, args, { env, stdio: 'inherit' })
  const keychain = env.MIUNIT_MAC_SIGN_KEYCHAIN
  run(
    'codesign',
    ...['--sign', env.MIUNIT_MAC_SIGN_IDENTITY, '--timestamp'],
    ...(keychain ? ['--keychain', keychain] : []),
    file,
  )
  run(
    'xcrun',
    ...['notarytool', 'submit', file, '--wait', '--key', env.APPLE_API_KEY],
    ...['--key-id', env.APPLE_API_KEY_ID, '--issuer', env.APPLE_API_ISSUER],
  )
  run('xcrun', 'stapler', 'staple', file)
}

function main(platform) {
  checkPlatform(platform)
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  if (git('status', '--porcelain')) throw new Error('Commit your changes before a release')
  console.info(`Miunit Awake ${version} from ${git('rev-parse', '--short', 'HEAD')}`)
  if (platform === 'mac') {
    const env = releaseEnv('mac', [
      'MIUNIT_MAC_SIGN_IDENTITY',
      'APPLE_API_KEY',
      'APPLE_API_KEY_ID',
      'APPLE_API_ISSUER',
    ])
    // electron-builder wants the certificate's name without its type.
    env.CSC_NAME = env.MIUNIT_MAC_SIGN_IDENTITY.replace(/^Developer ID Application:\s*/, '')
    if (env.MIUNIT_MAC_SIGN_KEYCHAIN) env.CSC_KEYCHAIN = env.MIUNIT_MAC_SIGN_KEYCHAIN
    withKeychain(env.MIUNIT_MAC_SIGN_KEYCHAIN, () => {
      build(platform, env)
      for (const { file } of installers(platform)) finishDiskImage(file, env)
    })
  } else {
    const files = [
      'MIUNIT_WINDOWS_SIGNTOOL',
      'MIUNIT_WINDOWS_SIGNING_DLIB',
      'MIUNIT_WINDOWS_SIGNING_METADATA',
    ]
    const env = releaseEnv('win', files)
    const absent = files.filter((name) => !existsSync(env[name]))
    if (absent.length) throw new Error(`These point at missing files: ${absent.join(', ')}`)
    build(platform, env)
  }
  console.info('\nSigned and checked:')
  for (const { file } of checkInstallers(platform)) console.info(`  ${file}`)
}

try {
  main(process.argv[2])
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
