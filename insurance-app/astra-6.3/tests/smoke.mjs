// Run after ./build. All records, including the browser profile, live in a temporary directory.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'

const tmp = await mkdtemp(path.join(os.tmpdir(), 'harbor-test-'))
const port = process.env.TEST_PORT || '43197'
const base = 'http://127.0.0.1:' + port
const server = spawn('./run', ['--port', port], {
  env: { ...process.env, HARBOR_DATA: tmp },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let context, page
const open = async (offline = false) => {
  context = await chromium.launchPersistentContext(path.join(tmp, 'profile'), {
    executablePath: process.env.CHROME,
    offline,
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  })
  page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => {
    console.error(error)
    process.exitCode = 1
  })
  await page.goto(base)
  await page.waitForFunction(() => window.__app)
}
const tap = async (id) => page.getByTestId(id).tap()
const see = async (text) => page.getByText(text, { exact: true }).first().waitFor()
const count = async () => page.evaluate(() => window.__app.waiting())
const reports = async () => fetch(base + '/api/claims').then((r) => r.json())
try {
  await once(server.stdout, 'data')
  await open()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.evaluate(() => window.__app.offline(true))
  await context.setOffline(true)
  await tap('report')
  await tap('safe')
  await tap('event-0')
  await page.getByTestId('location').fill('Mile 8, North Shore Rd')
  await tap('where-next')
  await tap('alone')
  const upload = page.waitForEvent('filechooser')
  await tap('choose')
  await (await upload).setFiles('assets/auto.jpg')
  await page.getByRole('button', { name: 'View photo 1' }).waitFor()
  await page.getByTestId('note').fill('Dented hood')
  await context.close()
  await open(true)
  await tap('report')
  assert.equal(await page.getByTestId('note').inputValue(), 'Dented hood')
  await tap('review')
  await tap('submit')
  await see('Saved on this phone')
  assert.equal(await count(), 1)
  await context.close()
  await open(true)
  assert.equal(await count(), 1)
  assert.deepEqual(await reports(), [])
  await tap('card')
  await see('June Miller')
  await tap('night')
  await see('HP 482 319 A')
  await tap('back')
  console.log('PASS  Offline restart with draft, photo, outbox and insurance card')
  let attempts = 0
  await page.route('**/api/claims', async (route) => {
    if (attempts++ === 0) {
      const delivered = await route.fetch()
      assert.equal(delivered.status(), 200)
      await route.abort('connectionreset')
    } else await route.continue()
  })
  await context.setOffline(false)
  await page.evaluate(() => window.__app.offline(false))
  await page.waitForFunction(() => window.__app.waiting() === 0)
  const saved = await reports()
  assert.equal(saved.length, 1)
  assert.match(saved[0].photos[0], /^data:image\/jpeg;base64,/)
  assert.equal(saved[0].note, 'Dented hood')
  assert.equal(saved[0].where, 'Mile 8, North Shore Rd')
  assert(attempts >= 2)
  console.log('PASS  Response lost after commit, retry with one stored report')
  await tap('tab-Claims')
  await tap('case-' + saved[0].id)
  await see('Reply to Lena')
  await tap('chat')
  await tap('tow')
  await page.getByText(/before I send a truck/).waitFor()
  await page.goto(base)
  await tap('roof')
  await tap('chat')
  await tap('camera')
  await tap('use-photo')
  await tap('send')
  await page.getByText(/I got the photo/).waitFor()
  console.log('PASS  Adjuster responds to tow request and roof photo')
  await page.goto(base)
  await tap('tab-Coverage')
  await page.getByTestId('search').fill('flood')
  await see('Home · Not covered')
  await tap('tab-Billing')
  await tap('pay')
  await tap('debit')
  await tap('confirm')
  await page.getByText(/Nothing was charged/).waitFor()
  await tap('bank')
  await tap('confirm')
  await see('Payment receipt')
  await page.reload()
  await see('Payment receipt')
  console.log('PASS  Flood exclusion, declined payment, retry and receipt')
  await page.evaluate(async () => {
    window.__app.offline(true)
    await window.__app.report({
      what: 'Water leak',
      where: 'Kitchen',
      when: 'Yesterday',
      note: 'Ceiling',
    })
  })
  await page.reload()
  await page.waitForFunction(() => window.__app?.waiting() === 1)
  await page.evaluate(() => window.__app.offline(false))
  await page.waitForFunction(() => window.__app.waiting() === 0)
  assert.equal((await reports()).filter((c) => c.note === 'Ceiling').length, 1)
  console.log('PASS  window.__app uses the same durable queue')
} finally {
  await context?.close()
  server.kill()
  await rm(tmp, { recursive: true, force: true })
}
