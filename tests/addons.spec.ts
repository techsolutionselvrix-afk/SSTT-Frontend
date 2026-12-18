import { uuidV4 } from '../src/domain/uuid'
import { expect, test, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { additionalNotes } from '../src/domain/addons'
import { practiceCode } from '../src/services/demoAuth'

const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 940],
  [1920, 1080],
]
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const field = (p: Page, name: string) => p.locator('[name="' + name + '"]')
async function enter(p: Page, role = 'Admin') {
  p.setDefaultTimeout(6500)
  await p.goto('/login')
  await button(p, role).click()
  await p.waitForURL('**/' + role.toLowerCase() + '/**')
  await p.locator('main section').first().waitFor()
}
async function layouts(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready)
  await p.locator('.toast').waitFor({ state: 'hidden' })
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const errors = await p.evaluate(() => {
      const list: string[] = []
      if (document.documentElement.scrollWidth > innerWidth) list.push('document')
      for (const el of document.querySelectorAll(
        'dialog,button,section,.session-row,.date-field, .access, .authbox',
      )) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) list.push(el.tagName + '.' + el.className)
        if (el.tagName === 'BUTTON' && el.clientWidth && el.getBoundingClientRect().height < 43.9)
          list.push('short button')
      }
      return list
    })
    expect(errors, name + ' at ' + width).toEqual([])
    if (width === 390 || width === 1440) {
      if (name === 'aed') await p.getByText(/Proposed settlement terms/).scrollIntoViewIfNeeded()
      if (name === 'token-edit') await button(p, 'Save token').scrollIntoViewIfNeeded()
      await p.screenshot({
        path: 'test-results/' + name + '-' + width + '.png',
        fullPage: name !== 'token-edit' && width !== 390,
      })
    }
  }
  const scan = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    scan.violations.flatMap((v) => v.nodes.map((n) => [v.id, n.target])),
    name,
  ).toEqual([])
}
test.beforeEach(async ({ page, context }) => {
  const errors: string[] = []
  function watch(p: Page) {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) errors.push(m.type() + ' on ' + new URL(p.url()).pathname)
    })
  }
  watch(page)
  context.on('page', watch)
  checks.set(page, errors)
})
const checks = new WeakMap<Page, string[]>()
test.afterEach(async ({ page }) => {
  expect(checks.get(page)).toEqual([])
})
test('saved, reserved and consumed inventory, confirmation and keyboard access', async ({ page: p }) => {
  await enter(p)
  await p.goto('/admin/tokens')
  const saved = p.getByRole('button', { name: /Saved Token/ }),
    used = p.getByRole('button', { name: /Used Token/ })
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await expect(saved).toContainText('11')
  await expect(used).toContainText('5')
  const t = p.locator('summary').filter({ hasText: 'TK-7 ' })
  await layouts(p, 'saved')
  await t.press('Enter')
  await button(p, 'Edit token').click()
  const manual = p.getByLabel('Directly used by Admin')
  await expect(manual).not.toBeChecked()
  await manual.press('Space')
  await layouts(p, 'token-edit')
  p.once('dialog', (d) => d.dismiss())
  await button(p, 'Save token').click()
  await expect(p.getByRole('alert')).toContainText('No changes')
  await expect(saved).toContainText('11')
  p.once('dialog', (d) => d.accept())
  await button(p, 'Save token').click()
  await expect(used).toHaveAttribute('aria-pressed', 'true')
  await expect(used).toBeFocused()
  await expect(saved).toContainText('10')
  await expect(used).toContainText('6')
  await expect(t).toContainText('Used by Admin')
  await expect(t).toContainText('Demo operator')
  await expect(p.locator('summary').filter({ hasText: 'SSTT-5018' })).toContainText('Reserved')
  await expect(p.locator('summary').filter({ hasText: 'SSTT-5015' })).toContainText('Consumed')
  await layouts(p, 'used')
  await p.reload()
  await expect(t).toHaveCount(0)
  await used.click()
  await p.getByRole('searchbox').fill('used by admin')
  await expect(t).toHaveCount(1)
  await t.click()
  await expect(button(p, 'Edit token')).toHaveCount(0)
})
test('attendance across tabs, explicit logout, role isolation and filters', async ({ page: a, context }) => {
  await enter(a)
  await a.goto('/admin/attendance')
  const c = await context.newPage()
  await enter(c, 'Client')
  await expect(a.locator('.session-row time')).toHaveCount(2)
  await c.goto('/admin/attendance')
  await expect(c.getByText('Access restricted')).toBeVisible()
  await expect(c.locator('.session-row')).toHaveCount(0)
  await c.getByRole('link', { name: 'Return to your portal' }).click()
  await button(c, 'Sign out').click()
  await expect(a.getByText('Logged out', { exact: true })).toBeVisible()
  await a.reload()
  await expect(a.locator('article')).toHaveCount(2)
  await layouts(a, 'attendance')
  await a.getByLabel('Role', { exact: true }).selectOption('Client')
  await a.getByRole('searchbox').fill('CL-101')
  await expect(a.locator('time')).toHaveCount(2)
  await expect(a.locator('time').first()).toHaveText(/\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2} [AP]M IST/)
  await a.getByLabel('Login date', { exact: true }).fill('2000-01-01')
  await expect(a.getByText('No matching records.')).toBeVisible()
  await button(a, 'Clear date').click()
  await a.getByRole('searchbox').clear()
  await a.getByLabel('Role', { exact: true }).selectOption('Admin')
  await expect(a.locator('article')).toHaveCount(1)
  await expect(a.locator('article')).toContainText('Active')
})
test('AED note, after-hours support, override and scheduled reversion across tabs', async ({
  page: a,
  context,
}) => {
  await enter(a)
  const c = await context.newPage()
  await enter(c, 'Client')
  await c.goto('/client/products/AED')
  await expect(c.getByText(additionalNotes.AED, { exact: false })).toBeVisible()
  await expect(c.getByText(/City and charge/)).toBeVisible()
  await layouts(c, 'aed')
  await a.goto('/admin/settings')
  await field(a, 'time').fill('19:00')
  await button(a, 'Save settings').click()
  await expect(button(c, 'Review request')).toBeDisabled()
  await c.getByRole('button', { name: /Sell ₹/ }).click()
  await expect(button(c, 'Review request')).toBeDisabled()
  const chat = await context.newPage()
  await enter(chat, 'Client')
  await chat.goto('/client/support')
  const closed = chat.getByText(/Please contact us during/).filter({ visible: true })
  await expect(closed).toBeVisible()
  await field(chat, 'text').fill('Closed hours enquiry')
  await button(chat, 'Send to support').click()
  await expect(chat.locator('.message').last()).toContainText('Please contact us during')
  await expect(closed).toHaveCount(1)
  a.on('dialog', (d) => d.accept())
  await a.getByLabel('Go Live Now').check()
  await field(a, 'reason').fill('Demonstration')
  await button(a, 'Save settings').click()
  await expect(button(c, 'Review request')).toBeEnabled()
  await expect(closed).toHaveCount(0)
  const prior = chat.getByText('Earlier after-hours reply')
  await prior.press('Enter')
  await expect(closed).toBeVisible()
  await prior.press('Enter')
  await field(chat, 'text').fill('Demo help')
  await button(chat, 'Send to support').click()
  await expect(chat.getByText(/Sent to the demo support/)).toBeVisible()
  await layouts(a, 'override')
  await a.reload()
  await expect(a.getByLabel('Go Live Now')).toBeChecked()
  await a.getByLabel('Platform enabled').uncheck()
  await button(a, 'Save settings').click()
  await expect(c.locator('header .availability')).toHaveText('Paused')
  await expect(button(c, 'Review request')).toBeDisabled()
  await a.getByLabel('Platform enabled').check()
  await button(a, 'Save settings').click()
  await expect(button(c, 'Review request')).toBeEnabled()
  await a.getByLabel('Go Live Now').uncheck()
  await button(a, 'Save settings').click()
  await expect(button(c, 'Review request')).toBeDisabled()
  await expect(closed).toBeVisible()
})
test('shared rate table, batch, filtering, no-op, omitted actor and editor entry point', async ({
  page: a,
  context,
}) => {
  await enter(a)
  const c = await context.newPage()
  await enter(c, 'Client')
  await c.goto('/client/products')
  await button(c, 'Rate History').click()
  await expect(c.getByText(/History starts/)).toBeVisible()
  await a.goto('/admin/rates')
  await button(a, 'Edit selling rates').click()
  await field(a, 'USDT').fill('100.20')
  await field(a, 'AED').fill('27.50')
  await button(a, 'Save all rates').click()
  await a.locator('dialog').waitFor({ state: 'hidden' })
  await field(a, 'Buy').first().fill('100')
  await button(a, 'Save unsaved rates').click()
  await expect(c.locator('tbody tr')).toHaveCount(2)
  await field(a, 'Buy').first().fill('100.0')
  await button(a, 'Save unsaved rates').click()
  await expect(button(a, 'Save unsaved rates')).toHaveCount(0)
  await button(a, 'Rate History').click()
  await expect(a.locator('tbody tr')).toHaveCount(2)
  await expect(a.locator('tbody')).toContainText('Demo operator')
  await expect(c.locator('tbody')).not.toContainText('Demo operator')
  for (const p of [a, c]) {
    const row = p.locator('tbody tr').first()
    await expect(row).toContainText('100.00')
    await expect(row).toContainText('27.50')
    await expect(row).toContainText('126.00')
  }
  await layouts(a, 'rates-admin')
  await layouts(c, 'rates-client')
  await c.setViewportSize({ width: 320, height: 568 })
  const region = c.getByRole('region', { name: 'Compare selling rates' })
  await region.press('ArrowRight')
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  expect(await c.evaluate(() => window.scrollX)).toBe(0)
  await c.getByLabel('Update date', { exact: true }).fill('2000-01-01')
  await expect(c.getByText('No updates on this date.')).toBeVisible()
  await button(c, 'Clear date').click()
  await a.goto('/admin/products')
  await button(a, 'Edit product').first().click()
  await field(a, 'Buy').fill('100.20')
  await button(a, 'Preview changes').click()
  await a.locator('dialog .primary').last().click()
  await expect(c.locator('tbody tr')).toHaveCount(3)
  await a.reload()
  await a.goto('/admin/rates')
  await button(a, 'Rate History').click()
  await expect(a.locator('tbody tr')).toHaveCount(3)
})

