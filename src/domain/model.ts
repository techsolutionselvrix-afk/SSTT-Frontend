import { uuidV4 } from './uuid'
export const sides = ['Buy', 'Sell'] as const
export type Side = (typeof sides)[number]
// Immutable business perspective. A client buy is always a company sale.
export const company = { Buy: 'Sale', Sell: 'Purchase', Domestic: 'Domestic', Refill: 'Refill' } as const
export const flows = {
  Standard: ['Receipt', 'Match', 'Scanner', 'Delivery', 'Complete'],
  Review: ['Quote', 'Agreement', 'Receipt', 'Acknowledge', 'Delivery', 'Complete'],
  'Quote only': [],
  Wallet: ['Receipt', 'Acknowledge', 'Complete'],
} as const
export type Flow = keyof typeof flows
export type Step = (typeof flows)[Flow][number]
export type Stage = Step | 'Cancelled'
export const steps: Record<Stage, string> = {
  Receipt: 'Client · Add sample receipt',
  Quote: 'Admin · Provide quote',
  Agreement: 'Client · Review quote',
  Scanner: 'Client · Review sample QR result',
  Match: 'Admin · Acknowledge receipt',
  Acknowledge: 'Admin · Acknowledge receipt',
  Delivery: 'Admin · Add sample delivery record',
  Complete: 'Review complete',
  Cancelled: 'Request cancelled',
}
export function reviewer(stage: Stage) {
  if (stage === 'Complete' || stage === 'Cancelled') return undefined
  return ['Agreement', 'Receipt', 'Scanner'].includes(stage) ? 'client' : 'admin'
}
export type Slab = { min: number; max: number | null; value: number; enabled: boolean }
export type Price = { base: number; robot: boolean; direct: boolean; slabs: Slab[] }
// Entity tags catch accidental cross-domain ID assignments while allowing fixture literals.
type Id<Kind extends string> = string & { readonly __entity?: Kind }
export const stockOptions = ['In stock', 'Out of stock'] as const
export type Stock = (typeof stockOptions)[number]
export type TrashKind = 'Product' | 'Saved Token' | 'Used Token'
type ChangeStamp = { at: string; by: string }
type Recoverable<K extends TrashKind> = {
  deleted?: ChangeStamp & { kind: K; status: string }
  restored?: ChangeStamp
}
export type Product = Recoverable<'Product'> & {
  stock: Stock
  reviewRequired?: boolean
  id: Id<'product'>
  name: string
  unit: string
  flow: Exclude<Flow, 'Wallet'>
  state: 'Live' | 'Draft' | 'Suspended'
  note: string
  at: string
  revision: number
  precision: number
} & Record<Side, Price>
export type Person = {
  id: Id<'client'>
  name: string
  email: string
  mobile: string
  group: Id<'group'>
  account: Id<'party'>
  referrer: Id<'group'>
  rate: string
  basis: string
  locked: boolean
  first: boolean
  stars: string[]
  hideBalance?: boolean
  quickUnlock?: boolean
  pinRevision?: number
  passwordSet?: boolean
  epoch: number
}
export type Group = { id: Id<'group'>; name: string; holder: string; email: string; mobile: string }
export type Event = { at: string; text: string }
export type Order = {
  id: Id<'order'>
  client: Id<'client'>
  kind: keyof typeof company
  product: Id<'product'>
  unit: string
  quantity: number
  rate: number
  precision?: number
  total: number
  context: string
  flow: Flow
  stage: Stage
  history: (Event & { stage?: Stage })[]
  token?: string
  charge?: number
  note?: string
}
export const pools = ['Open Token', 'Wallet Balance Token', 'Direct Purchase Token']
export type Token = Recoverable<'Saved Token' | 'Used Token'> & {
  id: Id<'token'>
  product: Id<'product'>
  denomination: string
  serial: string
  name: string
  mobile: string
  city: string
  amount: number
  remarks: string
  pool: string
  order?: string
  used?: boolean
  events?: TokenEvent[]
  version?: number
  returned?: boolean
}
export type TokenEvent = {
  at: string
  action: 'Reserved' | 'Consumed' | 'Used by Admin' | 'Returned' | 'Edited' | 'Created'
  actor?: string
  order?: string
}
export type Entry = {
  id: Id<'entry'>
  at: string
  credit: string
  debit: string
  amount: number
  ref: string
  note: string
  reverses?: string
  void?: boolean
}
export type Notice = {
  id: Id<'notice'>
  title: string
  message: string
  section: string
  channel: string
  dismissible: boolean
  published: boolean
  hidden: string[]
}
export type Message = Event & {
  client: Id<'client'>
  source: string
  by: 'Client' | 'Admin' | 'FAQ' | 'System'
  start?: number
}
export type Settings = {
  day: string
  time: string
  opens: string
  closes: string
  holidays: string
  override: boolean
  reason: string
  enabled: boolean
  admin: string
  contact: string
  advance: number
}
export type EndReason =
  | 'Signed out'
  | 'Password changed'
  | 'Admin lock'
  | 'Password reset'
  | 'PIN changed'
  | 'Expired'
  | 'Retry limit'
