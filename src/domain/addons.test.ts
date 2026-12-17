import { practiceCode } from '../services/demoAuth'
import { uuidV4 } from './uuid'
import { expect, it } from 'vitest'
import { seed } from './seed'
import { createStore } from '../services/store'
import { migrate, available, tokenStatus, ist } from './addons'

function memory() {
  const values = new Map<string, string>()
  return {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => values.set(k, v),
    values,
  }
}
const fixed = () => Date.UTC(2026, 11, 17, 4, 24, 48)
it('migrates v1 without clearing linked, returned or unrelated data', () => {
  const d = seed()
  d.tokens[9].returned = true
  d.settings.time = '17:59'
  const legacy = JSON.parse(JSON.stringify(d))
  delete legacy.schema
  delete legacy.attendance
  delete legacy.history
  const port = memory()
  port.setItem('sstt.demo.v1', JSON.stringify(legacy))
  const next = createStore(port).get().data
  expect(next).toMatchObject(legacy)
  expect(next.schema).toBe(2)
  expect(next.tokens.slice(0, 3).map(tokenStatus)).toEqual(['Reserved', 'Reserved', 'Consumed'])
  expect(next.tokens[0].events).toEqual([])
  expect(migrate(structuredClone(next))).toEqual(next)
})
it('manual use survives reload, rejects stale writes and skips the next eligible reference', async () => {
  const port = memory(),
    a = createStore(port, undefined, fixed)
  await a.auth.enter('ADMIN')
  const tokens = () => a.get().data.tokens
  const first = tokens().find((t) => available(t) && t.product === 'USDT')!
  const before = tokens().filter(available).length
  await a.tokens.save(first, true, true)
  expect(tokens().filter(available)).toHaveLength(before - 1)
  for (const t of [first, tokens()[0], tokens()[2]])
    await expect(a.tokens.save(t, true, true)).rejects.toThrow()
  await expect(a.tokens.save(first, true)).rejects.toThrow()
  const saved = createStore(port)
    .get()
    .data.tokens.filter((t) => t.id === first.id)
  expect(saved).toHaveLength(1)
  expect(tokenStatus(saved[0])).toBe('Used by Admin')
  expect(ist(saved[0].events![0].at)).toBe('17-12-2026 09:54:48 AM IST')
  a.auth.logout()
  await a.auth.enter('CL-101')
  const id = await a.orders.submit({
    id: 'DEMO-ORDER-001',
    kind: 'Buy',
    product: 'USDT',
    quantity: 500,
    revision: 1,
    city: '',
    to: '',
    preference: '',
    weight: false,
  })
  expect(tokens().find((t) => t.order === id)?.id).not.toBe(first.id)
  await a.orders.advance(id, 'Receipt', 'Sample')
  a.auth.logout()
  await a.auth.enter('ADMIN')
  await a.orders.advance(id, 'Match', 'Confirm')
  await a.orders.cancel(id, 'Test')
  expect(tokens().find((t) => t.order === id)?.used).toBe(true)
  expect(tokens().filter(available)).toHaveLength(before - 2)
})
it('counts full sessions once, closes only the right one and distinguishes revocation', async () => {
  const p = memory(),
    tab = memory()
  const a = createStore(p, tab, fixed)
  await expect(a.auth.enter('unknown')).rejects.toThrow()
  await a.auth.enter('CL-101')
  const first = a.get().data.attendance[0].id
  await expect(a.auth.enter('CL-101')).rejects.toThrow()
  const b = createStore(p, undefined, fixed)
  await b.auth.enter('CL-101')
  const restored = createStore(p, tab, fixed, true)
  expect(restored.get().session?.sessionId).toBe(first)
  expect(restored.get().data.attendance).toHaveLength(2)
  restored.auth.logout()
  restored.auth.logout()
  b.sync()
  const records = b.get().data.attendance
  expect(records[0].end).toBeUndefined()
  expect(records[1].id).toBe(first)
  expect(records[1].end?.reason).toBe('Signed out')
  const admin = createStore(p, undefined, fixed)
  await admin.auth.enter('ADMIN')
  await admin.customers.lock('CL-101', 'Review')
  b.sync()
  expect(b.get().session).toBeUndefined()
  expect(b.get().data.attendance[1].end?.reason).toBe('Admin lock')
})
it('aligns FAQs, support and requests across holiday override changes', async () => {
  const port = memory(),
    a = createStore(port),
    c = createStore(port)
  await a.auth.enter('ADMIN')
  await c.auth.enter('CL-101')
  for (const override of [false, true, false]) {
    a.sync()
    await a.settings.save({
      ...a.get().data.settings,
      day: '2026-12-20',
      holidays: '2026-12-20',
      time: '19:00',
      override,
      reason: 'Test',
    })
    c.sync()
    const request = c.orders.submit({
      id: 'EX-' + c.get().data.messages.length,
      kind: 'Buy',
      product: 'USDT',
      quantity: 500,
      revision: 1,
      city: '',
      to: '',
      preference: '',
      weight: false,
    })
    if (override) await expect(request).resolves.toBeTruthy()
    else await expect(request).rejects.toThrow(/Closed/)
    await c.support.send('CL-101', 'Question', 'Website')
    expect(c.get().data.messages.at(-1)?.text).toContain(override ? 'demo support inbox' : 'Please contact')
  }
  a.sync()
  await a.settings.reset()
  expect(a.get().data.settings.override).toBe(false)
})

