import {
  check,
  uid,
  cloneDemo,
  stamp,
  block,
  validate,
  quote,
  flows,
  steps,
  reviewer,
  reviewBlock,
  balance,
  cities,
  isOpen,
  validDay,
  hoursText,
  money,
  pools,
  afterHours,
  faq,
  type Data,
  type Session,
  type Side,
  type Product,
  type Person,
  type Group,
  type Order,
  type Token,
  type Stage,
  type Notice,
  type Settings,
} from '../domain/model'
import { available, instant, recordToken, migrate, tokenStatus } from '../domain/addons'
import { demoAuth } from './demoAuth'
import { passwordIssue, validPin, nameIssue, mobileIssue, emailIssue } from '../domain/credentials'
import { policy } from '../domain/addons'
import { startSession, endSessions, expireSessions, matchesSession } from '../domain/sessions'
import { canGenerateUuid, randomUnavailable } from '../domain/uuid'
import { moveToTrash, restoreItem, approveProduct, validateToken, type ItemRef } from '../domain/trash'
import { applyProducts } from '../domain/rates'
import { seed } from '../domain/seed'
const key = 'sstt.demo.v1'
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
export type RequestInput = {
  id: string
  kind: Order['kind']
  product: string
  quantity: number
  revision: number
  city: string
  to: string
  preference: string
  weight: boolean
}
function read(port?: StoragePort): Data {
  try {
    const d = JSON.parse(port?.getItem(key) || 'null')
    if (d === null) return migrate(seed())
    if (
      d &&
      typeof d.revision === 'string' &&
      (d.schema === undefined || d.schema === 1 || d.schema === 2) &&
      [
        'orders',
        'groups',
        'clients',
        'tokens',
        'entries',
        'notices',
        'messages',
        'audit',
        'commissions',
        'parties',
        'products',
      ].every((k) => Array.isArray(d[k])) &&
      (d.history === undefined || Array.isArray(d.history)) &&
      (d.attendance === undefined || Array.isArray(d.attendance)) &&
      d.clients.length &&
      d.settings.time
    ) {
      migrate(d)
      d.products.forEach(validate)
      return d
    }
  } catch {
    /* A malformed or future snapshot must not be overwritten on sign-in. */
  }
  return { ...migrate(seed()), revision: 'unreadable' }
}
export function createStore(port?: StoragePort, tab?: StoragePort, now = Date.now, inTabNavigation = false) {
  let data = read(port),
    session: Session | undefined,
    signInHint = ''
  const adapter = demoAuth(),
    { passwords, pins } = adapter
  try {
    const raw = tab?.getItem(key)
    const previous: Session | undefined = raw ? JSON.parse(raw) : data.resume
    if (previous && !canGenerateUuid()) signInHint = randomUnavailable
    else if (previous && matchesSession(data, previous)) {
      if (previous.role === 'admin' && raw) session = previous
      else if (previous.role === 'client') {
        const person = data.clients.find((c) => c.id === previous.id)
        if (person?.quickUnlock && !person.first) session = { ...previous, locked: true }
        // Legacy sample profiles can follow links within a tab, but have no reopen marker.
        else if (
          raw &&
          inTabNavigation &&
          !previous.locked &&
          person &&
          !person.first &&
          !person.passwordSet &&
          !person.quickUnlock
        )
          session = previous
        else signInHint = 'Sign in again. Set up a PIN in Security to use quick unlock on your next visit.'
      }
    } else if (previous) signInHint = 'This demo session is no longer valid. Sign in again.'
  } catch {
    signInHint = 'This demo session is unavailable. Sign in again.'
  }
  const listeners = new Set<() => void>()
  let snapshot = { data, session }
  function refresh(latest: Data) {
    const people = new Map(latest.clients.map((c) => [c.id, c]))
    for (const c of data.clients) {
      const updated = people.get(c.id)
      if (updated?.pinRevision !== c.pinRevision) adapter.clearPin(c.id)
      if (
        !updated ||
        updated.epoch !== c.epoch ||
        updated.first !== c.first ||
        latest.audit[0]?.text.endsWith(' · Reset demo')
      ) {
        adapter.forget(c.id)
      }
    }
    data = latest
    emit()
  }
  function emit() {
    if (session && !matchesSession(data, session)) {
      const reason = data.attendance.find((r) => r.id === session?.sessionId)?.end?.reason
      if (reason === 'Admin lock')
        signInHint = 'This demo profile is locked. Ask the demo administrator to unlock it.'
      else if (reason && reason !== 'Signed out') signInHint = reason + '. Sign in again.'
      session = undefined
    }
    try {
      tab?.setItem(key, JSON.stringify(session || null))
    } catch {
      /* memory only */
    }
    snapshot = { data, session }
    listeners.forEach((f) => f())
  }
  function client(d = data, id = session?.id) {
    const c = d.clients.find((x) => x.id === id)
    check(c, 'Unknown client.')
    return c
  }
  function publish(d: Data) {
    check(d.revision !== 'unreadable', 'Saved demo data is unreadable or newer. It has been left untouched.')
    d.revision = uid('V')
    port?.setItem(key, JSON.stringify(d))
    data = d
  }
  function latestData() {
    if (port) {
      const latest = read(port)
      if (latest.revision !== data.revision) refresh(latest)
    }
    return cloneDemo(data)
  }
  function endCurrent(reason: 'Signed out' | 'Expired' | 'Retry limit') {
    if (!session) return
    const d = latestData()
    if (!session) return
    adapter.finish(session.id)
    endSessions(d, reason, now(), session)
    publish(d)
    signInHint =
      reason === 'Expired'
        ? 'Your demo session expired. Sign in again.'
        : reason === 'Retry limit'
          ? 'PIN retry limit reached. Sign in again.'
          : ''
    session = undefined
    emit()
  }
  function expire() {
    if (!session) return
    const time = now()
    if (time >= session.expires) return endCurrent('Expired')
    if (
      session.role === 'admin' &&
      data.attendance.some((r) => !r.end && r.expires !== undefined && time >= r.expires)
    ) {
      const d = latestData()
      expireSessions(d, time)
      publish(d)
      emit()
    }
  }
  function guard(role?: Session['role'], onboard = false) {
    expire()
    check(
      session && !session.locked && (!role || session.role === role),
      'Sign in with the required demo role.',
    )
    if (session.role === 'client') {
      const c = client()
      check(!c.locked && c.epoch === session.epoch && (onboard || !c.first), 'Account unavailable.')
    }
    return session
  }
  async function change<T>(
    role: Session['role'] | undefined,
    label: string,
    fn: (d: Data, s: Session) => T,
    onboard = false,
  ) {
    const s = guard(role, onboard)
    if (port) {
      const latest = read(port)
      if (latest.revision !== data.revision) {
        refresh(latest)
        throw Error('Demo changed. Review the latest records and retry.')
      }
    }
    const d = cloneDemo(data),
      result = fn(d, s)
    d.audit.unshift({ at: stamp(d.settings), text: s.id + ' · ' + label })
    publish(d)
    emit()
    return result
  }
  const admin = <T>(label: string, fn: (d: Data) => T) => change('admin', label, fn)
  function post(d: Data, account: string, n: number, ref: string, note: string, reverses?: string) {
    check(
      account !== 'COMPANY' && [...d.clients, ...d.parties].some((c) => c.id === account),
      'Choose a valid account.',
    )
    check(
      Number.isSafeInteger(n) && n !== 0 && note.trim() && ref.trim(),
      'Supply amount, reference and reason.',
    )
    check(!d.entries.some((e) => e.ref === ref), 'Duplicate reference.')
    if (d.clients.some((c) => c.id === account))
      check(balance(d.entries, account) + n >= 0, 'Insufficient demo balance.')
    d.entries.push({
      id: uid('JE'),
      amount: Math.abs(n),
      at: stamp(d.settings),
      credit: n > 0 ? account : 'COMPANY',
      debit: n > 0 ? 'COMPANY' : account,
      ref,
      note,
      reverses,
    })
    check(
      [account, 'COMPANY'].every((id) => Number.isSafeInteger(balance(d.entries, id))),
      'Balance exceeds demo precision.',
    )
  }
  function reserve(d: Data, o: Order) {
    if (o.kind === 'Domestic' || o.kind === 'Refill') {
      o.token = 'SAMPLE-' + o.id
      return
    }
    const token = d.tokens.find((t) => t.product === o.product && available(t))
    check(token, 'No open sample token for this product. Ask the administrator to add one.')
    recordToken(token, { action: 'Reserved', order: o.id, at: instant(now()) })
    token.order = o.id
    o.token = token.id
  }
  function contact(x: { mobile: string; email?: string }) {
    const issue = mobileIssue(x.mobile) || (x.email === undefined ? '' : emailIssue(x.email))
    check(!issue, issue)
  }
  expire()
  emit()
  return {
    get: () => snapshot,
    subscribe: (f: () => void) => {
      listeners.add(f)
      return () => {
        listeners.delete(f)
      }
    },
    sync() {
      if (port) {
        const latest = read(port)
        if (latest.revision !== data.revision) refresh(latest)
      }
    },
    auth: {
      expire,
      signInHint: () => signInHint,
      practicePassword(id: string) {
        const c = client(data, id)
        check(
          !session && !c.locked && !passwords.has(id) && c.passwordSet,
          'Use the password already set in this tab.',
        )
        return adapter.issue(id)
      },
      needsPractice: (id: string) => !passwords.has(id) && !!client(data, id).passwordSet,
      challenge: () => (session?.locked ? adapter.challenge(session.id) : undefined),
      async enter(id: string, password?: string) {
        const d = latestData()
        check(!session, 'Please sign out first.')
        let next: Session
        if (id === 'ADMIN') {
          check(password === undefined, 'Use demo access.')
          next = startSession(d, 'admin', id, now())
        } else {
          const c = data.clients.find((c) =>
            [c.id, c.name].some((n) => n.toLowerCase() === id.trim().toLowerCase()),
          )
          check(c && !c.locked, 'Unknown or locked demo account.')
          if (password !== undefined) {
            const issue = passwordIssue(password)
            check(!issue, issue)
            check(
              passwords.has(c.id)
                ? passwords.get(c.id) === password
                : c.passwordSet && adapter.loginPractice.get(c.id) === password,
              c.passwordSet && !passwords.has(c.id) && !adapter.loginPractice.has(c.id)
                ? 'After a reload, choose your profile under First login & other profiles for a practice password.'
                : 'Incorrect demo password. Check capitalization and spaces.',
            )
          } else
            check(
              !c.passwordSet && !passwords.has(c.id),
              'Enter the password set in this tab or use a practice password from Demo profiles.',
            )
          next = startSession(d, 'client', c.id, now())
          if (c.quickUnlock && !c.first) {
            next.locked = true
            d.resume = { ...next }
          }
        }
        publish(d)
        adapter.loginPractice.clear()
        signInHint = ''
        session = next
        emit()
      },
      logout() {
        endCurrent(session && now() >= session.expires ? 'Expired' : 'Signed out')
      },
      toggleBalance: () =>
        change('client', 'Balance visibility', (d) => {
          const c = client(d)
          c.hideBalance = !c.hideBalance
        }),
      hasPin: () => !!session && session.role === 'client' && !!client().quickUnlock,
      hasCustomPin: () => pins.has(session?.id || ''),
      hasPassword: () => passwords.has(session?.id || ''),
      async password(value: string, current: string, newPin?: string) {
        if (newPin !== undefined) check(validPin(newPin), 'Enter exactly four digits for your new PIN.')
        const s = guard('client', true)
        const issue = passwordIssue(value)
        check(!issue, issue)
        check(value !== passwords.get(s.id), 'Choose a different demo password.')
        check(
          client().first || !passwords.has(s.id) || current === passwords.get(s.id),
          'Incorrect current password.',
        )
        await change(
          'client',
          'Password changed',
          (d) => {
            const person = client(d)
            person.first = false
            person.passwordSet = true
            if (newPin !== undefined) {
              person.quickUnlock = true
              person.pinRevision = (person.pinRevision ?? 0) + 1
            }
            person.epoch++
            endSessions(d, 'Password changed', now(), { user: s.id })
          },
          true,
        )
        passwords.set(s.id, value)
        if (newPin !== undefined) adapter.setPin(s.id, newPin)
        session = undefined
        emit()
      },
      async pin(value: string, current: string) {
        const s = guard('client')
        check(
          validPin(value) && (!pins.has(s.id) || pins.get(s.id) === current),
          'Check your current PIN and enter four digits.',
        )
        await change('client', 'PIN configured', (d) => {
          const c = client(d)
          c.quickUnlock = true
          c.pinRevision = (c.pinRevision ?? 0) + 1
          endSessions(d, 'PIN changed', now(), { user: s.id, except: s.sessionId })
          d.resume = { ...s, locked: true }
        })
        adapter.setPin(s.id, value)
        emit()
      },
      lock() {
        const s = guard('client')
        check(client().quickUnlock, 'Set a PIN first.')
        session = { ...s, locked: true }
        emit()
      },
      background() {
        if (session?.role === 'client' && !session.locked && client().quickUnlock && !client().first) {
          session = { ...session, locked: true }
          emit()
        }
      },
      async unlock(pin: string) {
        const d = latestData()
        expire()
        const s = session
        check(s?.locked && s.role === 'client' && client().quickUnlock, 'Sign in again.')
        const row = d.attendance.find((r) => r.id === s.sessionId)!
        if (!adapter.verify(s.id, pin)) {
          row.failures = (row.failures ?? 0) + 1
          if (row.failures >= policy.maxAttempts) {
            endCurrent('Retry limit')
            throw Error('Session reset. Sign in again.')
          }
          publish(d)
          emit()
          throw Error('Incorrect PIN. ' + (policy.maxAttempts - row.failures) + ' attempts remaining.')
        }
        delete row.failures
        d.resume = { ...s, locked: true }
        publish(d)
        adapter.finish(s.id)
        session = { ...s, locked: false }
        emit()
      },
    },
    trash: {
      remove: (ref: ItemRef) => admin('Moved to Trash Bin · ' + ref.id, (d) => moveToTrash(d, ref, now())),
      restore: (ref: ItemRef) => admin('Restored · ' + ref.id, (d) => restoreItem(d, ref, now())),
    },
    catalog: {
      approve: (p: Product) =>
        admin('Reviewed restored product · ' + p.id, (d) => approveProduct(d, p.id, p.revision)),
      save: (p: Product) => admin('Saved ' + p.id, (d) => applyProducts(d, [p], now())),
      saveMany: (products: Product[]) =>
        admin('Saved rates · ' + products.map((p) => p.id).join(', '), (d) =>
          applyProducts(d, products, now()),
        ),
      star: (id: string) =>
        change('client', 'Favourites', (d) => {
          check(
            d.products.some((p) => p.id === id && !p.deleted && p.state !== 'Draft'),
            'Product unavailable',
          )
          const c = client(d)
          c.stars = c.stars.includes(id) ? c.stars.filter((x) => x !== id) : [...c.stars, id]
        }),
    },
    orders: {
      submit: (r: RequestInput) =>
        change('client', 'Request ' + r.id, (d, s) => {
          check(!d.orders.some((x) => x.id === r.id), 'Already submitted.')
          const { kind, quantity } = r,
            isTrade = kind === 'Buy' || kind === 'Sell'
          const p = isTrade ? d.products.find((x) => x.id === r.product) : undefined
          check(!r.weight || kind === 'Domestic', 'Weight applies only to domestic requests.')
          const unavailable = block(d.settings, client(d), p, isTrade ? kind : undefined)
          check(!unavailable, unavailable)
          check(!isTrade || (p && p.revision === r.revision), 'Quote changed. Review again.')
          const flow = p?.flow ?? (kind === 'Refill' ? 'Wallet' : 'Review')
          check(Number.isSafeInteger(quantity) && quantity > 0, 'Supply a positive amount.')
          let context = ''
          if (flow === 'Review') {
            check(cities.includes(r.city), 'Choose a supported city.')
            if (kind === 'Domestic') {
              check(cities.includes(r.to) && r.to !== r.city, 'Choose a different destination.')
              context = r.city + ' to ' + r.to
            } else {
              check(r.preference, 'Choose a preference.')
              context = r.city + ' · ' + r.preference
            }
          }
          const q = p ? quote(p, kind as Side, quantity) : { total: r.weight ? 0 : quantity, rate: 0 }
          const stage = flows[flow][0]
          check(stage, 'Quote only.')
          const o: Order = {
            id: r.id,
            kind,
            client: s.id,
            product: p?.id ?? kind,
            unit: p?.unit ?? (r.weight ? 'kg' : 'INR'),
            quantity: p ? quantity : quantity / 100,
            ...q,
            precision: p?.precision ?? 2,
            context,
            flow,
            stage,
            history: [{ stage, at: stamp(d.settings), text: 'Request submitted · ' + steps[stage] }],
          }
          if (stage === 'Receipt') reserve(d, o)
          d.orders.unshift(o)
          return o.id
        }),
      askForReview: (id: string, message: string) =>
        change('client', 'Review question ' + id, (d, s) => {
          const o = d.orders.find((x) => x.id === id && x.client === s.id)
          check(
            o?.stage === 'Agreement' && o.flow === 'Review' && message.trim(),
            'Enter a question about the pending quote.',
          )
          o.stage = 'Quote'
          o.history.push({ stage: 'Quote', at: stamp(d.settings), text: 'Client question · ' + message })
          delete o.charge
          delete o.note
        }),
      advance: (id: string, expected: Stage, input = '', charge?: number) =>
        change(undefined, 'Review ' + id, (d, s) => {
          const o = d.orders.find((x) => x.id === id)
          check(
            o && o.stage === expected && !['Complete', 'Cancelled'].includes(expected),
            'Request already updated.',
          )
          const actor = reviewer(expected)
          check(s.role === actor && (actor === 'admin' || o.client === s.id), 'Wrong reviewer.')
          const unavailable = reviewBlock(d, o)
          check(!unavailable, unavailable)
          if (expected === 'Quote') {
            check(
              input.trim() && charge !== undefined && Number.isSafeInteger(charge) && charge >= 0,
              'Enter remarks and a valid sample charge.',
            )
            o.note = input
            o.charge = charge
          }
          if (expected === 'Agreement') {
            check(input === 'Agree', 'Accept the quote first.')
            reserve(d, o)
          }
          if (expected === 'Receipt' || expected === 'Delivery')
            check(input === 'Sample' && o.token, 'Sample evidence required.')
          if (expected === 'Scanner') check(input === 'Match', 'Select the matching fictional result.')
          if (['Match', 'Acknowledge'].includes(expected)) {
            check(input === 'Confirm', 'Confirm receipt review.')
            const t = d.tokens.find((x) => x.order === id)
            if (t) {
              check(tokenStatus(t) === 'Reserved', 'This token is already used.')
              t.used = true
              recordToken(t, {
                action: 'Consumed',
                order: id,
                at: instant(now()),
                actor: d.settings.admin,
              })
            }
          }
          const path: readonly Stage[] = flows[o.flow]
          check(path.includes(expected), 'Unsupported review step.')
          const next = path[path.indexOf(expected) + 1]
          check(next, 'Invalid review stage.')
          o.stage = next
          if (next === 'Complete' && o.kind === 'Refill')
            post(d, o.client, o.total, o.id, 'Reviewed sample refill')
          o.history.push({
            stage: next,
            at: stamp(d.settings),
            text:
              {
                Quote: 'Quote issued · ' + input + ' · ' + money(charge ?? 0),
                Agreement: 'Agreed',
                Receipt: 'Sample receipt added',
                Scanner: 'Sample match selected',
                Match: 'Receipt acknowledged',
                Acknowledge: 'Receipt acknowledged',
                Delivery: 'Sample delivery added',
                Complete: '',
                Cancelled: '',
              }[expected] +
              ' · ' +
              steps[next],
          })
        }),
      cancel: (id: string, reason: string) =>
        admin('Cancel ' + id, (d) => {
          const o = d.orders.find((x) => x.id === id)
          check(
            o && !['Complete', 'Cancelled'].includes(o.stage) && reason.trim(),
            'Provide a reason for an open request.',
          )
          const t = d.tokens.find((t) => t.order === id && !t.used)
          if (t) {
            recordToken(t, {
              action: 'Returned',
              order: id,
              at: instant(now()),
              actor: d.settings.admin,
            })
            t.order = undefined
            t.returned = true
            t.pool = pools[0]
          }
          o.stage = 'Cancelled'
          o.history.push({
            at: stamp(d.settings),
            text: 'Cancelled · ' + reason + (t ? ' · Unused sample returned' : ''),
          })
        }),
    },
    customers: {
      group: (g: Group) =>
        admin('Group ' + g.id, (d) => {
          contact(g)
          check(
            g.holder && g.name && !d.groups.some((x) => x.name.toLowerCase() === g.name.toLowerCase()),
            'Enter a unique group and holder.',
          )
          d.groups.push(g)
        }),
      save: async (c: Person, password?: string, issuedPin?: string) => {
        await admin('Client ' + c.id, (d) => {
          contact(c)
          const issue = nameIssue(c.name, d.clients, c.id)
          check(!issue, issue)
          check(
            d.groups.some((g) => g.id === c.group) &&
              d.groups.some((g) => g.id === c.referrer) &&
              d.parties.some((a) => a.id === c.account),
            'Select a linked group, referrer and account.',
          )
          const old = d.clients.find((x) => x.id === c.id)
          if (old) {
            check(
              password === undefined &&
                issuedPin === undefined &&
                c.epoch === old.epoch &&
                c.locked === old.locked,
              'Reopen the client.',
            )
            Object.assign(old, c, {
              stars: old.stars,
              hideBalance: old.hideBalance,
              first: old.first,
              quickUnlock: old.quickUnlock,
              passwordSet: old.passwordSet,
            })
          } else {
            const error = passwordIssue(password)
            check(!error, error)
            check(
              !d.clients.some(
                (x) =>
                  x.name.toLowerCase() === c.id.toLowerCase() || x.id.toLowerCase() === c.id.toLowerCase(),
              ),
              'User ID already taken. Try again.',
            )
            check(
              issuedPin !== undefined && validPin(issuedPin),
              'Enter an initial PIN of exactly four digits.',
            )
            d.clients.push({ ...c, first: true, quickUnlock: true, passwordSet: true })
          }
        })
        if (password && issuedPin !== undefined) {
          passwords.set(c.id, password)
          adapter.setPin(c.id, issuedPin)
        }
      },
      lock: (id: string, reason: string) =>
        admin('Login access ' + id + ' · ' + reason, (d) => {
          check(reason.trim(), 'Give a reason.')
          const c = client(d, id)
          c.locked = !c.locked
          if (c.locked) endSessions(d, 'Admin lock', now(), { user: id })
          c.epoch++
        }),
      reset: async (id: string, password: string) => {
        const issue = passwordIssue(password)
        check(!issue, issue)
        await admin('Password reset ' + id, (d) => {
          const c = client(d, id)
          c.first = true
          c.passwordSet = true
          c.quickUnlock = false
          endSessions(d, 'Password reset', now(), { user: id })
          c.epoch++
        })
        passwords.set(id, password)
        adapter.clearPin(id)
      },
    },
    ledger: {
      post: (id: string, n: number, ref: string, note: string) =>
        admin('Entry ' + ref, (d) => post(d, id, n, ref, note)),
      reverse: (id: string, note: string) =>
        admin('Reverse ' + id, (d) => {
          const e = d.entries.find((e) => e.id === id)
          check(
            e && !e.void && !e.reverses && !d.entries.some((x) => x.reverses === id),
            'Cannot reverse this entry.',
          )
          const credit = e.credit !== 'COMPANY'
          post(d, credit ? e.credit : e.debit, credit ? -e.amount : e.amount, 'REV-' + id, note, id)
        }),
      party: (name: string) =>
        admin('Party ' + name, (d) => {
          check(
            name.trim() && !d.parties.some((p) => p.name.toLowerCase() === name.toLowerCase()),
            'Supply a unique name.',
          )
          d.parties.push({ id: uid('P'), name })
        }),
    },
    tokens: {
      save: (t: Token, editing = false, manual = false) =>
        admin('Token ' + t.id, (d) => {
          validateToken(d, t)
          const old = d.tokens.find((x) => x.id === t.id)
          check(Boolean(old) === editing, 'Duplicate or missing token ID.')
          check(
            !old?.deleted && !old?.returned && !old?.order && !old?.used,
            'Used or reserved records cannot change.',
          )
          check((old?.version ?? 0) === (t.version ?? 0), 'Token changed. Reopen the editor.')
          check(
            !manual || (old && available(old) && t.pool === pools[0]),
            'Only saved Open tokens can be used directly.',
          )
          const { id, product, denomination, serial, name, mobile, city, amount, remarks, pool } = t
          const fields = { id, product, denomination, serial, name, mobile, city, amount, remarks, pool }
          const next: Token = old ? Object.assign(old, fields) : fields
          if (manual) next.used = true
          recordToken(next, {
            action: manual ? 'Used by Admin' : old ? 'Edited' : 'Created',
            actor: d.settings.admin,
            at: instant(now()),
          })
          if (!old) d.tokens.push(next)
        }),
    },
    notices: {
      save: (n: Notice) =>
        admin('Notice ' + n.id, (d) => {
          check(n.title.trim() && n.message.trim(), 'Provide a title and message.')
          d.notices = [n, ...d.notices.filter((x) => x.id !== n.id)]
        }),
      remove: (id: string) =>
        admin('Remove notice ' + id, (d) => {
          d.notices = d.notices.filter((x) => x.id !== id)
        }),
      dismiss: (id: string) =>
        change('client', 'Dismiss notice', (d, s) => {
          const n = d.notices.find((x) => x.id === id)
          check(n?.dismissible, 'Required notice.')
          n.hidden.push(s.id)
        }),
    },
    support: {
      send: (id: string, text: string, source: string) =>
        change(undefined, 'Support ' + id, (d, s) => {
          check(text.trim() && (s.role === 'admin' || s.id === id), 'Check message and client.')
          client(d, id)
          const base = { client: id, source, at: stamp(d.settings) }
          const answer =
            text === 'When are requests open?'
              ? hoursText(d.settings)
              : Object.prototype.hasOwnProperty.call(faq, text)
                ? faq[text as keyof typeof faq]
                : undefined
          const open = isOpen(d.settings)
          d.messages.push({
            ...base,
            text,
            by: s.role === 'admin' ? 'Admin' : answer ? 'FAQ' : 'Client',
            start: open && !answer && s.role === 'client' ? now() + d.settings.advance * 60000 : undefined,
          })
          if (s.role === 'client') {
            if (answer) d.messages.push({ ...base, text: answer, by: 'FAQ' })
            if (!open || !answer)
              d.messages.push({
                ...base,
                text: open ? 'Sent to the demo support inbox. No external message sent.' : afterHours,
                by: 'System',
              })
          }
        }),
    },
    settings: {
      save: (settings: Settings) =>
        admin(
          'Availability ' + (settings.override ? 'override' : 'schedule') + ' · ' + settings.reason,
          (d) => {
            check(
              settings.opens < settings.closes &&
                validDay(settings.day) &&
                [settings.opens, settings.closes, settings.time].every((t) =>
                  /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
                ),
              'Check date and schedule.',
            )
            check(!settings.override || settings.reason.trim(), 'Provide an override reason.')
            check(
              settings.holidays
                .split(/[,\s]+/)
                .filter(Boolean)
                .every(validDay),
              'Use real calendar dates in YYYY-MM-DD format.',
            )
            check(
              settings.admin.trim() && settings.contact.trim(),
              'Enter an operator name and contact placeholder.',
            )
            d.settings = { ...settings, admin: settings.admin.trim() }
            const hours = d.notices.find((n) => n.id === 'N1')
            if (hours) hours.message = hoursText(settings)
          },
        ),
      reset: () =>
        admin('Reset demo', (d) => {
          delete d.resume
          Object.assign(d, migrate(seed()))
          adapter.clear()
        }),
    },
  }
}
export type Portal = ReturnType<typeof createStore>
