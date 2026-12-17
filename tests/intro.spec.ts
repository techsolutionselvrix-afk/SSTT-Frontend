import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

for (const [width, height] of [
  [320, 620],
  [768, 1024],
  [1440, 900],
]) {
  test(`Royal Awakening fits ${width} × ${height} and releases the portal`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/login')
    const intro = page.locator('.intro')
    await expect(intro).toBeVisible()
    await expect(intro.locator('.royal-skip')).toBeInViewport({ ratio: 1 })
    if (width < 700) expect(await intro.locator('.royal-dust i').count()).toBeLessThanOrEqual(16)
    const image = intro.locator('img')
    await image.evaluate((img: HTMLImageElement) => img.decode())
    const bounds = await image.boundingBox()
    expect(bounds).toBeTruthy()
    if (bounds) {
      expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(1)
      expect(Math.abs(bounds.x + bounds.width / 2 - width / 2)).toBeLessThan(1)
      expect(Math.abs(bounds.y + bounds.height / 2 - height / 2)).toBeLessThan(1)
    }
    await expect(image).toBeInViewport({ ratio: 0.99 })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const username = page.getByPlaceholder('Enter your username')
    const initial = await username.boundingBox()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(intro).toHaveCount(0, { timeout: 3500 })
    expect(await username.boundingBox()).toEqual(initial)
    expect(
      await page.evaluate(() =>
        document
          .getAnimations()
          .some((a) => a instanceof CSSAnimation && a.animationName.startsWith('royal-')),
      ),
    ).toBe(false)
    await username.click()
    await expect(username).toBeFocused()
  })
}

test('the moving credit fits even when the intro is skipped on a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/login')
  await page.locator('.login-credit').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const size = () =>
    page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
  expect(await size()).toEqual([320, 568])
  await page.locator('.royal-skip').click()
  await expect(page.locator('.intro')).toHaveCount(0)
  expect(await size()).toEqual([320, 568])
})

test('refreshes, keyboard skip and live motion preference changes', async ({ page }) => {
  await page.goto('/login')
  const intro = page.locator('.intro')
  for (const key of ['Escape', 'Enter', 'Tab']) {
    await expect(intro).toBeFocused()
    await page.keyboard.press(key)
    await expect(intro).toHaveCount(0, { timeout: 1000 })
    if (key === 'Tab') await expect(page.locator('#root :focus')).toHaveCount(1)
    await page.reload()
  }
  await expect(intro).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(intro).toHaveCount(0, { timeout: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(intro).toHaveCount(0)
})

test.describe('touch navigation', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('touch skip works on login and after a dashboard hard refresh', async ({ page }) => {
    await page.goto('/login')
    const skip = page.locator('.royal-skip')
    await skip.tap()
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 1000 })
    await page.getByRole('button', { name: 'Client', exact: true }).tap()
    await expect(page.locator('.wallet')).toBeVisible()
    await expect(page.locator('.intro')).toHaveCount(0)
    const session = await page.context().newCDPSession(page)
    await Promise.all([page.waitForEvent('load'), session.send('Page.reload', { ignoreCache: true })])
    await expect(skip).toBeVisible()
    await skip.tap()
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 1000 })
    await expect(page.getByText('Welcome back')).toBeVisible()
    await page.getByRole('button', { name: 'Client', exact: true }).tap()
    await expect(page.locator('.wallet')).toBeVisible()
    await session.detach()
  })
})

test('disabled animations leave the login usable and still clean up', async ({ page }) => {
  await page.goto('/login')
  const intro = page.locator('.intro')
  await expect(intro).toBeVisible()
  await page.addStyleTag({ content: '.intro, .intro * {animation: none !important}' })
  await expect(intro).toBeHidden({ timeout: 1000 })
  await page.getByPlaceholder('Enter your username').click({ timeout: 1000 })
  await expect(intro).toHaveCount(0, { timeout: 3500 })
})

test('missing brand image dismisses the intro immediately', async ({ page }) => {
  await page.route('**/sstt-*.jpeg', (route) => route.abort())
  await page.goto('/login')
  await expect(page.locator('.intro')).toHaveCount(0, { timeout: 1000 })
  await page.getByPlaceholder('Enter your username').click({ timeout: 1000 })
})
