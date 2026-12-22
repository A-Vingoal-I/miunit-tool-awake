// Uploads the signed installers in release/ to the download site: `npm run publish:mac` on a Mac,
// `npm run publish:win` on Windows. Add `-- --dry-run` to check and list them only.
import { readFileSync } from 'node:fs'
import { checkInstallers, checkPlatform, publicUrl, version } from './installers.mjs'
import { r2 } from './r2.mjs'
import { releaseEnv } from './release-env.mjs'

async function isOnline(key, bytes) {
  // The query passes the cache, which may remember that the file was missing.
  const response = await fetch(`${publicUrl(key)}?check=${Date.now()}`, { cache: 'no-store' })
  return response.ok && Buffer.from(await response.arrayBuffer()).equals(bytes)
}
async function checkOnline(key, bytes) {
  if (!(await isOnline(key, bytes)))
    throw new Error(`The file online is not the uploaded one: ${publicUrl(key)}`)
}

async function main(platform, dryRun) {
  checkPlatform(platform)
  const list = checkInstallers(platform).map((item) => ({
    ...item,
    bytes: readFileSync(item.file),
  }))
  console.info(`${dryRun ? 'Would publish' : 'Publishing'} Miunit Awake ${version}:`)
  for (const { key, latest, bytes } of list)
    console.info(
      `  ${publicUrl(key)} (${(bytes.length / 1e6).toFixed(1)} MB)\n  ${publicUrl(latest)}`,
    )
  if (dryRun) return
  const bucket = r2(
    releaseEnv('r2', ['R2_ENDPOINT', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY']),
  )
  // A version that people may have downloaded is never replaced. The same file, from an upload that
  // stopped halfway, is kept.
  const missing = []
  for (const item of list)
    if (!(await bucket.exists(item.key))) missing.push(item)
    else if (!(await isOnline(item.key, item.bytes)))
      throw new Error(
        `Already published with other contents: ${publicUrl(item.key)}\nRaise the version in package.json.`,
      )
  for (const { key, type, bytes } of missing) {
    console.info(`Uploading ${key}`)
    await bucket.put(key, bytes, type)
    await checkOnline(key, bytes)
  }
  for (const { key, latest, type, bytes } of list) {
    await bucket.copyLatest(key, latest, type)
    await checkOnline(latest, bytes)
  }
  console.info('Published and checked. The website links to:')
  for (const { latest } of list) console.info(`  ${publicUrl(latest)}`)
}

main(process.argv[2], process.argv.includes('--dry-run')).catch((error) => {
  console.error(error.message)
  process.exit(1)
})
