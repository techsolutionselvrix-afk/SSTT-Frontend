import { expect, test, type Locator, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const button = (p: Page | Locator, name: string) => p.getByRole('button', { name, exact: true })
async function enter(p: Page, role: string, origin = '') {
  await p.goto(origin + '/login')
  await button(p, role).click()
  await p.locator('main section').first().waitFor()
}
const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 940],
  [1920, 1080],
]
async function layouts(p: Page, step: string) {
  await p.evaluate(() => document.fonts.ready)
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    const issues = await p.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const errors: string[] = []
      if (document.documentElement.scrollWidth > innerWidth) errors.push('document')
      for (const el of document.querySelectorAll(
        'dialog[open],.stock-control,.stock,section,button,.suspended-rate,.rate-stamp,.trash-name,.trash-meta,.tabs',
      )) {
        const box = el.getBoundingClientRect()
        if (!box.width) continue
        if (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
          errors.push(el.tagName + '.' + el.className)
        if (el.tagName === 'BUTTON' && box.height < 43.99) errors.push('button')
        if (el.matches('.rate-stamp')) {
          const container = el.parentElement!.getBoundingClientRect()
          const text = document.createRange()
          text.selectNodeContents(el.nextElementSibling!)
          if (
            box.left < container.left - 1 ||
            box.right > container.right + 1 ||
            box.bottom > text.getBoundingClientRect().top + 3
          )
            errors.push('stamp')
        }
      }
      return errors
    })
    expect(issues, step + ' ' + width).toEqual([])
    if (width === 320 || width === 768 || width === 1440)
      await p.screenshot({ path: 'test-results/inventory-' + step + '-' + width + '.png' })
  }
  const scan = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    scan.violations.flatMap((v) => v.nodes.map((n) => [v.id, n.target])),
    step,
  ).toEqual([])
}

test.beforeEach(async ({ context, page }) => {
  const watch = (p: Page) => {
    p.on('pageerror', (e) => expect.soft(e.message).toBe(''))
    p.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) expect.soft(m.text()).toBe('')
    })
  }
  watch(page)
  context.on('page', watch)
})

