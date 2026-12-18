import type { Person } from './model'

const minimum = 8
export const passwordHint = `Use at least ${minimum} characters. Spaces count.`
export const pinPattern = '[0-9]{4}'
const pinFormat = new RegExp('^' + pinPattern + '$')
export const validPin = (value: string) => typeof value === 'string' && pinFormat.test(value)
export function passwordIssue(value?: string) {
  if (typeof value !== 'string' || !value.length) return 'Enter a password.'
  return value.length < minimum ? passwordHint : ''
}

type Values = Record<string, string>
export function credentialIssues(fields: Values, pinOnly = false) {
  const errors: Values = {}
  function validate(name: string, pin: boolean, confirm?: string) {
    const value = fields[name]
    const error = pin ? (validPin(value) ? '' : 'Enter exactly four digits (0–9).') : passwordIssue(value)
    if (error) errors[name] = error
    if (!confirm) return
    const label = pin ? 'PIN' : 'password'
    if (!fields[confirm]) errors[confirm] = 'Confirm your ' + label + '.'
    else if (fields[confirm] !== value)
      errors[confirm] = pin
        ? 'PIN confirmation does not match.'
        : 'Passwords do not match. Check spaces and capitalization.'
  }
  if ('current' in fields) validate('current', pinOnly)
  if ('password' in fields) validate('password', false, 'confirm')
  if ('next' in fields) validate('next', pinOnly, 'confirm')
  if ('pin' in fields) validate('pin', true)
  if ('newPin' in fields) validate('newPin', true, 'confirmPin')
  return errors
}

export function nameIssue(name: string, clients: Person[], id?: string) {
  if (!/^[a-z][\w .-]{2,39}$/i.test(name) || name !== name.trim())
    return 'Use 3–40 characters. Start with a letter and avoid spaces at either end.'
  const key = name.toLowerCase()
  return key === 'admin' ||
    clients.some((x) => x.id.toLowerCase() === key || (x.id !== id && x.name.toLowerCase() === key))
    ? 'That username is already in use. Choose another.'
    : ''
}
export const mobileIssue = (value: string) =>
  /^DEMO-\d{2,6}$/.test(value) ? '' : 'Use a fictional mobile such as DEMO-123.'
export const emailIssue = (value: string) =>
  /^[\w.-]+@example\.(invalid|com|org)$/i.test(value)
    ? ''
    : 'Use a fictional address such as demo@example.invalid.'
