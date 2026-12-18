import { expect, it } from 'vitest'
import { createStore, type RequestInput } from '../services/store'
import { seed } from './seed'
import { block, type Product } from './model'
import { available, tokenStatus } from './addons'
import { trashRows, type ItemRef } from './trash'

const request: RequestInput = {
  kind: 'Buy',
  product: 'USDT',
  quantity: 500,
  id: 'TEST-ORDER',
  revision: 1,
  weight: false,
  city: 'Mumbai',
  to: 'Delhi',
  preference: 'Wallet review',
}
async function setup() {
  let json = JSON.stringify(seed())
  const port = {
    getItem: () => json,
    setItem: (_: string, v: string) => {
      json = v
    },
  }
  const a = createStore(port),
    d = () => a.get().data,
    reload = () => createStore(port).get().data
  async function login(role = 'ADMIN') {
    a.auth.logout()
    await a.auth.enter(role)
  }
  await login()
  const product = () => d().products[0]
  const ref = (): ItemRef => ({ kind: 'Product', id: product().id, version: product().revision })
  const rows = () => trashRows(reload(), 'All Items', '')
  const update = (edit: Partial<Product>) => a.catalog.save({ ...product(), ...edit })
  return { a, d, login, product, update, ref, rows, reload }
}
it('adds stock only when absent and migrates legacy assignment history safely', () => {
  const d = seed()
  Reflect.deleteProperty(d.products[0], 'stock')
  d.products[0].state = 'Suspended'
  d.products[1].stock = 'Out of stock'
  d.orders[0].stage = 'Cancelled'
  delete d.tokens[0].order
  const next = createStore({
    getItem: () => JSON.stringify(d),
    setItem: () => {
      throw Error('unexpected write')
    },
  }).get().data
  expect(next.products[0]).toMatchObject({ stock: 'In stock', state: 'Suspended' })
  expect(next.products[1]).toEqual(d.products[1])
  expect(available(next.tokens[0])).toBe(false)
  expect(next.orders).toEqual(d.orders)
})
it('enforces independent availability and suspension with and without override', async () => {
  const { a, d, product, update, reload, login } = await setup()
  const original = product()
  await a.settings.save({ ...d().settings, time: '21:00', override: true, reason: 'Test' })
  const checkBlock = () => block(d().settings, d().clients[0], product(), 'Buy')
  expect(checkBlock()).toBe('')
  expect(block(d().settings, undefined, undefined, 'Buy')).toMatch(/unavailable/)
  expect(block(d().settings, { ...d().clients[0], locked: true }, original, 'Buy')).toMatch(/locked/)
  expect(
    block(d().settings, d().clients[0], { ...original, Buy: { ...original.Buy, base: 0 } }, 'Buy'),
  ).toMatch(/Rate/)
  await update({ stock: 'Out of stock' })
  expect(reload().products[0].stock).toBe('Out of stock')
  await login('CL-101')
  await expect(a.orders.submit(request)).rejects.toThrow(/out of stock/)
  await login()
  await update({ state: 'Suspended' })
  expect(reload().products[0]).toMatchObject({
    stock: 'Out of stock',
    state: 'Suspended',
    Buy: original.Buy,
    Sell: original.Sell,
  })
  await login('CL-101')
  for (const kind of ['Buy', 'Sell'] as const)
    await expect(a.orders.submit({ ...request, kind, revision: product().revision })).rejects.toThrow(
      /suspended/,
    )
  await login()
  await update({ state: 'Live' })
  expect(checkBlock()).toMatch(/out of stock/)
  await update({ stock: 'In stock' })
  expect(checkBlock()).toBe('')
  await update({ state: 'Suspended' })
  await a.settings.save({ ...d().settings, override: false })
  await update({ state: 'Live' })
  expect(checkBlock()).toMatch(/Closed/)
  expect(reload().history).toHaveLength(0)
})
it('allows client selling without company stock and rechecks pending quotes before reservation', async () => {
  const { a, d, login } = await setup()
  const aed = () => d().products[1]
  await a.catalog.save({ ...aed(), stock: 'Out of stock' })
  await login('CL-101')
  const id = await a.orders.submit({ ...request, kind: 'Sell', product: 'AED', revision: aed().revision })
  await login()
  await a.orders.advance(id, 'Quote', 'Sample charge', 20)
  await a.catalog.save({ ...aed(), state: 'Suspended' })
  await login('CL-101')
  await expect(a.orders.advance(id, 'Agreement', 'Agree')).rejects.toThrow(/suspended/)
  await login()
  await a.trash.remove({ kind: 'Product', id: 'AED', version: aed().revision })
  await login('CL-101')
  await expect(a.orders.advance(id, 'Agreement', 'Agree')).rejects.toThrow(/unavailable/)
  expect(d().orders[0].stage).toBe('Agreement')
  expect(d().tokens.some((t) => t.order === id)).toBe(false)
})
it('preserves configuration, history and ledger, protects deleted IDs, and requires explicit review', async () => {
  const { a, d, login, product, ref, rows, reload, update } = await setup()
  await update({ Buy: { ...product().Buy, base: 10010 } })
  await update({ stock: 'Out of stock', state: 'Suspended' })
  const old = product(),
    before = d(),
    del = ref()
  await a.trash.remove(del)
  await expect(a.trash.remove(del)).rejects.toThrow()
  expect(rows()).toHaveLength(1)
  expect(reload()).toMatchObject({
    orders: before.orders,
    entries: before.entries,
    commissions: before.commissions,
    history: before.history,
  })
  await expect(update({ state: 'Live' })).rejects.toThrow()
  await expect(a.catalog.save({ ...old, revision: 0, state: 'Draft' })).rejects.toThrow()
  const other = d().products[1]
  await a.catalog.save({ ...other, Buy: { ...other.Buy, base: 2900 } })
  expect(d().history[0].rates.USDT).toBeUndefined()
  expect(d().history[1]).toEqual(before.history[0])
  await login('CL-101')
  await expect(a.orders.submit({ ...request, revision: product().revision })).rejects.toThrow(/unavailable/)
  await expect(a.trash.restore(rows()[0])).rejects.toThrow(/role/)
  await expect(a.trash.remove(del)).rejects.toThrow(/role/)
  await login()
  const restore = rows()[0]
  await a.trash.restore(restore)
  await expect(a.trash.restore(restore)).rejects.toThrow()
  expect(rows()).toHaveLength(0)
  expect(reload().products.filter((p) => p.id === old.id)).toHaveLength(1)
  expect(product()).toMatchObject({
    ...old,
    revision: old.revision + 2,
    reviewRequired: true,
    restored: { by: before.settings.admin, at: expect.stringMatching(/\+05:30$/) },
  })
  await update({ reviewRequired: false, state: 'Live', stock: 'In stock' })
  await login('CL-101')
  await expect(a.orders.submit({ ...request, revision: product().revision })).rejects.toThrow(/review/)
  await login()
  await a.catalog.approve(product())
  expect(reload().products[0].reviewRequired).toBe(false)
  await login('CL-101')
  await expect(a.orders.submit({ ...request, revision: product().revision })).resolves.toBe(request.id)
  expect(d().history).toHaveLength(2)
})
it('keeps conflicting products in trash and rejects invalid saved-token restoration', async () => {
  const { a, d, product, ref, rows } = await setup()
  const old = product()
  await a.trash.remove({ id: 'TK-7', kind: 'Saved Token', version: 0 })
  await a.trash.remove(ref())
  await a.catalog.save({ ...d().products[2], name: old.name.toUpperCase() })
  await expect(a.trash.restore(rows().find((x) => x.kind === 'Product')!)).rejects.toThrow(/name/)
  await expect(a.trash.restore(rows().find((x) => x.kind === 'Saved Token')!)).rejects.toThrow(/product/)
  expect(rows()).toHaveLength(2)
})
it('never allocates trashed, consumed, manually used or pending references', async () => {
  const { a, d, rows, login, reload } = await setup()
  const saved = d().tokens[6],
    used = d().tokens[2],
    manual = d().tokens[8]
  await a.tokens.save(manual, true, true)
  await expect(a.trash.remove({ kind: 'Used Token', id: 'TK-1', version: 0 })).rejects.toThrow(/pending/)
  for (const [t, kind, version] of [
    [saved, 'Saved Token', 0],
    [used, 'Used Token', 0],
    [manual, 'Used Token', 1],
  ] as const)
    await a.trash.remove({ id: t.id, kind, version })
  expect(rows()).toHaveLength(3)
  await expect(a.tokens.save({ ...saved, version: 1 }, true)).rejects.toThrow()
  await expect(a.tokens.save({ ...saved, id: 'TK-COPY' })).rejects.toThrow(/unique/)
  await login('CL-101')
  await a.orders.submit(request)
  expect([saved.id, used.id, manual.id]).not.toContain(d().orders[0].token)
  await a.orders.advance(request.id, 'Receipt', 'Sample')
  await login()
  await a.orders.advance(request.id, 'Match', 'Confirm')
  const pending = d().tokens.find((t) => t.order === request.id)!
  await expect(
    a.trash.remove({ id: pending.id, kind: 'Used Token', version: pending.version! }),
  ).rejects.toThrow(/pending/)
  for (const row of rows()) await a.trash.restore(row)
  const tokens = reload().tokens
  expect(tokens[2]).toMatchObject({ ...used, version: 2 })
  expect(tokens[2].order).toBe('SSTT-5015')
  expect(tokenStatus(tokens[8])).toBe('Used by Admin')
  expect(available(tokens[8])).toBe(false)
  expect(available(tokens[2])).toBe(false)
  expect(available(tokens[6])).toBe(true)
  await login('CL-101')
  await a.orders.submit({ ...request, id: 'TEST-NEXT' })
  expect(d().orders[0].token).toBe(saved.id)
  await a.orders.submit({ ...request, id: 'TEST-LAST' })
  expect([saved.id, used.id, manual.id]).not.toContain(d().orders[0].token)
})
