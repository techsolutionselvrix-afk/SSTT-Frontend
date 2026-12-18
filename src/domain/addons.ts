import { pools, type Token, type TokenEvent, type Data } from './model'

export const policy = {
  savedPool: pools[0],
  sellingSide: 'Buy',
  optionalPinChange: true,
  maxAttempts: 5,
  sessionLifetime: 24 * 60 * 60 * 1000,
} as const

export const additionalNotes: Record<string, string> = {
  AED: 'If you are buying AED from us then physical delivery of AED will be done in Dubai and in exchange we will take INR from you in India, whereas if you are selling AED to us then we will physically take AED in Dubai and give you INR in India.',
}

// Audit events use the injected instant. Editing the scenario schedule cannot move history backwards.
export function instant(now: number) {
  const indiaOffsetMinutes = 330
  return new Date(now + indiaOffsetMinutes * 60000).toISOString().slice(0, 19) + '+05:30'
}
export function ist(iso: string) {
  const [date, t] = iso.split('T'),
    [hour, minute, second] = t.split(/[+:]/)
  return (
    date.split('-').reverse().join('-') +
    ' ' +
    String(Number(hour) % 12 || 12).padStart(2, '0') +
    ':' +
    minute +
    (second ? ':' + second : '') +
    (Number(hour) < 12 ? ' AM' : ' PM') +
    ' IST'
  )
}

export function tokenStatus(t: Token) {
  if (t.used) return t.events?.some((e) => e.action === 'Used by Admin') ? 'Used by Admin' : 'Consumed'
  if (t.order) return 'Reserved'
  if (t.returned) return 'Returned'
  return t.pool === policy.savedPool ? 'Open' : 'Routed'
}
export const available = (t: Token) =>
  !t.deleted &&
  !t.returned &&
  tokenStatus(t) === 'Open' &&
  !t.events?.some((e) => e.action === 'Reserved' || e.action === 'Consumed' || e.action === 'Used by Admin')
export function recordToken(t: Token, event: TokenEvent) {
  t.version = (t.version ?? 0) + 1
  ;(t.events ??= []).push(event)
}
export function migrate(d: Data) {
  // Keep the v1 storage key and all original relationships. No invented usage dates.
  d.schema = 2
  d.attendance ??= []
  d.history ??= []
  for (const p of d.products) p.stock ??= 'In stock'
  const assigned = new Set(d.orders.map((o) => o.token))
  for (const t of d.tokens) {
    if (!t.order && !t.used && assigned.has(t.id)) t.returned = true
    t.version ??= 0
    t.events ??= []
  }
  return d
}