test('issued PIN, first-login change, practice unlock, background lock and logout', async ({
  page: p,
  context,
}) => {
  await enter(p)
  await p.goto('/admin/clients/new')
  const form = p.locator('section').first()
  const issued = '0' + practiceCode().slice(1),
    nextPin = '8' + practiceCode().slice(1),
    secret = uuidV4(),
    next = uuidV4()
  const input = field(p, 'pin')
  await expect(input).toHaveAttribute('type', 'password')
  await expect(input).toHaveAttribute('inputmode', 'numeric')
  await layouts(p, 'client-create')
  for (const bad of ['123', '12345', 'ab34']) {
    await input.fill(bad)
    expect(await input.evaluate((el: HTMLInputElement) => el.validity.patternMismatch)).toBe(true)
    await input.blur()
    await expect(input).toHaveAccessibleDescription(/exactly four digits/)
    await expect(input).toHaveAttribute('aria-invalid', 'true')
  }
  await input.fill(issued)
  await expect(input).not.toHaveAttribute('aria-invalid', 'true')
  for (const [name, value] of Object.entries({
    name: 'Fixture tester',
    password: secret,
    confirm: secret,
    pin: issued,
    email: 'fixture@example.invalid',
    mobile: 'DEMO-333',
  })) {
    await form.locator('[name=' + name + ']').fill(value)
  }
  for (const select of await form.locator('select').all()) await select.selectOption({ index: 1 })
  await button(p, 'Create client').click()
  const summary = p.getByRole('dialog')
  for (const text of ['User ID', 'Password', 'PIN'])
    await expect(summary.getByText(text, { exact: true })).toBeVisible()
  await expect(button(p, 'Reveal demo credentials')).toHaveCount(0)
  await expect(summary).toContainText('They stay masked here')
  expect((await summary.innerText()).includes(secret)).toBe(false)
  await button(p, 'View clients').click()
  await button(p, 'Sign out').click()
  async function login(password: string) {
    await field(p, 'username').fill('Fixture tester')
    await field(p, 'password').fill(password)
    await button(p, 'Sign in').click()
  }
  await login(secret)
  await expect(button(p, 'Keep issued PIN')).toHaveAttribute('aria-pressed', 'true')
  await button(p, 'Change PIN').click()
  await layouts(p, 'onboarding')
  await field(p, 'next').fill(next)
  await field(p, 'confirm').fill(next)
  await field(p, 'newPin').fill(nextPin)
  await field(p, 'confirmPin').fill(issued)
  await button(p, 'Change password and sign out').click()
  await expect(p.getByRole('alert')).toContainText('PIN confirmation')
  await field(p, 'confirmPin').fill(nextPin)
  await button(p, 'Change password and sign out').click()
  await login(next)
  await expect(p).toHaveURL(/unlock/)
  await input.fill(issued)
  await button(p, 'Unlock').click()
  await expect(p.getByRole('alert')).toContainText('Incorrect PIN')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
  await input.fill(nextPin)
  await button(p, 'Unlock').click()
  await expect(p.locator('.wallet')).toBeVisible()
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'hidden')
  })
  await expect(p).toHaveURL(/unlock/)
  await input.fill(nextPin)
  await button(p, 'Unlock').click()
  await expect(p.locator('.wallet')).toBeVisible()
  const rowCount = () => p.evaluate(() => JSON.parse(localStorage.getItem('sstt.demo.v1')!).attendance.length)
  const before = await rowCount()
  for (const path of ['', '/client/statement', '/admin/attendance']) {
    if (!path) await p.reload()
    else await p.goto(path)
    await expect(p).toHaveURL(/unlock/)
    await expect(p.locator('#main')).toHaveCount(0)
    if (!path) await layouts(p, 'unlock')
    await button(p, 'Show practice code').click()
    const code = (await p.getByText(/Practice code ·/).innerText()).slice(-4)
    await input.fill(code)
    await button(p, 'Unlock').press('Enter')
    if (path === '/client/statement')
      await expect(p.getByRole('heading', { name: 'Statement', exact: true }).first()).toBeVisible()
    else await expect(p.locator('.wallet')).toBeVisible()
    expect(await rowCount()).toBe(before)
  }
  expect(
    await p.evaluate(
      (values) =>
        values.every((v) => !(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).includes(v)),
      [secret, next],
    ),
  ).toBe(true)
  const reopened = await context.newPage()
  await reopened.goto('/client/home')
  await expect(reopened).toHaveURL(/unlock/)
  await button(reopened, 'Back to sign in').click()
  await expect(p).toHaveURL(/login/)
  await p.reload()
  await expect(p.getByText('Welcome back')).toBeVisible()
  expect(await rowCount()).toBe(before)
  await p.getByText('First login & other profiles').click()
  await p.getByText('Fixture tester').click()
  await expect(p.getByText(/Practice sign-in/)).toBeVisible()
})

