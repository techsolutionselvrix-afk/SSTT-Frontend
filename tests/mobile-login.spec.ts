import { expect, test } from '@playwright/test'

test.use({ isMobile: true, hasTouch: true })

test('mobile sign-in and credit fit the available viewport including safe areas', async ({ page }) => {
  const session = await page.context().newCDPSession(page)
  await page.goto('/login')
  await page.locator('.login-credit').waitFor()
  await expect(page.getByText('Demo Mode', { exact: true })).toBeVisible()
  await expect(page.locator('.login-page')).not.toContainText(
    /demonstration only|fictional data|no real transactions/i,
  )
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height, top, bottom] of [
    [320, 568, 20, 0],
    [360, 640, 24, 24],
    [375, 667, 20, 0],
    [390, 844, 47, 34],
    [412, 915, 32, 24],
    [430, 932, 59, 34],
    [390, 681, 47, 34],
  ]) {
    await page.setViewportSize({ width, height })
    for (const insets of [
      { top: 0, bottom: 0 },
      { top, bottom },
    ]) {
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets })
      const layout = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
        return {
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
          logoTop: rect('.brand img').top,
          controlsBottom: rect('.access').bottom,
          footerTop: rect('.login-credit').top,
          creditBottom: rect('.login-credit > div').bottom,
        }
      })
      expect([layout.width, layout.height]).toEqual([width, height])
      expect(layout.logoTop).toBeGreaterThanOrEqual(insets.top)
      expect(layout.controlsBottom).toBeLessThan(layout.footerTop)
      expect(layout.creditBottom).toBeLessThanOrEqual(height - insets.bottom)
    }
  }
  await session.detach()
})

test('short login viewports can scroll through fields, errors and footer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/login')
  const username = page.getByLabel('Username')
  const password = page.getByLabel('Password', { exact: true })
  await username.tap()
  await page.setViewportSize({ width: 320, height: 260 })
  for (const field of [username, password]) {
    await field.tap()
    await expect(field).toBeFocused()
    await expect(field).toBeInViewport({ ratio: 1 })
  }
  await page.getByRole('button', { name: 'Sign in' }).tap()
  await expect(page.getByRole('alert')).toHaveCount(2)
  const footer = page.locator('.login-credit')
  await footer.scrollIntoViewIfNeeded()
  // The browser rounds the final scroll offset. Check all three lines of text inside the padding.
  await expect(footer.locator('> div')).toBeInViewport({ ratio: 1 })
  await username.tap()
  await expect(username).toBeInViewport({ ratio: 1 })
})
