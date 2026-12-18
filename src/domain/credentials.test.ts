import { expect, it } from 'vitest'
import { credentialIssues, passwordIssue, validPin } from './credentials'
import { generateDemoCredentials } from '../services/demoAuth'
import { createStore } from '../services/store'
import { uuidV4 } from './uuid'

it('keeps the same length and exact-match policy without normalizing passwords', () => {
  for (const password of ['ABCDEFGH', 'abcdefgh', '12345678', '!@#$%^&*', ' A b!12 ', 'a'.repeat(300)]) {
    expect(passwordIssue(password)).toBe('')
    expect(credentialIssues({ password, confirm: password })).toEqual({})
    expect(credentialIssues({ next: password, confirm: password + ' ' })).toHaveProperty('confirm')
  }
  expect(Object.keys(credentialIssues({ password: '', confirm: '' }))).toEqual(['password', 'confirm'])
  expect(credentialIssues({ password: '1234567', confirm: '1234567' })).toHaveProperty('password')
  expect(credentialIssues({ password: uuidV4(), confirm: '' })).toHaveProperty('confirm')
})
it('uses exactly four ASCII digits, including leading zeroes', () => {
  for (const value of ['', '0', '01', '012', '01234', '12a4', '123!', ' 012', '٠١٢٣'])
    expect(validPin(value)).toBe(false)
  expect(validPin('0123')).toBe(true)
  expect(validPin('0000')).toBe(true)
  expect(validPin(1234 as unknown as string)).toBe(false)
  expect(credentialIssues({ newPin: '0123', confirmPin: '1230' })).toHaveProperty('confirmPin')
})
it('enforces password policy on creation, reset, sign-in and change, including generated credentials', async () => {
  const api = createStore()
  await api.auth.enter('ADMIN')
  const d = () => api.get().data
  const c = { ...d().clients[0], id: 'CL-NEW', name: 'Fixture user' }
  const { password, pin } = generateDemoCredentials()
  expect(credentialIssues({ password, confirm: password, pin })).toEqual({})
  const short = password.slice(0, 7)
  await expect(api.customers.save(c, short, pin)).rejects.toThrow(/8 characters/)
  await api.customers.save(c, password, pin)
  await expect(api.customers.save(c, password, pin)).rejects.toThrow()
  await expect(api.customers.save({ ...c, id: 'CL-COPY' }, password, pin)).rejects.toThrow(/username/)
  await expect(api.customers.reset(c.id, short)).rejects.toThrow(/8 characters/)
  expect(d().clients.filter((x) => x.name === c.name)).toHaveLength(1)
  api.auth.logout()
  await expect(api.auth.enter(c.id, short)).rejects.toThrow(/8 characters/)
  await api.auth.enter(c.id, password)
  await expect(api.auth.password(short, '')).rejects.toThrow(/8 characters/)
  await expect(api.auth.password(password, '')).rejects.toThrow(/different/)
  const changed = ' ' + uuidV4() + ' ! '
  await api.auth.password(changed, '')
  await expect(api.auth.enter(c.id, changed.trim())).rejects.toThrow()
  await api.auth.enter(c.id, changed)
  await api.auth.unlock(pin)
  expect(api.get().session?.locked).toBe(false)
})
