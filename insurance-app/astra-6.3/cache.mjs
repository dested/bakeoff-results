// Cache the complete Expo export, including assets the customer hasn't opened yet.
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter((p) => fs.statSync('dist/' + p).isFile() && p !== 'sw.js')
  .map((p) => '/' + p)
const preloads = files
  .filter((file) => file.endsWith('.ttf') || file.includes('/lake.'))
  .map((file) =>
    file.endsWith('.ttf')
      ? '<link rel="preload" as="font" crossorigin href="' + file + '">'
      : '<link rel="preload" as="image" fetchpriority="high" href="' + file + '">',
  )
  .join('')
const html = fs.readFileSync('dist/index.html', 'utf8')
fs.writeFileSync(
  'dist/index.html',
  html.replace('</head>', preloads + '<meta name="theme-color" content="#104838"></head>'),
)
fs.writeFileSync(
  'dist/sw.js',
  `
const cacheName='harbor-${randomUUID()}'
self.addEventListener('install', e=> e.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(${JSON.stringify(files)})
  await self.skipWaiting()
})()))
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  for (const key of await caches.keys()) if(key.startsWith('harbor-')&&key!==cacheName)await caches.delete(key)
  await clients.claim()
})()))
self.addEventListener('fetch', e=>{
  const url = new URL(e.request.url)
  if(url.origin!==location.origin || url.pathname.startsWith('/api/') || e.request.method!=='GET')return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const hit=await cache.match(e.request.mode==='navigate'?'/index.html':e.request,{ignoreSearch:true})
    return hit||fetch(e.request)
  })())
})
`,
)