test('stock, both rate sides, soft deletion, history and explicit review across tabs', async ({
  page: a,
  context,
}) => {
  test.setTimeout(150000)
  const c = await context.newPage()
  await enter(a, 'Admin')
  await enter(c, 'Client')
  await a.goto('/admin/rates')
  await a.locator('[name=Buy]').first().fill('101.25')
  await button(a, 'Save unsaved rates').click()
  await a.goto('/admin/products')
  await c.goto('/client/products/USDT')
  const card = a.locator('.product-card').filter({ hasText: 'Tether' })
  await expect(card).toContainText('101.25')
  await layouts(a, 'products')
  await button(a, 'New product').click()
  await layouts(a, 'new')
  await a.keyboard.press('Escape')
  await button(card, 'Edit product').click()
  await layouts(a, 'edit')
  await a.keyboard.press('Escape')
  await c.locator('[name=quantity]').fill('500')
  await button(c, 'Review request').click()
  await expect(button(c, 'Submit demo request')).toBeEnabled()
  await button(card, 'Out of stock').click()
  await expect(button(c, 'Submit demo request')).toBeDisabled()
  await expect(c.locator('dialog')).toContainText('out of stock')
  await c.keyboard.press('Escape')
  await a.reload()
  await expect(button(card, 'Out of stock')).toHaveAttribute('aria-pressed', 'true')
  await expect(c.locator('.product-sides')).toContainText('101.25')
  await expect(c.locator('.slabs')).toContainText('101.95')
  await expect(button(c, 'Review request')).toBeDisabled()
  async function toggle(action: string) {
    await button(card, action).click()
    await button(a, 'Confirm ' + action.toLowerCase()).click()
    await a.reload()
  }
  await toggle('Suspend')
  await expect(c.locator('.product-sides .rate-stamp')).toHaveCount(2)
  await expect(c.locator('.slabs .rate-stamp')).toHaveCount(10)
  await expect(c.locator('.suspended-rate b').first()).toHaveCSS('color', 'rgb(89, 107, 128)')
  await layouts(c, 'suspended')
  await c.goto('/client/products')
  await c.locator('summary').first().click()
  await expect(c.locator('.boardrow').first().locator('.rate-stamp:visible')).toHaveCount(12)
  await layouts(c, 'board')
  await c.goto('/client/products/USDT')
  await toggle('Resume')
  await expect(c.locator('.rate-stamp')).toHaveCount(0)
  await expect(button(c, 'Review request')).toBeDisabled()
  await button(card, 'In stock').click()
  await expect(button(c, 'Review request')).toBeEnabled()
  await toggle('Suspend')
  await expect(button(c, 'Review request')).toBeDisabled()
  await toggle('Resume')
  await expect(button(c, 'Review request')).toBeEnabled()

  const remove = button(card, 'Delete Product')
  await remove.click()
  await layouts(a, 'delete')
  await button(a, 'Cancel').click()
  await expect(remove).toBeFocused()
  await remove.press('Enter')
  await button(a, 'Continue').click()
  await expect(a.getByRole('dialog', { name: 'Confirm Product Deletion' })).toContainText('Tether')
  await layouts(a, 'confirm')
  await button(a, 'Cancel').click()
  await expect(card).toBeVisible()
  await remove.click()
  await button(a, 'Continue').click()
  await button(a, 'Move to Trash Bin').click()
  await expect(card).toHaveCount(0)
  await expect(c.locator('.empty')).toContainText('Product unavailable')
  await c.goto('/client/products')
  await expect(c.locator('.boardrow').filter({ hasText: 'Tether' })).toHaveCount(0)
  await expect(c.locator('a[href="/client/products/USDT"]')).toHaveCount(0)
  await button(c, 'Rate History').click()
  await expect(c.locator('tbody tr')).toHaveCount(1)
  await expect(c.locator('tbody tr')).toContainText('101.25')
  await a.goto('/admin/rates')
  await expect(card).toHaveCount(0)
  await a.setViewportSize({ width: 320, height: 568 })
  for (const [width, height] of sizes) {
    await a.setViewportSize({ width, height })
    if (width <= 1024) await button(a, 'Open menu').click()
    const link = a.getByRole('link', { name: 'Trash Bin' })
    await link.scrollIntoViewIfNeeded()
    await expect(link).toBeInViewport()
    if (width <= 1024) await a.keyboard.press('Escape')
  }
  await a.setViewportSize({ width: 320, height: 568 })
  await button(a, 'Open menu').click()
  await a.getByRole('link', { name: 'Trash Bin' }).click()
  await expect(a.locator('.trash-list')).toContainText('Tether')
  await layouts(a, 'trash')
  await button(a, 'Restore').click()
  await layouts(a, 'restore')
  await button(a, 'Confirm restore').click()
  await a.reload()
  await expect(a.locator('.empty')).toContainText('Trash Bin is empty')
  await c.goto('/client/products/USDT')
  await expect(button(c, 'Review request')).toBeDisabled()
  await a.goto('/admin/products')
  await expect(card).toHaveCount(1)
  await button(card, 'Review product').click()
  await layouts(a, 'review')
  await button(a, 'Approve product').click()
  await a.reload()
  await expect(button(c, 'Review request')).toBeEnabled()
  await c.goto('/admin/trash')
  await expect(c.getByText('Access restricted')).toBeVisible()
})

