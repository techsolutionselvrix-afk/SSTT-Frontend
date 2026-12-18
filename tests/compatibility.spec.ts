import { expect, test, type Page } from '@playwright/test'
import { practiceCode } from '../src/services/demoAuth'
import { randomUnavailable } from '../src/domain/uuid'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('mobile LAN HTTP supports both roles, rate edits, tokens, attendance and PIN unlock', async ({
  context,
  page: admin,
  baseURL,
}) => {
  // Serve the production preview locally while the browser applies non-loopback HTTP rules.
  const origin = 'http://192.0.2.1'
  await context.route(origin + '/**', async (route) => {
    const url = new URL(route.request().url())
    const response = await context.request.get(baseURL + url.pathname + url.search)
    await route.fulfill({ response })
  })
  const client = await context.newPage()
  const errors: string[] = []
  for (const p of [admin, client]) {
    p.on('pageerror', (error) => errors.push(error.message))
    await p.goto(origin + '/login')
    expect(await p.evaluate(() => window.isSecureContext)).toBe(false)
    expect(await p.evaluate(() => typeof crypto.getRandomValues)).toBe('function')
    expect(await p.evaluate(() => typeof crypto.randomUUID)).toBe('undefined')
  }
  await button(admin, 'Admin').tap()
  await expect(admin).toHaveURL(origin + '/admin/overview')
  await button(client, 'Client').tap()
  await expect(client.locator('.wallet')).toBeVisible()

  await admin.goto(origin + '/admin/products')
  await button(admin, 'Edit product').first().tap()
  await expect(admin.locator('.slabedit').first()).toBeVisible()
  await admin.goto(origin + '/admin/rates')
  await admin.locator('[name=Buy]').first().fill('101.25')
  await button(admin, 'Save unsaved rates').tap()
  await button(admin, 'Rate History').tap()
  await expect(admin.locator('tbody')).toContainText('101.25')
  await client.goto(origin + '/client/products')
  await button(client, 'Rate History').tap()
  await expect(client.locator('tbody')).toContainText('101.25')

  await admin.goto(origin + '/admin/tokens')
  const token = admin.locator('summary').filter({ hasText: 'TK-7 ' })
  await token.tap()
  await button(admin, 'Edit token').tap()
  await admin.getByLabel('Directly used by Admin').check()
  admin.once('dialog', (d) => d.accept())
  await button(admin, 'Save token').tap()
  await expect(token).toContainText('Used by Admin')
  await admin.goto(origin + '/admin/attendance')
  await expect(admin.locator('article')).toHaveCount(2)
  await admin.reload()
  await expect(admin.locator('article')).toHaveCount(2)

  await client.goto(origin + '/client/transactions/SSTT-5018')
  await button(client, 'Copy reference').tap()
  await expect(client.getByRole('alert')).toContainText('choose Copy')
  await client.goto(origin + '/client/security')
  const pin = practiceCode()
  for (const name of ['next', 'confirm'])
    await client
      .locator('section')
      .last()
      .locator('[name=' + name + ']')
      .fill(pin)
  await button(client, 'Save PIN').tap()
  await button(client, 'Lock session').tap()
  await client.locator('[name=pin]').fill(pin)
  await button(client, 'Unlock').tap()
  await expect(client).toHaveURL(origin + '/client/security')
  await client.reload()
  await button(client, 'Show practice code').tap()
  await client.locator('[name=pin]').fill((await client.getByText(/Practice code/).innerText()).slice(-4))
  await button(client, 'Unlock').tap()
  await expect(client).toHaveURL(origin + '/client/security')
  await button(client, 'More').tap()
  await client.locator('dialog').getByText('Sign out').tap()
  await expect(admin.getByText('Logged out', { exact: true })).toBeVisible()
  await expect(admin.locator('article')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('missing Web Crypto shows recovery guidance and prevents login', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'crypto', { value: undefined, configurable: true }),
  )
  await page.goto('/login')
  for (const name of ['Admin', 'Client']) {
    await button(page, name).tap()
    await expect(page.getByRole('alert')).toHaveText(randomUnavailable)
    await expect(page).toHaveURL(/\/login$/)
    expect(await page.evaluate(() => localStorage.getItem('sstt.demo.v1'))).toBeNull()
  }
})

test('older mobile APIs allow sign-in, dashboard rendering and cloning rate updates', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(globalThis, 'structuredClone')
    Reflect.deleteProperty(Array.prototype, 'findLast')
    Reflect.deleteProperty(Array.prototype, 'findLastIndex')
    Object.defineProperty(crypto, 'randomUUID', { value: undefined })
  })
  await page.goto('/login')
  await button(page, 'Admin').tap()
  await expect(page.getByText('Operations overview', { exact: true })).toBeVisible()
  await page.goto('/admin/rates')
  await page.locator('[name=Buy]').first().fill('101.25')
  await button(page, 'Save unsaved rates').tap()
  await button(page, 'Rate History').tap()
  await expect(page.locator('tbody')).toContainText('101.25')
  await page.goto('/admin/support')
  await expect(page.getByText('Conversations', { exact: true })).toBeVisible()
})