test.describe('touch quick unlock', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } })
  test('PIN with a reduced keyboard viewport, direct reopen and drawer sign-out', async ({ page: p }) => {
    await enter(p, 'Client')
    await button(p, 'More').tap()
    await p.locator('dialog a[href="/client/security"]').tap()
    const pin = '0' + practiceCode().slice(1)
    const secure = p.locator('section').last()
    for (const name of ['next', 'confirm']) await secure.locator('[name=' + name + ']').fill(pin)
    await button(p, 'Save PIN').tap()
    await button(p, 'Lock session').tap()
    const input = field(p, 'pin')
    await input.tap()
    await p.setViewportSize({ width: 320, height: 252 })
    await input.fill(pin)
    await button(p, 'Unlock').tap()
    await expect(p).toHaveURL('/client/security')
    await p.setViewportSize({ width: 320, height: 568 })
    await p.locator('.bottom a[href="/client/products"]').tap()
    await expect(p).toHaveURL('/client/products')
    await p.reload()
    await expect(p.locator('#main')).toHaveCount(0)
    await button(p, 'Show practice code').tap()
    await input.fill((await p.getByText(/Practice code ·/).innerText()).slice(-4))
    await button(p, 'Unlock').tap()
    await expect(p).toHaveURL('/client/products')
    await button(p, 'Rate History').tap()
    await p.getByLabel('Update date', { exact: true }).tap()
    await expect.poll(() => p.locator('.date-control input').evaluate((el) => el.matches(':open'))).toBe(true)
    await p.keyboard.press('Escape')
    await button(p, 'More').tap()
    await p.locator('dialog').getByText('Sign out').tap()
    await expect(p).toHaveURL('/login')
    await p.reload()
    await expect(p.getByText('Welcome back')).toBeVisible()
  })
})