export type AttendanceRow = {
  id: string
  user: string
  name: string
  role: Session['role']
  failures?: number
  expires?: number
  login: { id: string; at: string }
  end?: { id: string; at: string; reason: EndReason }
}
export type Session = {
  role: 'admin' | 'client'
  id: string
  epoch: number
  locked?: boolean
  sessionId: string
  version: 2
  expires: number
}
export type Data = {
  schema: 2
  attendance: AttendanceRow[]
  resume?: Session
  history: import('./rates').RateSnapshot[]
  products: Product[]
  clients: Person[]
  groups: Group[]
  orders: Order[]
  tokens: Token[]
  entries: Entry[]
  parties: { id: string; name: string }[]
  notices: Notice[]
  messages: Message[]
  settings: Settings
  audit: Event[]
  commissions: {
    order: string
    group: string
    account: string
    amount: number
    status: string
    rate: string
  }[]
  revision: string
}
export const cities = [
  'Mumbai',
  'Delhi',
  'Jaipur',
  'Ahmedabad',
  'Surat',
  'Indore',
  'Bhopal',
  'Udaipur',
  'Chittorgarh',
  'Jodhpur',
]
export const afterHours = 'Please contact us during our working hours, which are 11:30 AM to 7:00 PM IST.'
export const proofLabel = 'Demonstration file — not proof of payment'
export const faq = {
  'How do slabs work?':
    'Your quantity selects one enabled range. Review its INR rate and total before submitting.',
  'What is a token?': 'A token is a fictional reference reserved for a request. It has no monetary value.',
  'When are requests open?':
    'Standard hours are Monday to Saturday, 11:30 AM to 7:00 PM IST, excluding listed holidays.',
  'What are the platform rules?':
    'Access is by referral. Use fictional information only. Quotes and reviews are simulated.',
}
export const locale = 'en-IN'
export const number = (value: number, digits = 0) =>
  value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
