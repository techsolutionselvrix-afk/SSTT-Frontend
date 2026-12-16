import {
  check,
  uid,
  stamp,
  block,
  validate,
  quote,
  flows,
  steps,
  reviewer,
  balance,
  cities,
  regular,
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
    if (
      d &&
      typeof d.revision === 'string' &&
      Object.keys(seed()).every((k) => k in d) &&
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
      d.clients.length &&
      d.settings.time
    ) {
      d.products.forEach(validate)
      return d
    }
  } catch {
    /* reset incompatible versions */
  }
  return seed()
}
export function createStore(port?: StoragePort, tab?: StoragePort, now = Date.now) {
  let data = read(port),
    session: Session | undefined,
    attempts = 0
  try {
    session = JSON.parse(tab?.getItem(key) || 'null') ?? undefined
    // An in-memory PIN cannot survive a full reload.
    if (
      session?.locked ||
      (session?.role !== 'client' && !(session?.role === 'admin' && session.id === 'ADMIN'))
    )
      session = undefined
  } catch {
    /* no session */
  }
  const passwords = new Map<string, string>(),
    pins = new Map<string, string>()
  const listeners = new Set<() => void>()
  let snapshot = { data, session }
  function refresh(latest: Data) {
    for (const c of data.clients) {
      if (
        !latest.clients.some((x) => x.id === c.id && x.epoch === c.epoch && x.first === c.first) ||
        latest.audit[0]?.text.endsWith(' · Reset demo')
      ) {
        passwords.delete(c.id)
        pins.delete(c.id)
      }
    }
    data = latest
    emit()
  }
  function emit() {
    if (
      session?.role === 'client' &&
      !data.clients.some((c) => c.id === session?.id && !c.locked && c.epoch === session.epoch)
    )
      session = undefined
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
  function guard(role?: Session['role'], onboard = false) {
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
    const d = structuredClone(data),
      result = fn(d, s)
    d.audit.unshift({ at: stamp(d.settings), text: s.id + ' · ' + label })
    d.revision = uid('V')
    port?.setItem(key, JSON.stringify(d))
    data = d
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
    const token = d.tokens.find((t) => t.product === o.product && t.pool === pools[0] && !t.used && !t.order)
    check(token, 'No open sample token for this product. Ask the administrator to add one.')
    token.order = o.id
    o.token = token.id
  }
  function contact(x: { mobile: string; email?: string }) {
    check(/^DEMO-\d{2,6}$/.test(x.mobile), 'Use a fictional mobile such as DEMO-123.')
    if (x.email !== undefined)
      check(/^[\w.-]+@example\.(invalid|com|org)$/i.test(x.email), 'Use an example.invalid address.')
  }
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
      if (port) refresh(read(port))
    },
    auth: {
      async enter(id: string, password?: string) {
        check(!session, 'Please sign out first.')
        if (id === 'ADMIN') {
          check(password === undefined, 'Use demo access.')
          session = { role: 'admin', id, epoch: 0 }
        } else {
          const c = data.clients.find((c) =>
            [c.id, c.name].some((n) => n.toLowerCase() === id.trim().toLowerCase()),
          )
          check(c && !c.locked, 'Unknown or locked demo account.')
          if (password !== undefined)
            check(
              passwords.get(c.id) === password && password.length,
              'Invalid demo credentials. Use demo access for sample accounts.',
            )
          else check(!passwords.has(c.id), 'Enter the password set in this tab.')
          session = { role: 'client', id: c.id, epoch: c.epoch }
        }
        attempts = 0
        emit()
      },
      logout() {
        session = undefined
        emit()
      },
      toggleBalance: () =>
        change('client', 'Balance visibility', (d) => {
          const c = client(d)
          c.hideBalance = !c.hideBalance
        }),
      hasPin: () => pins.has(session?.id || ''),
      hasPassword: () => passwords.has(session?.id || ''),
      async password(value: string, current: string) {
        const s = guard('client', true)
        check(
          value.length >= 8 && value !== passwords.get(s.id),
          'Choose a different demo password of at least 8 characters.',
        )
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
            person.epoch++
          },
          true,
        )
        passwords.set(s.id, value)
        pins.delete(s.id)
        session = undefined
        emit()
      },
      async pin(value: string, current: string) {
        const s = guard('client')
        check(
          /^\d{4}$/.test(value) && (!pins.has(s.id) || pins.get(s.id) === current),
          'Check your current PIN and enter four digits.',
        )
        pins.set(s.id, value)
        emit()
      },
      lock() {
        const s = guard('client')
        check(pins.has(s.id), 'Set a PIN first.')
        session = { ...s, locked: true }
        attempts = 0
        emit()
      },
      async unlock(pin: string) {
        check(session?.locked, 'Sign in again.')
        if (pins.get(session.id) !== pin) {
          attempts++
          if (attempts >= 5) {
            session = undefined
            emit()
            throw Error('Session reset. Sign in again.')
          }
          throw Error('Incorrect PIN. ' + (5 - attempts) + ' attempts remaining.')
        }
        session = { ...session, locked: false }
        emit()
      },
    },
    catalog: {
      save: (p: Product) =>
        admin('Saved ' + p.id, (d) => {
          validate(p)
          const old = d.products.find((x) => x.id === p.id)
          check(
            !old ||
              old.state === p.state ||
              p.state === 'Live' ||
              (old.state === 'Live' && p.state === 'Suspended'),
            'Invalid publication change.',
          )
          check(
            (old?.revision ?? 0) === p.revision,
            'Duplicate identifier or stale product. Reopen the editor.',
          )
          const next = { ...p, revision: p.revision + 1, at: stamp(d.settings) }
          if (old) Object.assign(old, next)
          else {
            check(p.state === 'Draft', 'Save a draft first.')
            d.products.push(next)
          }
        }),
      star: (id: string) =>
        change('client', 'Favourites', (d) => {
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
          check(!isTrade || (p && p.revision === r.revision), 'Quote changed. Review again.')
          check(!r.weight || kind === 'Domestic', 'Weight applies only to domestic requests.')
          const unavailable = block(d.settings, client(d), p, isTrade ? kind : undefined)
          check(!unavailable, unavailable)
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
            if (t) t.used = true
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
      save: async (c: Person, password?: string) => {
        await admin('Client ' + c.id, (d) => {
          contact(c)
          check(
            /^[a-z][\w .-]{2,39}$/i.test(c.name) &&
              c.name === c.name.trim() &&
              !d.clients.some(
                (x) =>
                  x.id.toLowerCase() === c.name.toLowerCase() ||
                  (x.id !== c.id && x.name.toLowerCase() === c.name.toLowerCase()),
              ) &&
              c.name.toUpperCase() !== 'ADMIN',
            'Choose a unique username starting with a letter.',
          )
          check(
            d.groups.some((g) => g.id === c.group) &&
              d.groups.some((g) => g.id === c.referrer) &&
              d.parties.some((a) => a.id === c.account),
            'Select a linked group, referrer and account.',
          )
          const old = d.clients.find((x) => x.id === c.id)
          if (old) {
            check(!password && c.epoch === old.epoch && c.locked === old.locked, 'Reopen the client.')
            Object.assign(old, c, { stars: old.stars, hideBalance: old.hideBalance, first: old.first })
          } else {
            check(password && password.length >= 8, 'Set an initial password.')
            d.clients.push({ ...c, first: true })
          }
        })
        if (password) passwords.set(c.id, password)
      },
      lock: (id: string, reason: string) =>
        admin('Login access ' + id + ' · ' + reason, (d) => {
          check(reason.trim(), 'Give a reason.')
          const c = client(d, id)
          c.locked = !c.locked
          c.epoch++
        }),
      reset: async (id: string, password: string) => {
        check(password.length >= 8, 'Use at least eight characters.')
        await admin('Password reset ' + id, (d) => {
          const c = client(d, id)
          c.first = true
          c.epoch++
        })
        passwords.set(id, password)
        pins.delete(id)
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
      save: (t: Token, editing = false) =>
        admin('Token ' + t.id, (d) => {
          contact(t)
          check(
            /^DEMO-[A-Z0-9-]+$/.test(t.serial) &&
              !d.tokens.some((x) => x.id !== t.id && x.serial === t.serial),
            'Use a unique DEMO- serial.',
          )
          check(
            t.amount > 0 && pools.includes(t.pool) && d.products.some((p) => p.id === t.product),
            'Check product, pool and amount.',
          )
          const old = d.tokens.find((x) => x.id === t.id)
          check(Boolean(old) === editing, 'Duplicate or missing token ID.')
          check(!old?.order, 'Reserved records cannot change.')
          if (old) Object.assign(old, t)
          else d.tokens.push(t)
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
              : Object.hasOwn(faq, text)
                ? faq[text as keyof typeof faq]
                : undefined
          const open = regular(d.settings)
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
          Object.assign(d, seed())
          passwords.clear()
          pins.clear()
        }),
    },
  }
}
export type Portal = ReturnType<typeof createStore>
