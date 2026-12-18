import { check, cities, pools, validate, type Data, type Product, type Token, type TrashKind } from './model'
import { instant, policy, tokenStatus } from './addons'
import { mobileIssue } from './credentials'

export type ItemRef = { kind: TrashKind; id: string; version: number }
export type TrashRow = ItemRef & {
  name: string
  status: string
  at: string
  by: string
  product: string
  order?: string
}
export const filters: Record<string, TrashKind | undefined> = {
  'All Items': undefined,
  Products: 'Product',
  'Saved Tokens': 'Saved Token',
  'Used Tokens': 'Used Token',
}

export function trashRows(d: Data, filter: string, search: string) {
  const rows: TrashRow[] = []
  for (const p of d.products)
    if (p.deleted) rows.push({ ...p.deleted, id: p.id, version: p.revision, name: p.name, product: p.id })
  for (const t of d.tokens)
    if (t.deleted)
      rows.push({
        ...t.deleted,
        id: t.id,
        version: t.version ?? 0,
        name: t.id,
        product: t.product,
        order: t.order,
      })
  const kind = filters[filter],
    query = search.trim().toLowerCase()
  return rows
    .filter(
      (r) =>
        (!kind || r.kind === kind) &&
        [r.id, r.name, r.product, r.kind, r.status, r.order, r.by].join(' ').toLowerCase().includes(query),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
}

export function validateToken(d: Data, t: Token) {
  check(
    /^DEMO-[A-Z0-9-]+$/.test(t.serial) && !d.tokens.some((x) => x.id !== t.id && x.serial === t.serial),
    'Use a unique DEMO- serial.',
  )
  check(
    Number.isSafeInteger(t.amount) &&
      t.amount > 0 &&
      t.name.trim() &&
      !mobileIssue(t.mobile) &&
      t.denomination.trim() &&
      cities.includes(t.city) &&
      pools.includes(t.pool) &&
      d.products.some((p) => !p.deleted && p.id === t.product && p.flow !== 'Quote only'),
    'Check product, pool and amount. Restore the eligible product first if needed.',
  )
}
export function pendingAssignments(d: Data) {
  const pending = d.orders.filter((o) => !['Complete', 'Cancelled'].includes(o.stage))
  const orders = new Set(pending.map((o) => o.id))
  const tokens = new Set(pending.map((o) => o.token))
  return (t: Token) => Boolean(t.order && (!t.used || orders.has(t.order))) || tokens.has(t.id)
}
function getProduct(d: Data, id: string, version: number) {
  const matches = d.products.filter((p) => p.id === id)
  check(
    matches.length === 1 && matches[0].revision === version,
    'Product changed or ID conflict. Review the latest records.',
  )
  return matches[0]
}
function getToken(d: Data, ref: ItemRef) {
  const matches = d.tokens.filter((t) => t.id === ref.id)
  const t = matches[0]
  check(
    matches.length === 1 && (t.version ?? 0) === ref.version,
    'Token changed or ID conflict. Review the latest records.',
  )
  check(!pendingAssignments(d)(t), 'This token is protected by a pending request.')
  check(
    t.used
      ? ref.kind === 'Used Token'
      : ref.kind === 'Saved Token' && t.pool === policy.savedPool && !t.order,
    'Token category changed.',
  )
  return t
}
function productStatus(p: Product) {
  return [p.state, p.stock, ...(p.reviewRequired ? ['Review required'] : [])].join(' · ')
}
export function moveToTrash(d: Data, ref: ItemRef, now: number) {
  const event = { at: instant(now), by: d.settings.admin }
  if (ref.kind === 'Product') {
    const p = getProduct(d, ref.id, ref.version)
    check(!p.deleted, 'Product already in Trash Bin.')
    p.deleted = { ...event, kind: ref.kind, status: productStatus(p) }
    p.revision++
  } else {
    const t = getToken(d, ref)
    check(!t.deleted, 'Token already in Trash Bin.')
    t.deleted = { ...event, kind: ref.kind, status: tokenStatus(t) }
    t.version = ref.version + 1
  }
}
function checkProduct(d: Data, p: Product) {
  validate(p)
  const key = (name: string) => name.trim().toLowerCase()
  check(
    !d.products.some((other) => other !== p && !other.deleted && key(other.name) === key(p.name)),
    'Another product uses this name. Resolve the conflict in Products first.',
  )
}
export function restoreItem(d: Data, ref: ItemRef, now: number) {
  const event = { at: instant(now), by: d.settings.admin }
  if (ref.kind === 'Product') {
    const p = getProduct(d, ref.id, ref.version)
    check(
      p.deleted?.kind === ref.kind && p.deleted.status === productStatus(p),
      'Product unavailable or configuration changed.',
    )
    checkProduct(d, p)
    delete p.deleted
    p.restored = event
    p.reviewRequired = true
    p.revision++
  } else {
    const t = getToken(d, ref)
    check(
      t.deleted?.kind === ref.kind && t.deleted.status === tokenStatus(t),
      'Token unavailable or assignment changed.',
    )
    check(
      !d.tokens.some((x) => x !== t && x.serial === t.serial),
      'Duplicate serial. Resolve this conflict first.',
    )
    if (ref.kind === 'Saved Token') {
      validateToken(d, t)
      check(
        !t.events?.some((e) => e.action === 'Consumed' || e.action === 'Used by Admin') &&
          !d.orders.some((o) => o.token === t.id && o.stage !== 'Cancelled'),
        'Token already assigned.',
      )
    } else if (t.order) {
      check(
        d.orders.some((o) => o.id === t.order && o.token === t.id && o.product === t.product),
        'Order reference conflict.',
      )
    }
    delete t.deleted
    t.restored = event
    t.version = ref.version + 1
  }
}
export function approveProduct(d: Data, id: string, revision: number) {
  const p = getProduct(d, id, revision)
  check(!p.deleted && p.reviewRequired, 'Product unavailable or already reviewed.')
  checkProduct(d, p)
  p.reviewRequired = false
  p.revision++
}
