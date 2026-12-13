import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * Every assertion here has to hold whether or not a Supabase project is
 * reachable.
 *
 * That is not a limitation of the test, it is the property being tested. CI has
 * no .env, so these run entirely unconfigured, which is exactly the state an
 * employer opening the deployed link finds when the free project has been
 * paused. If any of these need a live room, the site has a section that is
 * asserting something it cannot show.
 */

const SECTIONS = [
  'pipeline',
  'interpolation',
  'presence',
  'policy',
  'run',
  'limits',
  'author',
] as const

test('@smoke the page loads and every section is present with or without a connection', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const response = await page.goto('/')
  expect(response?.ok()).toBe(true)

  await expect(page.getByRole('heading', { level: 1 })).toContainText('3D room with other people')

  for (const id of SECTIONS) {
    await expect(page.locator(`#${id}`)).toBeVisible()
  }

  expect(errors).toEqual([])
})

/**
 * The stage either draws or explains itself.
 *
 * Headless Firefox on a CI runner has no WebGL, which is the same position as a
 * visitor whose work laptop has hardware acceleration switched off. Before this
 * existed, that visitor got an uncaught THREE error and a black rectangle. One
 * of these two branches has to be true in every browser.
 */
test('the stage shows the room, or says why it cannot', async ({ page }) => {
  await page.goto('/')
  await settleStage(page)

  const canvas = page.locator('.stage-canvas canvas')
  const refused = page.getByRole('heading', { name: /cannot draw the 3D room/i })

  if (await canvas.count()) {
    await expect(canvas).toBeVisible()
    await expect(refused).toHaveCount(0)
  } else {
    await expect(refused).toBeVisible()
    // The point of the notice is that the rest of the page is still worth
    // reading, so the rest of the page had better still be there.
    await expect(page.locator('#interpolation')).toBeVisible()
  }
})

test('has no serious WCAG 2 A or AA violations', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The full accessibility scan runs in Chromium.')

  await page.goto('/')
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  )

  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([])
})

test('the skip link is the first thing a keyboard reaches and it works', async ({
  page,
  browserName,
}) => {
  await page.goto('/')
  const skip = page.getByRole('link', { name: /skip to main content/i })

  // WebKit leaves links out of the tab order until the reader turns on "press
  // Tab to highlight each item on a webpage", which is off by default and is a
  // browser preference rather than anything this page decides. It lands on the
  // first button instead. Everywhere else the very first Tab has to arrive
  // here, and it is the first element in the document in all three.
  if (browserName !== 'webkit') {
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
  }

  await skip.focus()
  await expect(skip).toBeFocused()
  await skip.press('Enter')
  await expect(page.locator('#main')).toBeInViewport()
})

/**
 * This one exists because the site named two font families and fetched neither
 * for its first three months. document.fonts.check() is no good for catching
 * that: it returns true for a family with no @font-face rule at all, because
 * the text renders perfectly well in a fallback. Read the FontFaceSet instead.
 */
