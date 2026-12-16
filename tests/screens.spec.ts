import { test, expect } from '@playwright/test'
import { adminMenu, clientMenu } from '../src/app/nav'
import { developerCredit } from '../src/app/branding'
const viewports = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 940],
  [1920, 1080],
]
test('layout and route sweep', async ({ page }) => {
  test.setTimeout(180000)
  const issues: string[] = []
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) issues.push(page.url() + ' ' + m.text())
  })
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:')) issues.push(r.url())
  })
  for (const role of ['login', 'client', 'admin']) {
    const menu =
      role === 'login'
        ? ['login']
        : role === 'client'
          ? [
              ...clientMenu.map((x) => x[0]),
              'products/USDT',
              'products/AED',
              'products/GBP',
              'products/THB',
              'transactions/SSTT-5018',
              'transfers/SSTT-5016',
            ]
          : [
              ...adminMenu.map((x) => x[0]),
              'clients/CL-101',
              'sales/SSTT-5018',
              'purchases/SSTT-5017',
              'transfers/SSTT-5016',
            ]
    if (role !== 'login') {
      await page.goto('/login')
      await page.getByRole('button', { name: role, exact: false }).first().click()
      await page.waitForURL('**/' + role + '/**', { timeout: 4500 })
    }
    for (const route of menu) {
      const path = role === 'login' ? '/login' : '/' + role + '/' + route
      const link = page.locator('aside a[href="' + path + '"]')
      if (role !== 'login' && (await link.count())) {
        await link.click()
        await expect(page).toHaveURL(path)
        await expect(link).toHaveAttribute('aria-current', 'page')
      } else await page.goto(path)
      await page
        .locator(role === 'login' ? '.access' : '#main :is(section,.metrics,.tabs,.two,.row)')
        .first()
        .waitFor({ timeout: 5000 })
      await expect(page.locator('.loading')).toHaveCount(0)
      await expect(page.getByText('Page unavailable')).toHaveCount(0)
      const credit = page.locator('.login-credit')
      if (role === 'login') {
        await expect(credit.locator('div > *')).toHaveText([
          developerCredit.label,
          developerCredit.name,
          '© ' + developerCredit.year,
        ])
      } else await expect(credit).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height })
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
        )
        const bad = await page.evaluate(
          () =>
            document.documentElement.scrollWidth > innerWidth ||
            !!document.querySelector('.loading') ||
            Array.from(document.querySelectorAll('header .demo, header .availability')).some(
              (badge) => badge.scrollWidth > badge.clientWidth + 1,
            ) ||
            Array.from(document.querySelectorAll<HTMLInputElement>('input[type=date]')).some(
              (field) => field.getBoundingClientRect().width < 180,
            ) ||
            Array.from(document.querySelectorAll('button, a.button')).some(
              (el) => el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().height < 43.99,
            ) ||
            document.body.textContent?.includes('Demo unavailable'),
        )
        if (bad) issues.push(path + ' ' + width)
        if (
          [390, 1440].includes(width) &&
          [
            'login',
            'home',
            'products',
            'products/USDT',
            'transactions',
            'overview',
            'rates',
            'clients',
            'accounts',
          ].includes(route)
        )
          await page.screenshot({
            path: 'docs/screens/' + path.slice(1).replaceAll('/', '-') + '-' + width + '.png',
            fullPage: width !== 390,
          })
      }
    }
    if (role !== 'login') {
      await page.goto(role === 'client' ? '/client/home' : '/admin/overview')
      await page.locator('#main section').first().waitFor()
      await page.setViewportSize({ width: 768, height: 1024 })
      await page.screenshot({ path: 'docs/screens/' + role + '-tablet.png' })
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.screenshot({ path: 'docs/screens/' + role + '-laptop.png' })
      await page.getByRole('button', { name: 'Sign out' }).click()
    }
  }
  expect(issues).toEqual([])
})
