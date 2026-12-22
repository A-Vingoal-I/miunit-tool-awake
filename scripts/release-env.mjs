// Reads release credentials from a file outside the repository, <home>/.miunit-release/<name>.env
// or the file named by MIUNIT_RELEASE_ENV. The files hold NAME=value lines and are never committed.
import { existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function releaseEnv(name, required) {
  const file =
    process.env.MIUNIT_RELEASE_ENV ?? path.join(os.homedir(), '.miunit-release', `${name}.env`)
  if (!existsSync(file)) throw new Error(`Release credentials not found: ${file}`)
  const env = { ...process.env }
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (match)
      env[match[1]] = match[2]
        .replace(/^(["'])(.*)\1$/, '$2')
        .replace(/^(\$HOME|~)(?=\/|$)/, os.homedir())
  }
  const missing = required.filter((key) => !env[key])
  if (missing.length) throw new Error(`Missing in ${file}: ${missing.join(', ')}`)
  return env
}
