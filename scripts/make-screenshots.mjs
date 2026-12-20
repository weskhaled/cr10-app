/* Phone screenshots for the install dialog (manifest "screenshots"), taken with
   headless Google Chrome from the generated site. Needs Chrome installed.
   Usage: pnpm generate && node scripts/make-screenshots.mjs */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '../public/screenshots')
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const SITE_PORT = 3012
const DEBUG_PORT = 9334
// 390 × 844 phone at 2× → 780 × 1688 (the manifest lists this size)
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
const SHOTS = [
  { name: 'today', path: '/' },
  { name: 'reels', path: '/reels' },
  { name: 'exam', path: '/exam', click: 'Start the mock exam' },
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = mkdtempSync(join(tmpdir(), 'cr10-shots-'))
const site = spawn(process.execPath, [join(here, 'serve-static.mjs'), String(SITE_PORT)], { stdio: 'ignore' })
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--hide-scrollbars', '--lang=en-GB', '--accept-lang=en-GB', 'about:blank',
], { stdio: 'ignore' })

try {
  let targets
  for (let i = 0; i < 50 && !targets; i++) {
    await sleep(200)
    targets = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`).then((r) => r.json()).catch(() => null)
  }
  if (!targets) throw new Error(`Chrome did not start (${CHROME})`)
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r, { once: true }))
  let id = 0
  const pending = new Map()
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    pending.get(msg.id)?.(msg)
    pending.delete(msg.id)
  })
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)))
      ws.send(JSON.stringify({ id, method, params }))
    })

  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', PHONE)
  mkdirSync(out, { recursive: true })
  for (const shot of SHOTS) {
    await send('Page.navigate', { url: `http://localhost:${SITE_PORT}${shot.path}` })
    await sleep(3000)
    if (shot.click) {
      await send('Runtime.evaluate', {
        expression: `[...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(shot.click)}))?.click()`,
      })
      await sleep(2000)
    }
    const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 85 })
    writeFileSync(join(out, `${shot.name}.webp`), Buffer.from(data, 'base64'))
    console.log(`✔ public/screenshots/${shot.name}.webp`)
  }
  ws.close()
} finally {
  chrome.kill()
  site.kill()
  await sleep(500)
  rmSync(profile, { recursive: true, force: true })
}