// Keep every paise visible at the upper end of the safe integer range.
export function inrAmount(paise: number) {
  const n = BigInt(paise),
    absolute = n < 0n ? -n : n
  return (
    (n < 0n ? '-' : '') +
    (absolute / 100n).toLocaleString(locale) +
    '.' +
    String(absolute % 100n).padStart(2, '0')
  )
}
export const money = (paise: number) => '₹' + inrAmount(paise)
export const price = (rate: number, p = 2) => '₹' + number(rate / 10 ** p, p)
export const stamp = (s: Settings) => s.day + 'T' + s.time
export const dateLabel = (iso: string) =>
  new Date(iso + '+05:30').toLocaleString(locale, {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' IST'
// Data and Product are plain records persisted in the same JSON format.
export function cloneDemo<T extends Data | Product>(value: T): T {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value))
}
export const uid = (prefix: string) => prefix + '-' + uuidV4().slice(0, 8).toUpperCase()
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg)
}
export function decimal(v: string, p = 2, signed = false) {
  check(
    new RegExp(
      '^' + (signed ? '[+-]?' : '') + '[0-9]{1,10}' + (p ? '(\\.[0-9]{1,' + p + '})?' : '') + '$',
    ).test(v),
    'Enter a valid number with up to ' + p + ' decimal places.',
  )
  const n = Math.round(Number(v) * 10 ** p)
  check(Number.isSafeInteger(n) && (signed || n > 0), 'Enter a positive value within the demo range.')
  return n
}
export function validDay(day: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  )
}
export function hoursText(s: Settings) {
  return 'Monday to Saturday, ' + s.opens + ' – ' + s.closes + ' IST, excluding configured holidays.'
}
export function regular(s: Settings) {
  return (
    new Date(s.day + 'T12:00Z').getUTCDay() !== 0 &&
    !s.holidays.split(/[,\s]+/).includes(s.day) &&
    s.time >= s.opens &&
    s.time < s.closes
  )
}
export function availability(s: Settings) {
  return !s.enabled ? 'Paused' : s.override ? 'Override active' : regular(s) ? 'Open' : 'Closed'
}
export function isOpen(s: Settings) {
  const state = availability(s)
  return state === 'Open' || state === 'Override active'
}
export function block(s: Settings, c?: Person, p?: Product, side?: Side) {
  if (c?.locked) return 'Login locked'
  if (!s.enabled) return 'Platform paused'
  if ((side && !p) || p?.deleted || p?.state === 'Draft') return 'Product unavailable'
  if (p?.state === 'Suspended') return 'Rate suspended · Requests unavailable'
  if (p?.reviewRequired) return 'Product unavailable pending admin review'
  if (p && side === 'Buy' && p.stock !== 'In stock') return 'Product out of stock'
  if (p && side && (!p[side].direct || p.flow === 'Quote only')) return 'Contact support for this quote'
  if (p && side) {
    const a = p[side]
    if (
      !Number.isSafeInteger(a.base) ||
      a.base <= 0 ||
      (a.slabs.length &&
        !a.slabs.some((r) => r.enabled && Number.isSafeInteger(effective(a, r)) && effective(a, r) > 0))
    )
      return 'Rate unavailable'
  }
  if (!isOpen(s)) return 'Closed outside operating hours'
  return ''
}
// An issued order keeps its agreed terms. A pending quote still needs an eligible product.
export function reviewBlock(d: Data, o: Order) {
  if ((o.kind !== 'Buy' && o.kind !== 'Sell') || (o.stage !== 'Agreement' && o.stage !== 'Quote')) return ''
  const c = d.clients.find((x) => x.id === o.client)
  return c
    ? block(
        d.settings,
        c,
        d.products.find((p) => p.id === o.product),
        o.kind,
      )
    : 'Account unavailable'
}
export function effective(a: Price, r: Slab) {
  return a.robot ? a.base + r.value : r.value
}
export function validate(p: Product) {
  check(
    /^[A-Z][A-Z0-9-]{1,11}$/.test(p.id) && p.name.trim() && p.unit.trim(),
    'Use a unique uppercase identifier and supply a name and unit.',
  )
  check(
    stockOptions.includes(p.stock) &&
      ['Draft', 'Live', 'Suspended'].includes(p.state) &&
      ['Quote only', 'Review', 'Standard'].includes(p.flow),
    'Invalid product settings.',
  )
  check([2, 3, 4].includes(p.precision), 'Choose a rate precision.')
  for (const side of sides) {
    const a = p[side]
    check(Number.isSafeInteger(a.base) && a.base > 0, 'Base rates must be positive.')
    check(!a.direct || p.flow !== 'Quote only', 'Quote-only products cannot accept direct requests.')
    let end = 0
    for (const r of [...a.slabs].sort((a, b) => a.min - b.min)) {
      check(
        Number.isSafeInteger(r.min) &&
          r.min > end &&
          (r.max === null || (Number.isSafeInteger(r.max) && r.max >= r.min)),
        'Check slab boundaries. Ranges must be positive and cannot overlap.',
      )
      check(
        Number.isSafeInteger(r.value) && Number.isSafeInteger(effective(a, r)) && effective(a, r) > 0,
        'Slab rate must be positive.',
      )
      end = r.max ?? Infinity
    }
  }
}
export function quote(p: Product, side: Side, q: number) {
  check(Number.isSafeInteger(q) && q > 0, 'Enter a whole quantity.')
  const a = p[side],
    r = a.slabs.find((x) => x.enabled && x.min <= q && (x.max === null || x.max >= q))
  check(!a.slabs.length || r, 'Quantity must match an enabled slab.')
  const rate = r ? effective(a, r) : a.base
  check(Number.isSafeInteger(rate) && rate > 0, 'Rate unavailable')
  const x = BigInt(rate) * BigInt(q),
    scale = 10n ** BigInt(p.precision - 2)
  const total = Number((x + scale / 2n) / scale)
  check(Number.isSafeInteger(total) && total > 0, 'Total outside demo range.')
  return { total, rate }
}
export function status(o: Order) {
  return o.stage === 'Cancelled'
    ? 'Cancelled'
    : o.stage === 'Complete'
      ? 'Completed'
      : ['Receipt', 'Quote', 'Agreement'].includes(o.stage)
        ? 'Pending'
        : 'Unsettled'
}
export function balance(entries: Entry[], id: string) {
  return entries.reduce(
    (n, e) => n + (e.void ? 0 : e.credit === id ? e.amount : e.debit === id ? -e.amount : 0),
    0,
  )
}
export function supportStart(messages: Message[], client?: string) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (client !== undefined && message.client !== client) continue
    if (message.by === 'Admin' || message.start !== undefined) return message.start
  }
}
export function escalation(m: Message[], now: number) {
  const start = supportStart(m)
  return start === undefined ? 0 : now - start >= 1200000 ? 20 : now - start >= 600000 ? 10 : 0
}
export function unread(ms: Message[]) {
  let count = 0
  for (let i = ms.length - 1; i >= 0 && ms[i].by !== 'Admin'; i--) {
    if (ms[i].by === 'Client') count++
  }
  return count
}
