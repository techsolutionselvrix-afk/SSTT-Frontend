import { type Product, type Data, sides, cloneDemo, stamp, validate, uid, check } from './model'
import { instant, policy } from './addons'

export type SellingRate = Readonly<{ base: number; precision: number; name: string; unit: string }>
export type RateSnapshot = Readonly<{
  version: 1
  id: string
  at: string
  actor: string
  changed: readonly string[]
  rates: Readonly<Record<string, SellingRate>>
}>
export function sellingRate(p: Product): SellingRate {
  return { base: p[policy.sellingSide].base, precision: p.precision, name: p.name, unit: p.unit }
}
function normalized(p: Product) {
  const { base, precision } = sellingRate(p)
  return BigInt(base) * 10n ** BigInt(4 - precision)
}
// Keep open quotes valid when a save changes only the spelling of a number.
function sameProduct(a: Product, b: Product) {
  return (
    a.name === b.name &&
    a.unit === b.unit &&
    a.flow === b.flow &&
    a.state === b.state &&
    a.stock === b.stock &&
    a.note === b.note &&
    a.precision === b.precision &&
    sides.every((side) => {
      const x = a[side],
        y = b[side]
      return (
        x.base === y.base &&
        x.robot === y.robot &&
        x.direct === y.direct &&
        x.slabs.length === y.slabs.length &&
        x.slabs.every((slab, i) => {
          const other = y.slabs[i]
          return (
            slab.min === other.min &&
            slab.max === other.max &&
            slab.enabled === other.enabled &&
            slab.value === other.value
          )
        })
      )
    })
  )
}
export function applyProducts(d: Data, edits: Product[], now: number) {
  check(edits.length && new Set(edits.map((p) => p.id)).size === edits.length, 'Choose unique products.')
  const changed: string[] = []
  const products = d.products.slice()
  for (const p of edits) {
    validate(p)
    const index = products.findIndex((x) => x.id === p.id)
    const old = products[index]
    check(!old?.deleted && !p.deleted, 'Product unavailable. Check the Trash Bin.')
    check((old?.revision ?? 0) === p.revision, 'Duplicate identifier or stale product. Reopen the editor.')
    check(
      old
        ? old.state === p.state || p.state === 'Live' || (old.state === 'Live' && p.state === 'Suspended')
        : p.state === 'Draft',
      old ? 'Invalid publication change.' : 'Save a draft first.',
    )
    if (old && sameProduct(old, p)) continue
    if (old && old.state !== 'Draft' && normalized(old) !== normalized(p)) changed.push(p.id)
    const next = {
      ...cloneDemo(p),
      reviewRequired: old?.reviewRequired,
      restored: old?.restored,
      revision: p.revision + 1,
      at: stamp(d.settings),
    }
    if (old) products[index] = next
    else products.push(next)
  }
  if (changed.length) {
    const rates = Object.fromEntries(
      products.filter((p) => !p.deleted && p.state !== 'Draft').map((p) => [p.id, sellingRate(p)]),
    )
    d.history.unshift({
      version: 1,
      id: uid('RATE'),
      at: instant(now),
      actor: d.settings.admin,
      changed,
      rates,
    })
  }
  d.products = products
}
