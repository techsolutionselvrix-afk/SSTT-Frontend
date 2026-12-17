import { practiceCode } from '../src/services/demoAuth'
import { uuidV4 } from '../src/domain/uuid'
import { test, expect } from '@playwright/test'
test('customer actions, accounting, group creation and client filters', async ({ page: p }) => {
  p.setDefaultTimeout(5500)
  p.on('dialog', (d) => d.accept())
  const click = (name: string) => p.getByRole('button', { name, exact: true }).first().click()
  const fill = (name: string, v: string) => p.locator('dialog [name=' + name + ']').fill(v)
  await p.goto('/login')
  await click('Admin')
  await p.waitForURL('**/admin/overview')
  await p.goto('/admin/accounts')
  await click('New party')
  await fill('name', 'Party A')
  await click('Save changes')
  await p.getByLabel('Ledger account').selectOption({ label: 'Party A' })
  await click('Week-wise')
  await click('Month-wise')
  await p.goto('/admin/clients/new')
  const group = p.locator('section').last()
  for (const [n, v] of Object.entries({
    holder: 'Holder',
    mobile: 'DEMO-900',
    email: 'holder@example.invalid',
    name: 'Second Group',
  }))
    await group.locator('[name=' + n + ']').fill(v)
  await click('Create group')
  const client = p.locator('section').first(),
    secret = uuidV4()
  for (const [n, v] of Object.entries({
    name: 'Fictional user',
    mobile: 'DEMO-123',
    email: 'member@example.invalid',
    pin: '0' + practiceCode().slice(1),
    password: secret,
    confirm: secret,
  }))
    await client.locator('[name=' + n + ']').fill(v)
  for (const [n, label] of Object.entries({
    referrer: 'Second Group',
    group: 'Second Group',
    account: 'Party A',
  }))
    await client.locator('[name=' + n + ']').selectOption({ label })
  await click('Create client')
  await expect(p.getByRole('dialog')).toContainText('Demo credentials preview')
  await click('View clients')
  await expect(p.getByText('Fictional user')).toBeVisible()
  await click('Groups')
  await expect(p.getByText('Second Group')).toBeVisible()
  await click('Account holders')
  await expect(p.getByText('Party A')).toBeVisible()
  await click('Active clients')
  await p.getByRole('searchbox').fill('Fictional')
  for (const [i, name] of ['D Deposit wallet balance', 'W Withdraw wallet balance'].entries()) {
    await click(name)
    await fill('amount', i ? '25' : '100')
    await fill('ref', 'TEST-' + i)
    await fill('note', 'Sample')
    await click(i ? 'Confirm debit' : 'Confirm credit')
  }
  await expect(p.getByText('₹75.00')).toBeVisible()
  await click('G Change group')
  await p.locator('dialog select').selectOption({ label: 'Lotus Circle' })
  await click('Confirm change')
  await click('E Edit client details')
  await fill('basis', 'Pending')
  await click('Save changes')
  await click('C Change password')
  await fill('password', secret)
  await fill('confirm', secret)
  await click('Confirm change')
  await click('L Lock login')
  await fill('reason', 'Review')
  await click('Confirm change')
  await click('Locked clients')
  await click('L Unlock login')
  await fill('reason', 'Reviewed')
  await click('Confirm change')
  await click('Active clients')
  await expect(p.getByText('Fictional user')).toBeVisible()
})
test('smoke measurement for local login and dashboard', async ({ page: p }) => {
  await p.addInitScript(() => {
    const values = { lcp: 0, cls: 0 }
    Object.assign(window, { values })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) values.lcp = e.startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if ('value' in e) values.cls += Number(e.value)
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  for (const path of ['/login', '/client/home']) {
    await p.goto(path)
    await expect(p.locator('.intro')).toHaveCount(0)
    await p.waitForTimeout(150)
    console.log(path, await p.evaluate(() => Reflect.get(window, 'values')))
    if (path === '/login') {
      await p.getByRole('button', { name: 'Client', exact: true }).click()
      await p.waitForURL('**/client/home')
    }
  }
})
