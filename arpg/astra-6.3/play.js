import WebSocket from 'ws'
import { pilot } from './public/pilot.js'
const arg = (k) => Number(process.argv[process.argv.indexOf('--' + k) + 1])
const count = arg('count') || 4,
  seconds = arg('seconds') || 30
const totals = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 }
const start = Date.now(),
  team = []
let ending = false
for (let i = 0; i < count; i++) {
  const ws = new WebSocket('ws://127.0.0.1:' + (arg('port') || 8000))
  const send = (m) => {
    if (ws.readyState === 1) ws.send(JSON.stringify(m))
  }
  const agent = pilot(send, i)
  ws.on('open', () => send({ op: 'join', c: i % 3, name: 'Walker ' + (i + 1) }))
  ws.on('message', (raw) => {
    const m = JSON.parse(raw)
    agent.receive(m)
    if (m.welcome) totals.joined++
    if (m.kill != null) totals.kills++
    if (m.loot) totals.loot++
    if (m.error) totals.errors++
    if (m.d) ((totals.deaths += m.d.deaths - (ws.deaths || 0)), (ws.deaths = m.d.deaths))
  })
  ws.on('close', () => {
    if (!ending) totals.errors++
  })
  ws.on('error', () => {})
  team.push({ ws, agent })
}
const timer = setInterval(() => {
  const now = (Date.now() - start) / 1000
  for (let { agent } of team) agent.drive(now, seconds - now)
  if (now >= seconds) {
    ending = true
    clearInterval(timer)
    for (let { ws } of team) ws.close()
    if (process.env.DEBUG_BOTS) console.error(team.map((a) => a.agent.info().back))
    console.log(JSON.stringify(totals))
  }
}, 72)
if (process.env.DEBUG_BOTS)
  setInterval(
    () =>
      console.error(
        team.slice(0, 5).map((a) => {
          let { p, back, loot, kill } = a.agent.info()
          return p ? [p.x, p.y, p.hp, p.l, back, loot, kill] : null
        })
      ),
    2000
  ).unref()
