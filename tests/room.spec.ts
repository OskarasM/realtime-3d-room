import { expect, test, type Page } from '@playwright/test'
import { CONNECTED_URL } from '../playwright.config'
import { FakeSupabase } from './fake-supabase'

/**
 * The room with people in it, against a stand-in for Supabase.
 *
 * Every test here opens its windows in one browser context, so they share one
 * saved session the way two ordinary windows of one browser do.
 */

// A small window, because a headless browser draws every pixel of every room on
// the processor and these tests open several. Wide enough to keep the name list.
test.use({ baseURL: CONNECTED_URL, viewport: { width: 800, height: 600 } })

const headcount = (page: Page) => page.locator('.hud .panel-count')

test('a second window in the same browser is a second person', async ({ page, context }) => {
  const supabase = await new FakeSupabase().attach(context)

  await page.goto('/')
  await expect(headcount(page)).toHaveText('1 of 8')

  const second = await context.newPage()
  await second.goto('/')

  await expect(headcount(page)).toHaveText('2 of 8')
  await expect(headcount(second)).toHaveText('2 of 8')

  // Two people, one visitor: no extra account and no extra signature.
  expect(supabase.accounts).toHaveLength(1)
  expect(supabase.guestbook).toHaveLength(1)
})

/**
 * A browser that will not draw WebGL has no scene to walk in. Headless Firefox
 * on a CI runner is one, so the tests below that need somebody to move skip
 * themselves there and run in the other two.
 */
async function needsTheRoom(page: Page) {
  test.skip(!(await drawsTheRoom(page)), 'No WebGL here, so there is nobody to move.')
}

/**
 * Whether this browser drew the room. Without WebGL one card takes the place of
 * the three steps and of every other notice, so the tests that read those ask
 * first, and still check who is in the room either way.
 */
async function drawsTheRoom(page: Page) {
  const refused = page.getByRole('heading', { name: /cannot draw the 3D room/i })
  const canvas = page.locator('.stage-canvas canvas')
  await expect(canvas.or(refused).first()).toBeVisible({ timeout: 15_000 })
  return (await refused.count()) === 0
}

const step = (page: Page, name: RegExp) =>
  page.locator('.step').filter({ has: page.getByRole('heading', { name }) })

const me = (page: Page) => page.locator('.hud .roster-tag', { hasText: 'you' })

const recorded = (page: Page) => page.locator('.roster').getByText('Recorded visitor')

const walk = async (page: Page, key: string) => {
  await page.bringToFront()
  await expect(page.locator('.name-tag', { hasText: 'You' })).toBeVisible({ timeout: 10_000 })
  await page.keyboard.down(key)
  await expect(step(page, /^Move/)).toHaveClass(/is-done/, { timeout: 10_000 })
  await page.waitForTimeout(500)
  await page.keyboard.up(key)
}

test('a key already held when the room finishes loading still works', async ({ page, context }) => {
  await new FakeSupabase().attach(context)
  await page.goto('/')
  await needsTheRoom(page)
  await expect(page.locator('.name-tag', { hasText: 'You' })).toBeVisible({ timeout: 15_000 })

  // What the browser sends for a key that went down earlier: repeats only.
  await page.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', repeat: true })),
  )
  await expect(step(page, /^Move/)).toHaveClass(/is-done/)
})

test('each window sees the other one move', async ({ page, context }) => {
  await new FakeSupabase().attach(context)
  await page.goto('/')
  await needsTheRoom(page)
  const second = await context.newPage()
  await second.goto('/')
  await expect(headcount(page)).toHaveText('2 of 8')
  await expect(headcount(second)).toHaveText('2 of 8')
  await expect(recorded(page)).toHaveCount(0)
  await expect(recorded(second)).toHaveCount(0)

  // The second step ticks when somebody else's avatar changes place on this
  // screen, and only after you have moved yourself. Both directions, because
  // the bug this guards against dropped every packet as an echo of your own.
  await walk(page, 'KeyD')
  await walk(second, 'KeyA')
  await expect(step(page, /someone else/i)).toHaveClass(/is-done/, { timeout: 10_000 })
  await walk(page, 'KeyA')
  await expect(step(second, /someone else/i)).toHaveClass(/is-done/, { timeout: 10_000 })
})

test('two windows opened at the same moment share one new account', async ({ context }) => {
  const supabase = await new FakeSupabase().attach(context)
  const pages = await Promise.all([context.newPage(), context.newPage()])
  await Promise.all(pages.map((page) => page.goto('/')))

  for (const page of pages) await expect(headcount(page)).toHaveText('2 of 8')
  expect(supabase.accounts).toHaveLength(1)
  expect(supabase.guestbook).toHaveLength(1)
})

