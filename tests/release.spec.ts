import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function enter(page: Page, role: 'Client' | 'Admin') {
  page.setDefaultTimeout(6500)
  await page.goto('/login')
  await button(page, role).click()
  await page.waitForURL('**/' + role.toLowerCase() + '/**')
}

for (const role of ['Client', 'Admin'] as const) {
  test.describe(role + ' domestic transfers', () => {
    const mobile = role === 'Client'
    test.use({
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'en-IN',
      viewport: mobile ? { width: 320, height: 568 } : { width: 1440, height: 900 },
    })
    test('native calendar selection, request filtering, tab intersection and clearing', async ({ page }) => {
      await enter(page, role)
      await page.goto('/' + role.toLowerCase() + '/transfers')
      const date = page.getByLabel('Request date', { exact: true })
      const row = page.getByRole('link', { name: /SSTT-5016/ })
      await expect(page.getByText('Select date')).toBeVisible()
      await expect(row).toBeVisible()
      await date.fill('2026-12-14')
      if (mobile) await date.tap()
      else await date.click()
      await expect.poll(() => date.evaluate((el) => el.matches(':open'))).toBe(true)
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
      await expect(date).toHaveValue('2026-12-15')
      await expect(page.getByText('No matching records.')).toBeVisible()
      await date.fill('2026-12-14')
      await expect(row).toBeVisible()
      await button(page, 'Completed').click()
      await expect(row).toHaveCount(0)
      await button(page, 'Pending').click()
      await expect(row).toBeVisible()
      await button(page, 'Clear date').click()
      await expect(date).toHaveValue('')
      await expect(page.getByText('Select date')).toBeVisible()
      await expect(row).toBeVisible()
    })
  })
}

test('product and date filters preserve full years at the two-column boundary', async ({ page }) => {
  await enter(page, 'Admin')
  await page.goto('/admin/sales')
  const product = page.getByLabel('Product', { exact: true })
  const date = page.getByLabel('Request date')
  await product.selectOption('USDT')
  await date.fill('2026-12-16')
  for (const width of [320, 390, 494, 564, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 760 })
    const bounds = await date.boundingBox()
    expect(bounds?.width).toBeGreaterThanOrEqual(180)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await expect(page.locator('.record')).toHaveCount(1)
  await product.selectOption('AED')
  await expect(page.getByText('No matching records.')).toBeVisible()
  await button(page, 'Clear date').press('Enter')
  await expect(date).toBeFocused()
  await expect(page.locator('.record')).toHaveCount(1)
  await expect(product).toHaveValue('AED')
})

test('statement range validation, week and month boundaries, and recovery', async ({ page }) => {
  await enter(page, 'Client')
  await page.goto('/client/statement')
  const download = button(page, 'Download PDF')
  await page.getByLabel('From', { exact: true }).fill('2026-12-17')
  await expect(page.getByRole('alert')).toContainText('valid date range')
  await expect(download).toHaveCount(0)
  await button(page, 'Week-wise').click()
  const period = page.getByLabel('Period containing')
  await expect(page.getByText('2026-12-14 – 2026-12-20')).toBeVisible()
  await period.clear()
  await expect(download).toHaveCount(0)
  await expect(page.getByRole('alert')).toBeVisible()
  await period.fill('2026-12-10')
  await expect(page.getByText('2026-12-07 – 2026-12-13')).toBeVisible()
  await button(page, 'Month-wise').click()
  await period.fill('2024-02-12')
  await expect(page.getByText('2024-02-01 – 2024-02-29')).toBeVisible()
  await expect(page.getByText('No entries in this period.')).toBeVisible()
  await expect(download).toBeEnabled()
})

test('client card download matches the selected ledger and demo watermark', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await enter(page, 'Admin')
  await page.goto('/admin/clients')
  const card = page.getByRole('group', { name: 'Statement & PDF for Aarav Shah' })
  const pending = page.waitForEvent('download')
  await card.getByRole('button', { name: 'Download PDF' }).click()
  const file = await pending
  expect(file.suggestedFilename()).toBe('SSTT-CL-101-2026-01-01-2026-12-16.pdf')
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = getDocument({ data: new Uint8Array(await readFile(await file.path())), useSystemFonts: true })
  const doc = await task.promise
  const content = await (await doc.getPage(1)).getTextContent()
  const report = content.items.map((x) => ('str' in x ? x.str : '')).join(' ')
  await task.destroy()
  for (const phrase of ['Aarav Shah', 'DEMO / NOT A FINANCIAL DOCUMENT', 'JE-101', '1,25,350.00'])
    expect(report).toContain(phrase)
  await card.getByRole('link', { name: 'View Statement' }).click()
  await expect(page).toHaveURL(/CL-101#statement$/)
  await expect(page.locator('#statement')).toBeFocused()
  await expect(page.locator('#statement')).toContainText('JE-101')
})

test('lazy-loading indicator clears, profile actions, support, and sample downloads work', async ({
  page,
}) => {
  let release!: () => void
  const gate = new Promise<void>((done) => {
    release = done
  })
  await page.route('**/trade-*.js', async (route) => {
    await gate
    await route.continue()
  })
  await enter(page, 'Client')
  try {
    await expect(page.locator('.loading')).toBeVisible({ timeout: 2000 })
  } finally {
    release()
  }
  await expect(page.locator('.wallet')).toBeVisible()
  await expect(page.locator('.loading')).toHaveCount(0)
  await page.getByRole('link', { name: /AS.*profile/ }).click()
  await page.getByRole('link', { name: 'Manage password and PIN' }).click()
  await expect(page.getByRole('heading', { name: 'Quick unlock' })).toBeVisible()
  await page.goto('/client/transactions/SSTT-5018')
  await button(page, 'Share preview').click()
  await expect(page.getByRole('dialog')).toContainText('External sharing requires approval')
  await button(page, 'Close').click()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Sample record' }).click()
  expect(await readFile(await (await download).path(), 'utf8')).toContain('SSTT-5018')
  await page.goto('/client/support')
  for (const faq of await page.locator('section').first().locator('button.full').all()) {
    const messages = page.locator('.message')
    const count = await messages.count()
    await faq.click()
    await expect(messages).toHaveCount(count + 2)
    await expect(messages.last()).toContainText('FAQ')
  }
})

test('request, customer, token, catalogue and conversation searches recover from empty results', async ({
  page,
}) => {
  await enter(page, 'Admin')
  for (const [route, query] of [
    ['clients', 'CL-101'],
    ['tokens', 'TK-1'],
    ['sales', 'SSTT-5018'],
    ['purchases', 'SSTT-5017'],
    ['transfers', 'SSTT-5016'],
    ['products', 'USDT'],
    ['rates', 'USDT'],
    ['support', 'CL-101'],
  ]) {
    await page.goto('/admin/' + route)
    const search = page.getByRole('searchbox')
    await search.fill('Missing-result-fixture')
    await expect(page.getByText('No matching records.')).toBeVisible()
    await search.fill(query)
    await expect(page.locator('main')).toContainText(query)
    await expect(page.getByText('No matching records.')).toHaveCount(0)
  }
  await page.goto('/admin/products')
  const state = page.getByLabel('Product state')
  await state.selectOption('Draft')
  await expect(page.getByText('No matching records.')).toBeVisible()
  await state.selectOption('Live')
  await button(page, 'Suspend').first().click()
  await button(page, 'Confirm suspend').click()
  await state.selectOption('Suspended')
  await button(page, 'Resume').click()
  await button(page, 'Confirm resume').click()
  await expect(page.getByText('No matching records.')).toBeVisible()
})
