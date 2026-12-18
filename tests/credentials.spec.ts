import { test, expect, type Page } from '@playwright/test'
import { uuidV4 } from '../src/domain/uuid'
import { practiceCode } from '../src/services/demoAuth'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const input = (p: Page, name: string) => p.locator('[name="' + name + '"]').first()
const fillProfile = async (p: Page) => {
  const form = p.locator('section form').first()
  for (const [key, value] of Object.entries({
    name: 'Demo tester',
    email: 'fixture@example.invalid',
    mobile: 'DEMO-456',
  }))
    await input(p, key).fill(value)
  for (const select of await form.locator('select').all()) await select.selectOption({ index: 1 })
}
async function createPage(p: Page, origin = '') {
  await p.goto(origin + '/login')
  await button(p, 'Admin').click()
  await p.waitForURL('**/admin/overview')
  await p.goto(origin + '/admin/clients/new')
  await button(p, 'Create client').waitFor()
}
async function signOut(p: Page) {
  if (await button(p, 'Open menu').isVisible()) await button(p, 'Open menu').click()
  await button(p, 'Sign out').click()
  await p.waitForURL('**/login')
  await input(p, 'username').waitFor()
}
async function checkLayout(p: Page) {
  const valid = await p.evaluate(() => {
    const root = document.querySelector('dialog[open]') || document.querySelector('section')!
    if (document.documentElement.scrollWidth > innerWidth || root.scrollWidth > root.clientWidth + 1)
      return false
    const secretInputs = Array.from(root.querySelectorAll<HTMLInputElement>('.secret-input input'))
    for (const el of root.querySelectorAll('input, button, select, small, dd')) {
      const bounds = el.getBoundingClientRect()
      if (bounds.left < 0 || bounds.right > innerWidth + 1) return false
      if (el.tagName === 'BUTTON' && bounds.height < 44) return false
    }
    return secretInputs.every((el) => {
      const icon = el.nextElementSibling!.getBoundingClientRect(),
        rect = el.getBoundingClientRect()
      return (
        rect.width === secretInputs[0].getBoundingClientRect().width &&
        rect.height === secretInputs[0].getBoundingClientRect().height &&
        icon.right <= rect.right + 1 &&
        icon.left >= rect.right - parseFloat(getComputedStyle(el).paddingRight) - 1 &&
        Math.abs(icon.top + icon.bottom - (rect.top + rect.bottom)) < 2
      )
    })
  })
  expect(valid).toBe(true)
}
test('admin form validates each field, rechecks edits, resets safely and reads silent autofill', async ({
  page: p,
}) => {
  await createPage(p)
  const pass = input(p, 'password'),
    confirm = input(p, 'confirm'),
    pin = input(p, 'pin'),
    submit = button(p, 'Create client')
  await fillProfile(p)
  await submit.click()
  for (const field of [pass, confirm, pin]) await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(pass).toBeFocused()
  await pass.fill('short')
  await confirm.fill('short')
  await submit.click()
  await expect(pass).toHaveAccessibleDescription(/at least 8/)
  const password = ' ' + uuidV4() + ' Ab! ' + uuidV4().repeat(7) + ' '
  await pass.fill(password)
  await expect(confirm).toHaveAccessibleDescription(/do not match/)
  await confirm.clear()
  await submit.click()
  await expect(confirm).toHaveAccessibleDescription(/Confirm your password/)
  await confirm.fill(password)
  await pass.fill(password.trim())
  await expect(confirm).toHaveAccessibleDescription(/do not match/)
  p.once('dialog', (d) => d.dismiss())
  await button(p, 'Generate demo credentials').click()
  expect((await pass.inputValue()) === password.trim()).toBe(true)
  await button(p, 'Reset form').click()
  for (const field of [pass, confirm, pin]) await expect(field).toHaveValue('')
  await expect(p.getByRole('alert')).toHaveCount(0)
  await fillProfile(p)
  await button(p, 'Generate demo credentials').click()
  const code = ((await pin.inputValue()).startsWith('0') ? '1' : '0') + practiceCode().slice(1)
  await p.evaluate(
    ([value, code]) => {
      for (const [name, text] of Object.entries({ password: value, confirm: value, pin: code }))
        (document.querySelector('[name=' + name + ']') as HTMLInputElement).value = text
    },
    [password, code],
  )
  await submit.click()
  const dialog = p.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(button(p, 'Reveal demo credentials')).toHaveCount(0)
  expect((await dialog.innerText()).includes(password)).toBe(false)
  await button(p, 'View clients').click()
  await p.locator('aside a[href="/admin/clients/new"]').click()
  await expect(pass).toHaveValue('')
  await fillProfile(p)
  await button(p, 'Generate demo credentials').click()
  await submit.click()
  await expect(input(p, 'name')).toHaveAccessibleDescription(/already in use/)
  await expect(dialog).toHaveCount(0)
  await expect(p.locator('.toast')).toHaveCount(0)
  await signOut(p)
  await p.evaluate((value) => {
    document.querySelector<HTMLInputElement>('[name=username]')!.value = 'Demo tester'
    document.querySelector<HTMLInputElement>('[name=password]')!.value = value
  }, password)
  await button(p, 'Sign in').click()
  await expect(p).toHaveURL(/first-login$/)
  await button(p, 'Back to sign in').click()
  await input(p, 'username').waitFor()
  await p.reload()
  await button(p, 'First login & other profiles').click()
  await p.getByRole('button', { name: 'Demo tester Get practice password' }).click()
  const practice = (await p.getByText(/Practice sign-in/).innerText()).split(' ').at(-1)!
  await input(p, 'password').fill(practice)
  await button(p, 'Sign in').click()
  await expect(p).toHaveURL(/first-login$/)
})