test('reloading brings the same person back instead of adding one', async ({ page, context }) => {
  await new FakeSupabase().attach(context)
  await page.goto('/')
  const mine = page.locator('.hud .roster li', { hasText: 'you' }).locator('.roster-name')
  await expect(mine).toBeVisible()
  const name = await mine.textContent()

  await page.reload()
  await expect(mine).toHaveText(name!)
  await expect(headcount(page)).toHaveText('1 of 8')
})

test('a dropped connection comes back as the same two people', async ({ page, context }) => {
  const supabase = await new FakeSupabase().attach(context)
  await page.goto('/')
  const second = await context.newPage()
  await second.goto('/')
  await expect(headcount(page)).toHaveText('2 of 8')
  const names = await page.locator('.hud .roster-name').allTextContents()

  await supabase.dropConnections()

  for (const window of [page, second]) {
    await window.bringToFront()
    await expect(headcount(window)).toHaveText('2 of 8', { timeout: 15_000 })
  }
  expect((await page.locator('.hud .roster-name').allTextContents()).sort()).toEqual(names.sort())
  expect(supabase.accounts).toHaveLength(1)
})

test('the ninth person waits, and gets in when somebody leaves', async ({ page, context }) => {
  const supabase = await new FakeSupabase().attach(context)
  for (let i = 1; i <= 7; i++) supabase.addStranger(`stranger ${i}`, i)

  await page.goto('/')
  await expect(headcount(page)).toHaveText('8 of 8')

  // The same browser, so this also shows that windows count towards the cap.
  const ninth = await context.newPage()
  await ninth.goto('/')
  if (await drawsTheRoom(ninth)) {
    await expect(ninth.getByRole('heading', { name: 'The room is full' })).toBeVisible()
  }
  await expect(headcount(ninth)).toHaveText('8 of 8')
  await expect(me(ninth)).toHaveCount(0)

  await page.close()
  await expect(me(ninth)).toBeVisible()
  await expect(ninth.getByRole('heading', { name: 'The room is full' })).toHaveCount(0)
  await expect(headcount(ninth)).toHaveText('8 of 8')
})

test('the recorded visitor is company when alone and never counted', async ({ page, context }) => {
  await new FakeSupabase().attach(context)
  await page.goto('/')
  await expect(recorded(page)).toBeVisible()
  await expect(headcount(page)).toHaveText('1 of 8')
  const drawn = await drawsTheRoom(page)
  if (drawn) await expect(step(page, /someone else/i)).toContainText('Nobody else is here')

  const second = await context.newPage()
  await second.goto('/')
  await expect(headcount(page)).toHaveText('2 of 8')
  await expect(recorded(page)).toHaveCount(0)
  if (drawn) await expect(step(page, /someone else/i)).toContainText('One other person is here')

  await second.close()
  await expect(recorded(page)).toBeVisible()
})

test('the recorded visitor takes over when Supabase does not answer', async ({ page, context }) => {
  const supabase = await new FakeSupabase().attach(context)
  supabase.down = true
  await page.goto('/')

  if (await drawsTheRoom(page)) {
    await expect(page.getByRole('heading', { name: 'The live room is offline' })).toBeVisible()
    await expect(step(page, /someone else/i)).toContainText('is a recording')
  }
  await expect(recorded(page)).toBeVisible()

  // An attack that never reached a database must not be reported as a defence.
  await page.getByRole('button', { name: 'Forge a signature' }).click()
  await expect(page.locator('#policy .response').first()).toContainText('No answer')
})

test('each step ticks off as it is done, by keyboard', async ({ page, context }) => {
  await new FakeSupabase().attach(context)
  await page.goto('/')
  await needsTheRoom(page)
  await expect(page.locator('.name-tag', { hasText: 'Recording' })).toBeVisible()
  await expect(page.locator('.step.is-done')).toHaveCount(0)

  await page.keyboard.down('ArrowRight')
  await expect(step(page, /^Move/)).toHaveClass(/is-done/)
  await page.keyboard.up('ArrowRight')
  await expect(step(page, /someone else/i)).toHaveClass(/is-done/)

  const smoothing = page.getByRole('button', { name: /^Smoothing/ })
  await smoothing.focus()
  await page.keyboard.press('Enter')
  await expect(smoothing).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Enter')
  await expect(smoothing).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.step.is-done')).toHaveCount(3)
})

test('the two attacks fail, and the guestbook is read again to show it', async ({ page, context }) => {
  const supabase = await new FakeSupabase().attach(context)
  await page.goto('/')
  await expect(page.locator('.guestbook')).toContainText('1 signature')

  const responses = page.locator('#policy .response')
  await page.getByRole('button', { name: 'Forge a signature' }).click()
  await expect(responses.nth(0)).toContainText('Refused')
  await expect(responses.nth(0)).toContainText('42501')

  await page.getByRole('button', { name: 'Rename everybody' }).click()
  await expect(responses.nth(1)).toContainText('0 rows changed')
  await expect(page.locator('.guestbook')).toContainText('read again after your last test')
  expect(supabase.guestbook).toHaveLength(1)
})