test('Saved and Used Token deletion, protection, search and restoration', async ({ page: p }) => {
  test.setTimeout(150000)
  await enter(p, 'Admin')
  await p.goto('/admin/tokens')
  const token = (id: string) => p.locator('summary').filter({ hasText: id + ' ' })
  for (const [id, kind] of [
    ['TK-7', 'Saved'],
    ['TK-3', 'Used'],
  ]) {
    if (kind === 'Used') {
      await p.getByRole('button', { name: /Used Token/ }).click()
      await token('TK-1').click()
      await expect(p.locator('details[open]').getByText(/Protected while/)).toBeVisible()
      await expect(button(p, 'Delete Used Token')).toHaveCount(0)
    }
    await token(id).click()
    await layouts(p, 'inventory-' + kind)
    await button(p, 'Delete ' + kind + ' Token').click()
    await layouts(p, 'remove-' + kind)
    await button(p, 'Continue').click()
    await layouts(p, 'confirm-' + kind)
    await button(p, 'Move to Trash Bin').click()
    await expect(token(id)).toHaveCount(0)
    await p.reload()
  }
  await p.goto('/admin/trash')
  const list = p.locator('.trash-list')
  await expect(list.locator('section')).toHaveCount(2)
  await expect(list).not.toContainText('DEMO-')
  await layouts(p, 'tokens')
  await button(p, 'Products').click()
  await expect(p.locator('.empty')).toContainText('No matching items')
  await button(p, 'All Items').click()
  await p.getByRole('searchbox').fill('SSTT-5015')
  await expect(list.locator('section')).toHaveCount(1)
  await p.getByRole('searchbox').clear()
  for (const tab of ['Used Tokens', 'Saved Tokens']) {
    await button(p, tab).click()
    await button(p, 'Restore').click()
    await layouts(p, 'restore-' + tab.split(' ')[0])
    await button(p, 'Confirm restore').click()
    await p.reload()
  }
  await p.goto('/admin/tokens')
  await expect(token('TK-7')).toContainText('Open')
  await p.getByRole('button', { name: /Used Token/ }).click()
  await expect(token('TK-3')).toContainText('SSTT-5015')
  await expect(token('TK-3')).toContainText('Consumed')
})

test.describe('touch inventory', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
  for (const origin of ['http://192.0.2.1', 'https://demo.invalid']) {
    test('mobile stock, suspension and recovery on ' + origin, async ({ page: p, context, baseURL }) => {
      await context.route(origin + '/**', async (route) => {
        const url = new URL(route.request().url())
        await route.fulfill({ response: await context.request.get(baseURL + url.pathname + url.search) })
      })
      await enter(p, 'Admin', origin)
      expect(await p.evaluate(() => isSecureContext)).toBe(origin.startsWith('https'))
      await p.goto(origin + '/admin/products')
      await button(p, 'New product').tap()
      const modal = p.locator('dialog')
      await modal.locator('[name=code]').fill('SAMPLE')
      await p.setViewportSize({ width: 390, height: 378 })
      await modal.locator('[name=name]').fill('Demo product')
      await modal.locator('[name=unit]').fill('Sample')
      await button(modal, 'Out of stock').tap()
      await button(modal, 'Preview changes').tap()
      await button(modal, 'Save draft').tap()
      await p.setViewportSize({ width: 390, height: 844 })
      const card = p.locator('.product-card').filter({ hasText: 'Demo product' })
      await expect(button(card, 'Out of stock')).toHaveAttribute('aria-pressed', 'true')
      await button(card, 'Edit product').tap()
      await button(modal, 'In stock').tap()
      await button(modal, 'Preview changes').tap()
      await button(modal, 'Save draft').tap()
      await expect(button(card, 'In stock')).toHaveAttribute('aria-pressed', 'true')
      await button(card, 'Go live').tap()
      await button(p, 'Confirm go live').tap()
      await button(card, 'Suspend').tap()
      await button(p, 'Confirm suspend').tap()
      await button(card, 'Delete Product').tap()
      await button(p, 'Continue').tap()
      await button(p, 'Move to Trash Bin').tap()
      await p.goto(origin + '/admin/trash')
      await button(p, 'Restore').tap()
      await button(p, 'Confirm restore').tap()
      await p.goto(origin + '/admin/products')
      await expect(card).toContainText('Review required')
      await expect(button(card, 'Resume')).toBeVisible()
    })
  }
})
