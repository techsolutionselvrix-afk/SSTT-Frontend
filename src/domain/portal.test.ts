import { practiceCode } from '../services/demoAuth'
import { uuidV4 } from './uuid'
import { expect, it } from 'vitest'
import { seed } from './seed'
import {
  balance,
  block,
  decimal,
  escalation,
  quote,
  validate,
  company,
  afterHours,
  unread,
  regular,
  faq,
  money,
} from './model'
import { createStore, type RequestInput } from '../services/store'
import { statement, pdf } from './statement'
const order: RequestInput = {
  id: 'DEMO-A',
  kind: 'Buy',
  product: 'USDT',
  quantity: 500,
  revision: 1,
  city: 'Mumbai',
  to: 'Delhi',
  preference: 'Wallet review',
  weight: false,
}
it('formats scaled amounts exactly and accepts explicit positive offsets', () => {
  expect(money(Number.MAX_SAFE_INTEGER)).toBe('₹9,00,71,99,25,47,409.91')
  expect(decimal('+0.02', 2, true)).toBe(2)
})
it('rejects invalid holidays and keeps schedule text synchronized', async () => {
  const a = createStore()
  await a.auth.enter('ADMIN')
  const settings = a.get().data.settings
  await expect(a.settings.save({ ...settings, holidays: '2026-02-31' })).rejects.toThrow()
  await a.settings.save({ ...settings, opens: '11:00' })
  expect(a.get().data.notices[0].message).toContain('11:00')
  a.auth.logout()
  await a.auth.enter('CL-101')
  await a.support.send('CL-101', 'When are requests open?', 'Website')
  expect(a.get().data.messages.at(-1)?.text).toContain('11:00')
})
const store = () => {
  const a = createStore()
  return {
    a,
    d: () => a.get().data,
    login: async (id = 'CL-101') => {
      a.auth.logout()
      await a.auth.enter(id)
    },
  }
}
it('handles boundaries, holidays, override and higher priority blocks', () => {
  const {
    settings: s,
    clients: [c],
    products: [p],
  } = seed()
  for (const [time, open] of [
    ['11:29', false],
    ['11:30', true],
    ['18:59', true],
    ['19:00', false],
  ] as const)
    expect(regular({ ...s, time })).toBe(open)
  expect(regular({ ...s, day: '2026-12-20' })).toBe(false)
  s.holidays = s.day
  expect(block(s)).toBeTruthy()
  s.override = true
  expect(block(s)).toBe('')
  expect(block(s, { ...c, locked: true })).toMatch(/locked/)
  expect(block(s, c, { ...p, state: 'Suspended' })).toMatch(/unavailable/)
})
it('supports manual, robot, whole units and precision', () => {
  const [u, p] = seed().products
  expect(quote(p, 'Sell', 24999).rate).toBe(2665)
  expect(quote(p, 'Sell', 25000).rate).toBe(2668)
  expect(quote(u, 'Buy', 500).total).toBe(5035000)
  expect(() => quote(u, 'Buy', 499)).toThrow()
  u.Sell.base = 50
  expect(quote(u, 'Sell', 10000).rate).toBe(9860)
  p.Sell.slabs[2].max = 25000
  expect(() => validate(p)).toThrow(/overlap/)
  expect(decimal('0.01')).toBe(1)
  expect(() => decimal('0.111')).toThrow()
  expect(() => decimal('-2')).toThrow()
  expect(decimal('-0.05', 2, true)).toBe(-5)
})
it('rejects stale, closed and unsupported requests and freezes quotes', async () => {
  const { a, d, login } = store()
  await login()
  await a.orders.submit(order)
  await expect(a.orders.submit(order)).rejects.toThrow(/Already/)
  await expect(a.orders.submit({ ...order, id: 'x', product: 'GBP' })).rejects.toThrow()
  await expect(a.orders.submit({ ...order, id: 'x', kind: 'Sell' })).rejects.toThrow()
  await login('ADMIN')
  const p = d().products[0]
  await a.catalog.save({ ...p, Buy: { ...p.Buy, base: 12000 } })
  await login()
  await expect(a.orders.submit({ ...order, id: 'x' })).rejects.toThrow(/changed/)
  expect(d().orders[0].rate).toBe(10070)
  await login('ADMIN')
  await a.settings.save({ ...d().settings, time: '19:00' })
  await login()
  for (const kind of ['Refill', 'Buy', 'Domestic', 'Sell'] as const)
    await expect(a.orders.submit({ ...order, id: 'closed', product: 'AED', kind })).rejects.toThrow(/Closed/)
  await a.support.send('CL-101', Object.keys(faq)[0], 'Website')
  expect(d().messages.at(-1)?.text).toBe(afterHours)
  expect(d().messages.at(-2)?.by).toBe('FAQ')
})
it('maps perspectives, enforces evidence and single completion, never calculates commission', async () => {
  const { a, d, login } = store()
  await login()
  const id = await a.orders.submit(order)
  expect(company.Buy).toBe('Sale')
  expect(company.Sell).toBe('Purchase')
  await expect(a.orders.advance(id, 'Receipt')).rejects.toThrow(/evidence/)
  await expect(a.orders.advance(id, 'Delivery', 'Sample')).rejects.toThrow()
  await a.orders.advance(id, 'Receipt', 'Sample')
  await expect(a.orders.advance(id, 'Match', 'Confirm')).rejects.toThrow()
  await login('ADMIN')
  await a.orders.advance(id, 'Match', 'Confirm')
  await login()
  await expect(a.orders.advance(id, 'Scanner', 'Mismatch')).rejects.toThrow()
  await a.orders.advance(id, 'Scanner', 'Match')
  await login('ADMIN')
  await a.orders.advance(id, 'Delivery', 'Sample')
  await expect(a.orders.advance(id, 'Delivery', 'Sample')).rejects.toThrow()
  expect(d().tokens.find((t) => t.order === id)?.used).toBe(true)
  expect(d().commissions).toEqual(seed().commissions)
})
it('retains cancelled references without assigning them again and guards ownership', async () => {
  const { a, d, login } = store()
  await login()
  const id = await a.orders.submit(order),
    token = d().orders[0].token
  await login('CL-102')
  const pass = uuidV4()
  await a.auth.password(pass, '')
  await a.auth.enter('CL-102', pass)
  await expect(a.orders.advance(id, 'Receipt', 'Sample')).rejects.toThrow()
  await login('ADMIN')
  await a.orders.cancel(id, 'Sample return')
  expect(d().tokens.find((t) => t.id === token)?.returned).toBe(true)
  await expect(a.orders.cancel(id, 'Duplicate')).rejects.toThrow()
  await login()
  await a.orders.submit({ ...order, id: 'x' })
  await a.orders.submit({ ...order, id: 'y' })
  expect(d().orders[1].token).not.toBe(token)
  expect(d().orders[1].token).not.toBe(d().orders[0].token)
  expect(d().orders[0].token).not.toBe(token)
})
it('requires reviewed quote, acceptance and evidence for city flows', async () => {
  const { a, login, d } = store()
  for (const kind of ['Domestic', 'Sell'] as const) {
    await login()
    const id = await a.orders.submit({ ...order, product: 'AED', id: kind, kind })
    await login('ADMIN')
    await a.orders.advance(id, 'Quote', 'Sample fee', 100)
    await login()
    await a.orders.advance(id, 'Agreement', 'Agree')
    await a.orders.advance(id, 'Receipt', 'Sample')
    await login('ADMIN')
    await a.orders.advance(id, 'Acknowledge', 'Confirm')
    await a.orders.advance(id, 'Delivery', 'Sample')
    expect(d().orders[0].stage).toBe('Complete')
  }
})
it('uses injected elapsed time and cancels escalation after a reply', async () => {
  let now = 50
  const a = createStore(undefined, undefined, () => now),
    ms = () => a.get().data.messages
  await a.auth.enter('CL-101')
  await a.support.send('CL-101', 'Unknown issue', 'Website')
  expect(escalation(ms(), now + 599999)).toBe(0)
  now += 600000
  expect(escalation(ms(), now)).toBe(10)
  now += 600000
  expect(escalation(ms(), now)).toBe(20)
  a.auth.logout()
  await a.auth.enter('ADMIN')
  await a.support.send('CL-101', 'Sample reply', 'Website')
  expect(escalation(ms(), now)).toBe(0)
  expect(unread(ms())).toBe(0)
})
it('balances posted refills and rejects duplicate reversals', async () => {
  const { a, d, login } = store()
  const id = 'CL-101',
    initial = balance(d().entries, id)
  await login()
  await a.orders.submit({ ...order, kind: 'Refill' })
  await a.orders.advance(order.id, 'Receipt', 'Sample')
  await login('ADMIN')
  await a.orders.advance(order.id, 'Acknowledge', 'Confirm')
  expect(balance(d().entries, id)).toBe(initial + 500)
  const entry = d().entries.at(-1)!
  await a.ledger.reverse(entry.id, 'Demo correction')
  await expect(a.ledger.reverse(entry.id, 'Again')).rejects.toThrow()
  expect(balance(d().entries, id)).toBe(initial)
  expect(balance(d().entries, 'COMPANY')).toBe(-initial)
  const r = statement(d().entries, id, '2026-12-12', '2026-12-12')
  expect(r.opening).toBe(15000000)
  expect(r.closing).toBe(12500000)
  const bytes = await pdf({ ...r, rows: Array(45).fill(r.rows[0]) }, 'Demo')
  const { PDFDocument } = await import('pdf-lib')
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(3)
})
it('handles group, client, account, edits, access, password, token duplicates and reset', async () => {
  const { a, d, login } = store()
  await login('ADMIN')
  await a.ledger.party('Demo party')
  await a.customers.group({ ...d().groups[0], id: 'G2', name: 'Group 2' })
  const c = {
    ...d().clients[0],
    id: 'CL-X',
    name: 'New Person',
    group: 'G2',
    account: d().parties.at(-1)!.id,
  }
  await a.customers.save(c, uuidV4(), practiceCode())
  await a.ledger.post(c.id, 500, 'SAMPLE1', 'Deposit')
  await a.ledger.post(c.id, -200, 'SAMPLE2', 'Withdrawal')
  expect(balance(d().entries, c.id)).toBe(300)
  await expect(a.ledger.post(c.id, -400, 'SAMPLE3', 'Withdrawal')).rejects.toThrow()
  await a.customers.save({ ...d().clients.at(-1)!, group: 'G1', rate: 'Unconfirmed' })
  const resetPassword = uuidV4()
  await a.customers.reset(c.id, resetPassword)
  await a.customers.lock(c.id, 'lock')
  await expect(a.tokens.save({ ...d().tokens[5], id: 'COPY' })).rejects.toThrow()
  await expect(login(c.id)).rejects.toThrow(/locked/)
  await login('ADMIN')
  await a.customers.lock(c.id, 'unlock')
  a.auth.logout()
  await a.auth.enter(c.id, resetPassword)
  await expect(a.orders.submit(order)).rejects.toThrow()
  await login('ADMIN')
  await a.settings.reset()
  expect(d().clients).toHaveLength(3)
})