it('snapshots the company selling side once per atomic batch, including equal-time reversion', async () => {
  const port = memory(),
    tab = memory(),
    a = createStore(port, tab, fixed)
  await a.auth.enter('ADMIN')
  const data = () => a.get().data
  const edit = (index: number, base: number) => {
    const p = structuredClone(data().products[index])
    p.Buy.base = base
    return p
  }
  const original = structuredClone(data().orders)
  await a.catalog.saveMany([edit(0, 10020), edit(1, 2750)])
  const before = structuredClone(data().history[0])
  expect(before.changed).toEqual(['USDT', 'AED'])
  expect(before.rates.USDT.base).toBe(10020)
  expect(before.rates.GBP.base).toBe(12600)
  expect(ist(before.at)).toBe('17-12-2026 09:54:48 AM IST')
  const changed = edit(0, 10000)
  await a.catalog.save(changed)
  await expect(a.catalog.save(changed)).rejects.toThrow(/stale/)
  expect(data().history[0].rates.AED.base).toBe(2750)
  expect(data().history[0].rates.USDT.base).toBe(10000)
  const current = structuredClone(data().products[0])
  await a.catalog.save(edit(0, 10000))
  expect(data().products[0]).toEqual(current)
  const opposite = edit(0, 10000)
  opposite.Sell.base++
  opposite.Buy.slabs[0].value = 20
  await a.catalog.save(opposite)
  expect(data().products[0].revision).toBe(current.revision + 1)
  const precision = edit(0, 100000)
  precision.precision = 3
  await a.catalog.save(precision)
  expect(data().history).toHaveLength(2)
  await expect(a.catalog.saveMany([edit(1, 2800), edit(0, 0)])).rejects.toThrow()
  expect(data().products[1].Buy.base).toBe(2750)
  await a.catalog.save(edit(0, 100200))
  expect(data().history).toHaveLength(3)
  expect(data().history[2]).toEqual(before)
  expect(data().orders).toEqual(original)
  const fresh = createStore(port, tab, fixed)
  expect(fresh.get().data.history).toEqual(data().history)
  expect(new Set(data().history.map((h) => h.id)).size).toBe(3)
})
it('keeps names and missing historical values across publication and suspension', async () => {
  const a = createStore()
  await a.auth.enter('ADMIN')
  const d = () => a.get().data
  const change = async () => {
    const p = structuredClone(d().products[1])
    p.Buy.base++
    await a.catalog.save(p)
  }
  await change()
  const draft = { ...d().products[2], id: 'NEW', name: 'New unit', revision: 0, state: 'Draft' as const }
  await a.catalog.save(draft)
  await a.catalog.save({ ...d().products.at(-1)!, state: 'Live' })
  expect(d().history).toHaveLength(1)
  await change()
  await a.catalog.save({ ...d().products.at(-1)!, name: 'Renamed', state: 'Suspended' })
  expect(d().history).toHaveLength(2)
  expect(d().history[0].rates.NEW.name).toBe('New unit')
  expect(d().history[1].rates.NEW).toBeUndefined()
  await change()
  expect(d().history[0].rates.NEW.name).toBe('Renamed')
})
it('requires re-entry for an old client with no PIN, restores only enrolled clients and expires explicitly', async () => {
  const port = memory(),
    tab = memory()
  const a = createStore(port, tab, fixed)
  await a.auth.enter('CL-101')
  expect(a.auth.hasPin()).toBe(false)
  expect(createStore(port, tab, fixed).get().session).toBeUndefined()
  const pin = '0' + practiceCode().slice(1)
  await a.auth.pin(pin, '')
  a.auth.background()
  expect(a.get().session?.locked).toBe(true)
  await a.auth.unlock(pin)
  const b = createStore(port, tab, fixed)
  expect(b.get().session?.locked).toBe(true)
  expect(b.get().data.attendance).toHaveLength(1)
  await expect(b.auth.toggleBalance()).rejects.toThrow()
  await b.auth.unlock(b.auth.challenge()!)
  const c = createStore(port, memory(), fixed)
  expect(c.get().session?.locked).toBe(true)
  expect(c.get().data.attendance).toHaveLength(1)
  const expired = createStore(port, tab, () => fixed() + 86400001)
  expect(expired.get().session).toBeUndefined()
  expect(expired.get().data.attendance[0].end?.reason).toBe('Expired')
  expect(expired.get().data.resume).toBeUndefined()
})
it('preserves five attempts across refreshes and never stores typed credentials', async () => {
  const local = memory(),
    tab = memory(),
    a = createStore(local, tab, fixed)
  await a.auth.enter('ADMIN')
  const c = { ...a.get().data.clients[0], id: 'CL-TEST', name: 'Test client' }
  const secret = uuidV4(),
    pin = '0' + practiceCode().slice(1)
  for (const bad of ['', '123', '12345', '12a4', '    '])
    await expect(a.customers.save(c, secret, bad)).rejects.toThrow(/digits/)
  await a.customers.save(c, secret, pin)
  a.auth.logout()
  await expect(a.auth.enter(c.id)).rejects.toThrow()
  await a.auth.enter(c.id, secret)
  const next = uuidV4()
  await expect(a.auth.password(next, '', 'bad')).rejects.toThrow()
  await a.auth.password(next, '')
  await a.auth.enter(c.id, next)
  expect(a.get().session?.locked).toBe(true)
  await a.auth.unlock(pin)
  a.auth.lock()
  for (const disk of [local, tab]) {
    const saved = JSON.stringify([...disk.values.values()].map((v) => JSON.parse(v)))
    expect([secret, next, JSON.stringify(pin)].some((value) => saved.includes(value))).toBe(false)
  }
  for (let i = 0; i < 5; i++) {
    const api = createStore(local, tab, fixed)
    const wrong = String((Number(api.auth.challenge()) + 1) % 10000).padStart(4, '0')
    await expect(api.auth.unlock(wrong)).rejects.toThrow(i === 4 ? /reset/ : /remaining/)
  }
  const ended = createStore(local, memory(), fixed).get()
  expect(ended.session).toBeUndefined()
  expect(ended.data.attendance[0].end?.reason).toBe('Retry limit')
  expect(ended.data.attendance).toHaveLength(3)
})