test('the three faces are actually fetched and loaded, not just named', async ({ page }) => {
  const fontResponses: { url: string; status: number }[] = []
  page.on('response', (response) => {
    if (response.url().endsWith('.woff2')) {
      fontResponses.push({ url: response.url(), status: response.status() })
    }
  })

  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  const faces = await page.evaluate(() =>
    [...document.fonts].map((face) => ({ family: face.family, status: face.status })),
  )
  // Firefox reports the family with the quotes from the @font-face descriptor
  // still attached, so it answers "Anybody" where Chromium and WebKit answer
  // Anybody. Strip them before comparing or this passes in two browsers and
  // fails in the third for no reason to do with fonts.
  const loaded = (family: string) =>
    faces.some(
      (face) => face.family.replace(/^["']|["']$/g, '') === family && face.status === 'loaded',
    )

  const present = faces
    .filter((f) => f.status === 'loaded')
    .map((f) => f.family.replace(/^["']|["']$/g, ''))
  expect(loaded('Anybody'), `display face missing. Present: ${present.join(', ')}`).toBe(true)
  expect(loaded('Commit Mono'), `chrome face missing. Present: ${present.join(', ')}`).toBe(true)
  expect(loaded('Atkinson Next'), `body face missing. Present: ${present.join(', ')}`).toBe(true)

  expect(fontResponses.length).toBeGreaterThan(0)
  for (const response of fontResponses) {
    expect(response.status, `${response.url} did not return 200`).toBe(200)
    expect(new URL(response.url).origin).toBe(new URL(page.url()).origin)
  }
})

/** Every link posted to LinkedIn or an application form unfurled blank until
 *  these existed, which is an expensive defect for work whose purpose is to be
 *  shared with employers. */
test('the social preview metadata is present and absolute', async ({ page }) => {
  await page.goto('/')

  const content = async (selector: string) =>
    page.locator(selector).first().getAttribute('content')

  expect(await content('meta[property="og:title"]')).toContain('3D room')
  expect(await content('meta[name="description"]')).toContain('Oskaras Margevicius')
  expect(await content('meta[property="og:description"]')).toBeTruthy()
  expect(await content('meta[property="og:image"]')).toMatch(/^https:\/\/.+\/og\.png$/)
  expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https:\/\//)
})

/** The viewport meta carried maximum-scale=1.0 and user-scalable=no, which is a
 *  WCAG 1.4.4 failure that axe does not flag on every ruleset. */
test('pinch zoom is not blocked', async ({ page }) => {
  await page.goto('/')
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).not.toMatch(/user-scalable\s*=\s*no/)
  expect(viewport).not.toMatch(/maximum-scale/)
})

for (const width of [375, 390, 768, 1024, 1440]) {
  test(`nothing overflows the page horizontally at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)

    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1)
  })
}

test('every interactive target clears 44px at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/')

  const small = await page.evaluate(() => {
    const bad: string[] = []
    for (const el of document.querySelectorAll('button, a[href], input, [role="button"]')) {
      const rect = el.getBoundingClientRect()
      // Skip anything not rendered, and the skip link, which is off screen
      // until it takes focus.
      if (rect.width === 0 || rect.height === 0) continue
      if (el.classList.contains('skip-link')) continue
      // WCAG 2.5.8 exempts a target that is inline in a sentence, because
      // making it 44px tall would break the line it sits in. Everything that
      // is its own control still has to clear the floor.
      const inSentence = el.matches('p a, li a, dd a, caption a, figcaption a')
      if (inSentence) continue
      if (rect.height < 44) {
        bad.push(`${el.tagName}.${el.className} is ${Math.round(rect.height)}px tall`)
      }
    }
    return bad
  })

  expect(small).toEqual([])
})

test('the presence replay plays the recorded probe to scale', async ({ page }) => {
  await page.goto('/')

  const rows = page.locator('#presence .probe-row')
  await expect(rows).toHaveCount(12)

  // Five acknowledged, seven timed out: the measurement that decided the
  // architecture. If a re-recording changes that, this should fail loudly.
  await expect(page.locator('#presence .probe-row:not(.is-failed)')).toHaveCount(5)
  await expect(page.locator('#presence .probe-row.is-failed')).toHaveCount(7)

  await page.getByRole('button', { name: /replay the test/i }).click()
  await expect(page.locator('#presence .probe-row.is-pending').first()).toBeVisible()
})

test('both interpolation panes are driven by the same replay and actually move', async ({
  page,
}) => {
  await page.goto('/')
  await page.locator('#interpolation').scrollIntoViewIfNeeded()

  const marker = page.locator('#interpolation .pane-marker').first()
  await expect(marker).toBeVisible()

  const at = () => marker.getAttribute('transform')
  // Waited for rather than timed: the recording stands still for its first
  // second and a half, and a machine drawing slowly plays it slowly.
  const first = await at()
  await expect.poll(at, { timeout: 10_000 }).not.toBe(first)

  // The raw pane leads the smoothed one, because one draws the newest packet
  // and the other draws the position 120 ms before it.
  await expect(page.locator('#interpolation .pane-marker')).toHaveCount(2)
  const apart = () =>
    page.locator('#interpolation .pane-marker').evaluateAll((nodes) => {
      const [raw, smooth] = nodes.map((node) => node.getAttribute('transform'))
      return raw !== smooth
    })
  await expect.poll(apart).toBe(true)
})

test('the two policy attacks are offered and answered on the page', async ({ page }) => {
  await page.goto('/')

  const responses = page.locator('#policy .response')
  await expect(responses).toHaveCount(2)
  await expect(responses.first()).toContainText('Not run yet')

  await expect(page.getByRole('button', { name: /forge a signature/i })).toBeEnabled()
  await expect(page.getByRole('button', { name: /rename everybody/i })).toBeEnabled()
})

test('the first screen says what to do in the room', async ({ page }) => {
  await page.goto('/')

  await settleStage(page)
  const steps = page.locator('.try-it')
  if (await page.locator('.stage-canvas canvas').count()) {
    await expect(steps.getByText('W', { exact: true })).toBeVisible()
    await expect(steps.getByRole('button', { name: /smoothing/i })).toBeInViewport()
  } else {
    // Instructions for a room that is not there would be worse than none.
    await expect(steps).toHaveCount(0)
  }

  await expectOneLeftEdge(page)
})

/** Every vertical on the stage sits on the page's own margin, or none of it
 *  does. Read one at a time these are four separate positions to get wrong. */
/**
 * Wait for the stage to resolve one way or the other.
 *
 * The room is in a lazily imported chunk, so between first paint and the chunk
 * arriving the stage holds neither a canvas nor the refusal notice. Without
 * this, a test that asks "is there a canvas?" straight after goto reads the gap
 * as "this browser has no WebGL" and then fails looking for a notice that is
 * correctly absent.
 */
async function settleStage(page: Page) {
  // Race the two real outcomes rather than anything that merely looks like
  // one. The overlay card is not a proxy for "no WebGL": it also carries the
  // booting and unconfigured states, so waiting on it returned instantly and
  // left this exactly where it started.
  await Promise.race([
    page.locator('.stage-canvas canvas').first().waitFor({ state: 'attached', timeout: 15_000 }),
    page
      .getByRole('heading', { name: /cannot draw the 3D room/i })
      .waitFor({ state: 'attached', timeout: 15_000 }),
  ]).catch(() => {})
}

async function expectOneLeftEdge(page: Page) {
  const edges = await page.evaluate(() =>
    ['.site-header', '.hud', '.hero h1'].map(
      (selector) => Math.round(document.querySelector(selector)!.getBoundingClientRect().left),
    ),
  )
  expect(new Set(edges).size, `left edges disagree: ${edges.join(', ')}`).toBe(1)
}

/**
 * The same page on a machine that will not give up a WebGL context.
 *
 * Worth its own test rather than leaving it to whichever CI browser happens to
 * lack one. The canvas wrapper was matched as div:first-child, which is only
 * the canvas wrapper while a canvas exists: with none, the instrument panels
 * became the first child, inherited a full-bleed width and came off the page's
 * margin. That reached CI because the only browser exercising this path was the
 * one nobody was looking at.
 */
test('the stage still lines up when WebGL is refused', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (typeof type === 'string' && type.includes('webgl')) return null
      return (real as (...args: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof real
  })

  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  await expect(page.getByRole('heading', { name: /cannot draw the 3D room/i })).toBeVisible()
  await expect(page.locator('.stage-canvas canvas')).toHaveCount(0)
  await expectOneLeftEdge(page)
})

test('the stage fits the viewport and the readout is not clipped', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)

  const fits = await page.evaluate(() => {
    const stage = document.querySelector('.stage')!.getBoundingClientRect()
    const hud = document.querySelector('.hud')!
    return {
      overflows: stage.bottom > window.innerHeight + 1,
      hudClipped: hud.scrollHeight > hud.clientHeight + 1,
    }
  })

  expect(fits.overflows, 'the stage runs past the fold').toBe(false)
  expect(fits.hudClipped, 'the readout is cut off').toBe(false)
})

/** 650px is what a 1366 by 768 laptop has left once the browser takes its share. */
test('the whole first screen fits a small laptop, with the steps in line', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await settleStage(page)

  const layout = await page.evaluate(() => {
    const boxes = (selector: string) =>
      [...document.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values)
    const steps = boxes('.step')
    return {
      bottom: document.querySelector('.stage')!.getBoundingClientRect().bottom,
      steps: steps.length,
      widths: steps.length ? spread(steps.map((box) => box.width)) : 0,
      controls: steps.length ? spread(boxes('.step-actions').map((box) => box.top)) : 0,
    }
  })

  expect(layout.bottom, 'the stage runs past the fold').toBeLessThanOrEqual(651)
  if (layout.steps) {
    expect(layout.widths, 'the steps are not the same width').toBeLessThanOrEqual(1)
    expect(layout.controls, 'the controls do not line up').toBeLessThanOrEqual(1)
  }
})

test('the page says who built it and how to reach them', async ({ page }) => {
  await page.goto('/')
  const author = page.locator('#author')
  await expect(author.getByRole('heading', { level: 2 })).toHaveText('Built by Oskaras Margevicius')
  await expect(author.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
    'href',
    'https://www.linkedin.com/in/oskaras-margevicius/',
  )
  await expect(author.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/OskarasM',
  )
})

test('no text is set smaller than 13px', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))

  const small = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 13)
      .map((el) => `${el.tagName}.${el.className}: ${getComputedStyle(el).fontSize}`),
  )
  expect(small).toEqual([])
})

/** The room hears keys on the window, so it has to leave alone the ones that
 *  are meant for something else. */
test('arrow keys still work on the slider and for scrolling', async ({ page }) => {
  await page.goto('/')
  await settleStage(page)

  const slider = page.getByRole('slider', { name: /lost updates/i })
  await slider.scrollIntoViewIfNeeded()
  const before = Number(await slider.inputValue())
  await slider.focus()
  await slider.press('ArrowRight')
  expect(Number(await slider.inputValue())).toBe(before + 1)

  await slider.blur()
  const scrolled = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test.skip(({ browserName }) => browserName === 'firefox', 'Firefox does not emulate a phone.')

  test('the instructions are for a finger', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const page = await context.newPage()
    await page.goto('/')
    await settleStage(page)
    const steps = page.locator('.try-it')
    await expect(steps).toContainText('Tap the floor')
    await expect(steps.locator('kbd')).toHaveCount(0)
    await expect(steps.getByRole('button', { name: /second window/i })).toHaveCount(0)

    // Tapping the floor walks there.
    await expect(page.locator('.name-tag', { hasText: 'You' })).toBeVisible({ timeout: 15_000 })
    const box = (await page.locator('.stage-canvas canvas').boundingBox())!
    await page.touchscreen.tap(box.x + box.width * 0.6, box.y + box.height * 0.6)
    await expect(steps.locator('.step').first()).toHaveClass(/is-done/)

    // The room fills the width of a phone, so it must let the page past it.
    const touchAction = await page
      .locator('.stage-canvas canvas')
      .evaluate((canvas) => [canvas, canvas.parentElement!, canvas.closest('.stage-gl')!].map(
        (el) => getComputedStyle(el).touchAction,
      ))
    expect(touchAction).toEqual(['pan-y', 'pan-y', 'pan-y'])
    await context.close()
  })
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  // Here because the recorded visitor stands still, so its name only moves on
  // the screen when the view does.
  test('the right button turns the view and the left one only walks', async ({ page }) => {
    await page.goto('/')
    await settleStage(page)
    const canvas = page.locator('.stage-canvas canvas')
    test.skip((await canvas.count()) === 0, 'No WebGL here, so there is nowhere to walk.')

    const recorded = page.locator('.name-tag', { hasText: 'Recording' })
    const moved = page.locator('.step').first()
    await expect(recorded).toBeVisible({ timeout: 15_000 })
    const at = async () => {
      const box = (await recorded.boundingBox())!
      return [Math.round(box.x), Math.round(box.y)]
    }
    const settled = async () => {
      let last = await at()
      await expect
        .poll(async () => {
          const now = await at()
          const still = now.join() === last.join()
          last = now
          return still
        }, { intervals: [400] })
        .toBe(true)
      return last
    }
    const drag = async (button: 'left' | 'right') => {
      const box = (await canvas.boundingBox())!
      const [x, y] = [box.x + box.width * 0.5, box.y + box.height * 0.75]
      await page.mouse.move(x, y)
      await page.mouse.down({ button })
      await page.mouse.move(x + 120, y, { steps: 6 })
      await page.mouse.up({ button })
    }

    const before = await settled()
    await drag('left')
    await expect(moved).toHaveClass(/is-done/)
    expect(await settled()).toEqual(before)

    await page.reload()
    await expect(recorded).toBeVisible({ timeout: 15_000 })
    const start = await settled()
    await drag('right')
    await expect.poll(at).not.toEqual(start)
    await settled()
    await expect(moved).not.toHaveClass(/is-done/)
  })

  test('nothing moves until it is asked to', async ({ page }) => {
    await page.goto('/')
    await settleStage(page)

    // Drawn, but holding still.
    const marker = page.locator('#interpolation .pane-marker').first()
    await expect(marker).toBeVisible()
    const at = await marker.getAttribute('transform')
    await page.waitForTimeout(2500)
    expect(await marker.getAttribute('transform')).toBe(at)

    await page.locator('#interpolation').getByRole('button', { name: 'Play' }).click()
    await expect.poll(() => marker.getAttribute('transform')).not.toBe(at)

    if (await page.locator('.stage-canvas canvas').count()) {
      await expect(page.getByRole('button', { name: 'Play recording' })).toBeVisible()
    }
  })
})

test('the footer links to both sibling projects', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('.site-footer')

  await expect(footer.getByRole('link', { name: 'three-dispose-guard' })).toHaveAttribute(
    'href',
    /three-dispose-guard/,
  )
  await expect(footer.getByRole('link', { name: 'scene-narrator' })).toHaveAttribute(
    'href',
    /scene-narrator/,
  )
})

/** The three tests below are the same in all three repositories, like the parts
 *  they cover. */
test('a narrow screen keeps the section links behind a Menu button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Menu' })
  const menu = page.locator('#site-menu')
  const first = menu.getByRole('link').first()
  const top = () => page.locator('h1').evaluate((node) => node.getBoundingClientRect().top)

  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeHidden()

  // It opens over the page, so nothing underneath moves.
  const before = await top()
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(first).toBeVisible()
  expect(await top()).toBe(before)
  expect((await first.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // Nothing on the page is drawn over it.
  const covered = await menu.evaluate((nav) =>
    [...nav.querySelectorAll('a')].filter((link) => {
      const box = link.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return hit !== link
    }).length,
  )
  expect(covered).toBe(0)

  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()

  // A press elsewhere, and the keyboard moving on, both close it.
  await button.click()
  await expect(menu).toBeVisible()
  await page.mouse.click(5, 800)
  await expect(menu).toBeHidden()
  await button.click()
  await page.locator('.header-link').focus()
  await expect(menu).toBeVisible()
  await page.locator('.skip-link').focus()
  await expect(menu).toBeHidden()

  // Choosing a section goes there.
  await button.click()
  const target = await first.getAttribute('href')
  await first.click()
  await expect(menu).toBeHidden()
  await expect(page.locator(target!)).toBeInViewport()

  // And on a wide screen the links are simply there.
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(button).toBeHidden()
  await expect(first).toBeVisible()
})

test('the author block has the same links, and the footer says what the other projects do', async ({
  page,
}) => {
  await page.goto('/')
  const links = page.locator('#author .author-links a')
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual([
    'https://www.linkedin.com/in/oskaras-margevicius/',
    'https://github.com/OskarasM',
    'https://github.com/OskarasM/realtime-3d-room',
  ])

  const related = page.getByRole('navigation', { name: 'Related projects' }).getByRole('listitem')
  await expect(related).toHaveText([
    'scene-narratorDescribes moving 3D scenes in sentences a screen reader can read out.',
    'three-dispose-guardFrees graphics memory without deleting models still in use.',
  ])
})

test('a code block can be reached and scrolled from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  const code = page.locator('.quickstart-code pre').first()
  await expect(code).toHaveAttribute('tabindex', '0')
  await expect(code).toHaveAttribute('aria-label', /scrollable$/)
  await code.focus()
  await expect(code).toBeFocused()
  await expect(code).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => code.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0)
})