test('paste preserves password spaces and leading-zero PIN, reset policy applies to admin resets', async ({
  page: p,
}) => {
  await createPage(p)
  const source = input(p, 'basis')
  for (const [name, text] of [
    ['password', ' ' + uuidV4() + ' A! '],
    ['pin', '0' + practiceCode().slice(1)],
  ]) {
    await source.fill(text)
    await source.press('Control+a')
    await source.press('Control+c')
    const field = input(p, name)
    await field.press('Control+v')
    expect((await field.inputValue()) === text).toBe(true)
  }
  await source.clear()
  await p.goto('/admin/clients')
  await button(p, 'C Change password').first().click()
  const dialog = p.getByRole('dialog')
  for (const name of ['password', 'confirm']) await dialog.locator('[name=' + name + ']').fill('short')
  await button(p, 'Confirm change').click()
  await expect(dialog.getByRole('alert')).toContainText('at least 8')
  const reset = uuidV4()
  await dialog.locator('[name=password]').fill(reset)
  await expect(dialog.locator('[name=confirm]')).toHaveAccessibleDescription(/do not match/)
  await dialog.locator('[name=confirm]').fill(reset)
  await button(p, 'Confirm change').click()
  await expect(dialog).toHaveCount(0)
})

test.describe('credential workflow on mobile HTTP and HTTPS origins', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 940],
  ]) {
    test('complete creation and first login at ' + width, async ({ page: p, context, baseURL }) => {
      const origin =
        width === 320 || width === 390 || width === 768 ? 'http://192.0.2.1' : 'https://sstt.test'
      await context.route(origin + '/**', async (route) => {
        const url = new URL(route.request().url())
        await route.fulfill({ response: await context.request.get(baseURL + url.pathname + url.search) })
      })
      const errors: string[] = []
      p.on('pageerror', () => errors.push('page error'))
      p.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type())
      })
      await p.setViewportSize({ width, height })
      await createPage(p, origin)
      expect(await p.evaluate(() => window.isSecureContext)).toBe(origin.startsWith('https'))
      await button(p, 'Create client').tap()
      await checkLayout(p)
      await fillProfile(p)
      const pin = input(p, 'pin'),
        pass = input(p, 'password'),
        confirm = input(p, 'confirm')
      await expect(pin).toHaveAttribute('inputmode', 'numeric')
      await button(p, 'Generate demo credentials').tap()
      const issued = await pass.inputValue(),
        code = await pin.inputValue()
      expect(issued.length >= 8 && issued === (await confirm.inputValue()) && /^\d{4}$/.test(code)).toBe(true)
      for (const field of [pass, confirm, pin]) {
        const toggle = field.locator('..').getByRole('button')
        await toggle.tap()
        await expect(field).toHaveAttribute('type', 'text')
        await toggle.tap()
        await expect(field).toHaveAttribute('type', 'password')
      }
      if (width === 320) {
        await pin.tap()
        await p.setViewportSize({ width, height: 254 })
        await pin.scrollIntoViewIfNeeded()
        await expect(pin).toBeInViewport()
        await p.setViewportSize({ width, height })
      }
      await checkLayout(p)
      const submit = button(p, 'Create client')
      await submit.scrollIntoViewIfNeeded()
      if (width === 375)
        await submit.evaluate((el) => {
          ;(el as HTMLButtonElement).click()
          ;(el as HTMLButtonElement).click()
        })
      else await submit.tap()
      const dialog = p.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await checkLayout(p)
      const values = dialog.locator('dd')
      const id = await values.first().innerText()
      expect((await values.nth(1).innerText()).includes(issued)).toBe(false)
      await button(p, 'Reveal demo credentials').tap()
      expect(issued === (await values.nth(1).innerText()) && code === (await values.nth(2).innerText())).toBe(
        true,
      )
      await checkLayout(p)
      await button(p, 'Hide demo credentials').tap()
      await button(p, 'View clients').tap()
      await expect(p.getByRole('heading', { name: 'Demo tester', exact: true })).toHaveCount(1)
      await signOut(p)
      await button(p, 'First login & other profiles').tap()
      await p.getByRole('button', { name: 'Demo tester First login' }).tap()
      await expect(input(p, 'username')).toHaveValue(id)
      await expect(input(p, 'password')).toBeFocused()
      await input(p, 'password').fill(issued)
      await button(p, 'Sign in').tap()
      await expect(button(p, 'Keep issued PIN')).toHaveAttribute('aria-pressed', 'true')
      const updated = ' A! ' + uuidV4() + ' '
      for (const name of ['next', 'confirm']) await input(p, name).fill(updated)
      await button(p, 'Change password and sign out').tap()
      await input(p, 'username').fill(id)
      await input(p, 'password').fill(updated)
      await button(p, 'Sign in').tap()
      await pin.fill(code)
      await button(p, 'Unlock').tap()
      await expect(p.locator('.wallet')).toBeVisible()
      await p.reload()
      await button(p, 'Show practice code').tap()
      await pin.fill((await p.getByText(/Practice code/).innerText()).slice(-4))
      await button(p, 'Unlock').tap()
      await expect(p.locator('.wallet')).toBeVisible()
      await signOut(p)
      await p.reload()
      await expect(p.getByText('Welcome back')).toBeVisible()
      expect(
        await p.evaluate(
          (secrets) => {
            const stored = [...Object.values(localStorage), ...Object.values(sessionStorage)].join('')
            return secrets.every((secret) => !stored.includes(JSON.stringify(secret)))
          },
          [issued, updated, code],
        ),
      ).toBe(true)
      await context.unrouteAll({ behavior: 'wait' })
      expect(errors).toEqual([])
    })
  }
})
