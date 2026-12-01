#!/usr/bin/env node
/*
 * Takes the README screenshots (docs/screenshots/*.png) from the demo, so they can be redone after a visual change.
 * Run: npm run screenshots [-- name ...]   e.g. npm run screenshots -- today-light phone-today
 *
 * It starts the demo with Vite and a headless Chrome (or Edge, or Chromium) with a throwaway profile, drives the
 * browser through the DevTools protocol, and stops both at the end. No dependency beyond Vite; set CHROME_PATH when
 * the browser is not found. The data is the demo's fresh sample, so every run gives the same pages.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const FRONTEND = fileURLToPath(new URL('..', import.meta.url))
const OUT = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url))

const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1.5, mobile: false }
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }

/** Every screenshot the README uses: the page (under the demo base), the viewport and the theme. */
const SHOTS = [
  { name: 'today-light', path: '', viewport: DESKTOP, scheme: 'light' },
  { name: 'today-dark', path: '', viewport: DESKTOP, scheme: 'dark' },
  { name: 'applications', path: 'applications', viewport: DESKTOP, scheme: 'light' },
  { name: 'application-details', path: 'applications/37', viewport: DESKTOP, scheme: 'dark' },
  { name: 'phone-today', path: '', viewport: PHONE, scheme: 'light' },
  { name: 'phone-details', path: 'applications/37', viewport: PHONE, scheme: 'dark' },
]

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Retries until the check returns something, or gives up after the timeout. */
async function waitFor(check, what, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    const result = await check().catch(() => undefined)
    if (result) return result
    await sleep(200)
  }
  throw new Error(`Timed out waiting for ${what}`)
}

/** A minimal DevTools protocol client over the WebSocket built into Node. */
async function connect(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    const call = pending.get(message.id)
    if (!call) return
    pending.delete(message.id)
    if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`))
    else call.resolve(message.result)
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId
    pending.set(id, { method, resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) =>
    (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
  return { send, evaluate, close: () => socket.close() }
}

async function main() {
  const only = process.argv.slice(2)
  const shots = only.length ? SHOTS.filter((shot) => only.includes(shot.name)) : SHOTS
  if (shots.length === 0) throw new Error(`Unknown screenshot; known: ${SHOTS.map((shot) => shot.name).join(', ')}`)

  const browserPath = BROWSERS.find((path) => path && existsSync(path))
  if (!browserPath) throw new Error('No Chrome, Edge or Chromium found; set CHROME_PATH to the browser executable')

  const server = await createServer({ root: FRONTEND, mode: 'demo', logLevel: 'error', server: { port: 0 } })
  await server.listen()
  const base = server.resolvedUrls.local[0]

  const profile = await mkdtemp(join(tmpdir(), 'job-tracker-screenshots-'))
  const browser = spawn(browserPath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank',
  ], { stdio: 'ignore' })

  try {
    // Chrome writes the port it picked into the profile
    const port = await waitFor(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0],
      'the browser')
    const target = await waitFor(async () => {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      return targets.find((candidate) => candidate.type === 'page')
    }, 'a browser page')
    const page = await connect(target.webSocketDebuggerUrl)

    async function open(path) {
      await page.send('Page.navigate', { url: base + path })
      await waitFor(() => page.evaluate(`document.querySelector('main h1') !== null`), `${base + path} to render`)
      await page.evaluate('document.fonts.ready.then(() => true)')
      // Let the data arrive and the layout settle
      await sleep(800)
    }

    await page.send('Page.enable')
    await page.send('Emulation.setDeviceMetricsOverride', DESKTOP)

    // Fresh sample data, signed in with the prefilled demo account
    await page.send('Page.navigate', { url: `${base}login` })
    await waitFor(() => page.evaluate(`document.querySelector('button[type=submit]') !== null`), 'the sign-in page')
    await page.evaluate(`(() => { localStorage.clear(); return true })()`)
    await page.send('Page.reload')
    await waitFor(() => page.evaluate(`document.querySelector('button[type=submit]') !== null`), 'the sign-in page')
    await page.evaluate(`(() => { document.querySelector('button[type=submit]').click(); return true })()`)
    await waitFor(() => page.evaluate(`location.pathname.endsWith('/login') === false`), 'the sign-in')

    await mkdir(OUT, { recursive: true })
    for (const shot of shots) {
      await page.send('Emulation.setDeviceMetricsOverride', shot.viewport)
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: shot.viewport.mobile })
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: shot.scheme }] })
      await open(shot.path)
      // The banner says the data is a sample; the screenshots show the app itself
      await page.evaluate(`(() => {
        for (const note of document.querySelectorAll('[role=note]')) if (note.querySelector('button')) note.remove()
        return true
      })()`)
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(OUT, `${shot.name}.png`), Buffer.from(data, 'base64'))
      console.log(`saved docs/screenshots/${shot.name}.png`)
    }
    page.close()
  } finally {
    browser.kill()
    await server.close()
    // The browser may hold the profile for a moment after it is told to stop
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
