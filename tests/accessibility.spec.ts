import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { clientMenu, adminMenu } from '../src/app/nav'

test('WCAG automated checks on both portals and mobile navigation', async ({ page }) => {
  test.setTimeout(150000)
  const errors = new Set<string>()
  async function scan() {
    await page.evaluate(() => document.fonts.ready)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    for (const v of violations)
      for (const n of v.nodes) errors.add([v.id, n.target, n.failureSummary].join(' '))
  }
  await page.goto('/login')
  await scan()
  for (const [role, menu] of [
    ['Client', clientMenu],
    ['Admin', adminMenu],
  ] as const) {
    await page.getByRole('button', { name: role, exact: true }).click()
    await page.waitForURL('**/' + role.toLowerCase() + '/**')
    for (const [route] of menu) {
      await page.goto('/' + role.toLowerCase() + '/' + route)
      await page.locator('#main section').first().waitFor({ timeout: 5000 })
      await scan()
    }
    await page.setViewportSize({ width: 320, height: 660 })
    if (role === 'Client') {
      await page.goto('/client/products/USDT')
      await page.locator('[name=quantity]').fill('500')
      await page.getByRole('button', { name: 'Review request' }).click()
    } else {
      await page.goto('/admin/products')
      await page.getByRole('button', { name: 'New product' }).click()
    }
    await page.locator('dialog').waitFor()
    await scan()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.locator('dialog').waitFor()
    await scan()
    await page.locator('dialog').getByText('Sign out').click()
    await page.setViewportSize({ width: 1440, height: 940 })
  }
  expect([...errors]).toEqual([])
})
