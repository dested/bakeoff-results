// Talking to Tollgate. One fresh connection per request, no keep-alive, no library that might
// quietly send a request a second time: when this says a charge was asked for once, it was once.
import http from 'node:http'

/**
 * @returns {Promise<{code:number, json:any, ms:number} | {code:0, silent?:true, unsent?:true, error:string, ms:number}>}
 * `unsent` is only true when the connection was never made, so Tollgate cannot have seen the request.
 */
export function call(base, method, path, body, timeoutMs, onSent) {
  return new Promise((resolve) => {
    const started = Date.now()
    const url = new URL(path, base)
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body))
    let connected = false
    let done = false
    const finish = (r) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve({ ...r, ms: Date.now() - started })
    }
    const req = http.request(
      {
        host: url.hostname,
        port: url.port || 80,
        path: url.pathname + url.search,
        method,
        agent: false,
        headers: {
          connection: 'close',
          accept: 'application/json',
          ...(data ? { 'content-type': 'application/json', 'content-length': data.length } : {}),
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          let json = null
          try { json = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch {}
          finish({ code: res.statusCode ?? 0, json })
        })
        res.on('error', (e) => finish({ code: 0, error: String(e.code || e.message) }))
      },
    )
    req.on('socket', (s) => {
      if (s.connecting) s.once('connect', () => { connected = true })
      else connected = true
    })
    req.on('error', (e) => finish({ code: 0, error: String(e.code || e.message), ...(connected ? {} : { unsent: true }) }))
    const timer = setTimeout(() => {
      finish({ code: 0, silent: true, error: 'no answer' })
      req.destroy()
    }, timeoutMs)
    if (onSent) req.once('finish', () => onSent(Date.now()))
    if (data) req.write(data)
    req.end()
  })
}
