// A small client for Cloudflare R2, which speaks the S3 protocol (Signature Version 4).
import { createHash, createHmac } from 'node:crypto'

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const hmac = (key, value) => createHmac('sha256', key).update(value).digest()

/** The headers of a signed request. `now` is set only by the test. */
export function sign({ method, url, headers, payload, keyId, secret, region, now = new Date() }) {
  const { host, pathname } = new URL(url)
  const time = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const scope = `${time.slice(0, 8)}/${region}/s3/aws4_request`
  const all = { ...headers, host, 'x-amz-content-sha256': payload, 'x-amz-date': time }
  const signed = Object.keys(all).sort()
  const lines = signed.map((name) => `${name}:${all[name]}`)
  const request = [method, pathname, '', ...lines, '', signed.join(';'), payload].join('\n')
  const text = ['AWS4-HMAC-SHA256', time, scope, sha256(request)].join('\n')
  const key = [time.slice(0, 8), region, 's3', 'aws4_request'].reduce(hmac, `AWS4${secret}`)
  const signature = createHmac('sha256', key).update(text).digest('hex')
  // fetch adds Host itself.
  const { host: _host, ...sent } = all
  const credential = `Credential=${keyId}/${scope}`
  sent.authorization = `AWS4-HMAC-SHA256 ${credential}, SignedHeaders=${signed.join(';')}, Signature=${signature}`
  return sent
}

/** Keys here are plain letters, digits, dots, dashes and slashes, so they need no escaping. */
export function r2(env) {
  const base = `${env.R2_ENDPOINT.replace(/\/+$/, '')}/${env.R2_BUCKET}`
  async function call(method, key, headers = {}, body = undefined) {
    const url = `${base}/${key}`
    const signed = sign({
      method,
      url,
      headers,
      payload: sha256(body ?? ''),
      keyId: env.R2_ACCESS_KEY_ID,
      secret: env.R2_SECRET_ACCESS_KEY,
      region: 'auto',
    })
    const response = await fetch(url, { method, headers: signed, body })
    if (method === 'HEAD' && response.status === 404) return undefined
    if (!response.ok)
      throw new Error(
        `R2 ${method} ${key} failed (${response.status}): ${(await response.text()).slice(0, 300)}`,
      )
    return response
  }
  return {
    exists: async (key) => Boolean(await call('HEAD', key)),
    put: (key, bytes, type) => call('PUT', key, { 'content-type': type }, bytes),
    /** Copies inside the bucket, for the address that always has the newest version. */
    copyLatest: (from, key, type) =>
      call('PUT', key, {
        'cache-control': 'no-cache, max-age=0',
        'content-type': type,
        'x-amz-copy-source': `/${env.R2_BUCKET}/${from}`,
        'x-amz-metadata-directive': 'REPLACE',
      }),
  }
}
