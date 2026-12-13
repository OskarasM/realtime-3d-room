// Draw the share image from the room itself.
//
// Three windows join one room, walk apart, and the first one is photographed.
// They meet through the same stand-in the browser tests use, so this never
// touches a real Supabase project and adds nobody to its guestbook.
//
// Run: npm run share-image

import { readFileSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import { FakeSupabase } from '../tests/fake-supabase'

const OUT = 'public/og.png'
const PORT = 4179

// Set before Vite starts, because it reads .env for anything not already here.
process.env.VITE_SUPABASE_URL = 'http://supabase.test'
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'a-key-for-the-stand-in'
process.env.VITE_SUPABASE_ANON_KEY = ''

const server = await createServer({ server: { host: '127.0.0.1', port: PORT, strictPort: true } })
await server.listen()

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})

try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 1000 } })
  await new FakeSupabase().attach(context)

  const join = async () => {
    const page = await context.newPage()
    await page.goto(`http://127.0.0.1:${PORT}/`)
    await page.locator('.name-tag', { hasText: 'You' }).waitFor()
    return page
  }
  const walk = async (page: Page, key: string, ms: number) => {
    await page.bringToFront()
    await page.keyboard.down(key)
    await page.waitForTimeout(ms)
    await page.keyboard.up(key)
  }

  const first = await join()
  const second = await join()
  const third = await join()
  await walk(second, 'KeyA', 900)
  await walk(second, 'KeyS', 500)
  await walk(third, 'KeyD', 1000)
  await walk(third, 'KeyW', 700)
  await first.bringToFront()
  await first.locator('.hud .panel-count', { hasText: '3 of 8' }).waitFor()
  await first.addStyleTag({ content: '.stage-panels, .name-tag { visibility: hidden }' })
  await first.waitForTimeout(1500)

  const scene = (await first.locator('.stage-canvas').screenshot()).toString('base64')
  const mark = readFileSync('public/favicon.svg', 'utf8')
  const font = (file: string) =>
    `url(data:font/woff2;base64,${readFileSync(`public/fonts/${file}`).toString('base64')})`

  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await card.setContent(`<style>
    @font-face { font-family: Display; src: ${font('anybody-var.woff2')}; font-weight: 200 900 }
    @font-face { font-family: Body; src: ${font('atkinson-next-var.woff2')}; font-weight: 200 800 }
    @font-face { font-family: Mono; src: ${font('commit-mono-600.woff2')} }
    * { box-sizing: border-box; margin: 0 }
    body { position: relative; width: 1200px; height: 630px; padding: 48px 64px; color: #e6f4f7; background: #070a10; font-family: Body }
    header { position: relative; display: flex; align-items: center; gap: 14px; height: 40px; font: 26px Mono; letter-spacing: -0.03em }
    header svg { width: 40px; height: 40px }
    header b, em { font-weight: inherit; font-style: normal; color: #35e0f0 }
    header small { margin-left: auto; font: 24px Body; letter-spacing: 0; color: #a9bcc6 }
    h1 { position: relative; width: 600px; margin-top: 118px; font: 600 70px/1.06 Display; letter-spacing: -0.03em }
    .scene { position: absolute; inset: 104px 0 0 520px; background: url(data:image/png;base64,${scene}) center / cover; mask-image: linear-gradient(to right, transparent, #000 30%) }
  </style>
  <div class="scene"></div>
  <header>${mark}<span>realtime-3d-<b>room</b></span><small>Built by Oskaras Margevicius</small></header>
  <h1>Walk around a 3D room with other people, <em>live</em></h1>`)
  await card.evaluate(() => document.fonts.ready)

  const png = await card.screenshot()
  writeFileSync(OUT, png)
  console.log(`${OUT} ${png.length} bytes`)
} finally {
  await browser.close()
  await server.close()
}
