import { uuidV4 } from '../domain/uuid'
import { validPin } from '../domain/credentials'
import { check } from '../domain/model'

export function generateDemoCredentials() {
  return { password: 'Demo-' + uuidV4().slice(0, 13), pin: practiceCode() }
}
export function practiceCode() {
  // Use only random bits, before the version and variant fields.
  let value
  do {
    value = Number.parseInt(uuidV4().slice(0, 4), 16)
  } while (value >= 60000)
  return String(value % 10000).padStart(4, '0')
}
// A throwaway rehearsal, never a credential repository or an identity check.
export function demoAuth() {
  const loginPractice = new Map<string, string>()
  const passwords = new Map<string, string>(),
    pins = new Map<string, string>(),
    practice = new Map<string, string>()
  return {
    passwords,
    pins,
    issue(id: string) {
      const value = 'Practice-' + uuidV4().slice(0, 8)
      loginPractice.clear()
      loginPractice.set(id, value)
      return value
    },
    loginPractice,
    challenge(id: string) {
      if (pins.has(id)) return undefined
      if (!practice.has(id)) practice.set(id, practiceCode())
      return practice.get(id)
    },
    verify(id: string, value: string) {
      return validPin(value) && value === (pins.get(id) ?? practice.get(id))
    },
    setPin(id: string, value: string) {
      check(validPin(value), 'Enter exactly four digits.')
      pins.set(id, value)
      practice.delete(id)
    },
    clearPin(id: string) {
      pins.delete(id)
      practice.delete(id)
    },
    finish(id: string) {
      practice.delete(id)
    },
    forget(id: string) {
      loginPractice.delete(id)
      passwords.delete(id)
      pins.delete(id)
      practice.delete(id)
    },
    clear() {
      loginPractice.clear()
      passwords.clear()
      pins.clear()
      practice.clear()
    },
  }
}