it('leaves a future or corrupt snapshot untouched', async () => {
  for (const raw of ['broken', JSON.stringify({ ...seed(), schema: 3 })]) {
    const p = memory()
    p.setItem('sstt.demo.v1', raw)
    const a = createStore(p)
    await expect(a.auth.enter('ADMIN')).rejects.toThrow(/untouched/)
    expect(p.getItem('sstt.demo.v1')).toBe(raw)
  }
})

it('rejects role-mismatched markers and removes resume state when an admin locks an enrolled client', async () => {
  const p = memory(),
    tab = memory(),
    admin = createStore(p, memory(), fixed),
    c = createStore(p, tab, fixed)
  await admin.auth.enter('ADMIN')
  await c.auth.enter('CL-101')
  await c.auth.pin('0' + practiceCode().slice(1), '')
  const stale = memory()
  stale.setItem('sstt.demo.v1', JSON.stringify({ ...c.get().session, role: 'admin', id: 'ADMIN' }))
  expect(createStore(p, stale, fixed).get().session).toBeUndefined()
  admin.sync()
  await admin.customers.lock('CL-101', 'Demo review')
  c.sync()
  expect(c.get().session).toBeUndefined()
  expect(c.auth.signInHint()).toMatch(/locked/)
  expect(c.get().data.resume).toBeUndefined()
  await admin.customers.lock('CL-101', 'Review completed')
  expect(createStore(p, tab, fixed).get().session).toBeUndefined()
})

it('ends a closed tab at its known expiry without recording a logout or ending newer sessions', async () => {
  let time = fixed()
  const clock = () => time
  const port = memory()
  const client = createStore(port, undefined, clock)
  await client.auth.enter('CL-101')
  const deadline = client.get().session!.expires
  time += 60_000
  const admin = createStore(port, undefined, clock)
  await admin.auth.enter('ADMIN')
  time = deadline - 1
  admin.auth.expire()
  expect(admin.get().data.attendance[1].end).toBeUndefined()
  time += 10_000
  admin.auth.expire()
  const rows = admin.get().data.attendance
  expect(rows[0].end).toBeUndefined()
  expect(rows[1].end?.reason).toBe('Expired')
  expect(Date.parse(rows[1].end!.at)).toBe(deadline)
  client.auth.logout()
  expect(client.get().data.attendance[1].end).toEqual(rows[1].end)
  time += 100_000
  const next = createStore(port, undefined, clock)
  await next.auth.enter('ADMIN')
  expect(next.get().data.attendance[1].end?.reason).toBe('Expired')
  expect(next.get().data.attendance[2].end).toEqual(rows[1].end)
})
