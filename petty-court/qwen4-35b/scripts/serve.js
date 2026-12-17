#!/usr/bin/env node
/* Tiny static file server for the exported web build. No dependencies. */
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', 'dist')
const port = parseInt(process.argv[2] || '8080', 10)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'no-cache' }, extra || {}))
  res.end(body)
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  if (urlPath.endsWith('/')) urlPath += 'index.html'
  let filePath = path.join(root, urlPath)
  if (!filePath.startsWith(root)) {
    send(res, 403, 'forbidden', 'text/plain')
    return
  }
  fs.stat(filePath, (err, st) => {
    if (!err && st.isDirectory()) filePath = path.join(filePath, 'index.html')
    fs.readFile(filePath, (err2, data) => {
      if (err2) {
        // SPA fallback: serve the shell so client-side routing works
        const shell = path.join(root, 'index.html')
        fs.readFile(shell, (err3, data3) => {
          if (err3) send(res, 404, 'not found', 'text/plain')
          else send(res, 200, data3, MIME['.html'])
        })
        return
      }
      const ext = path.extname(filePath).toLowerCase()
      send(res, 200, data, MIME[ext] || 'application/octet-stream')
    })
  })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Petty Court served on http://127.0.0.1:${port}/`)
})