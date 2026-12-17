import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, X, Search, Eye, EyeOff } from 'lucide-react'
import { createStore } from '../services/store'
import {
  type Product,
  type Person,
  type Notice,
  type Order,
  number,
  money,
  dateLabel,
  status,
  company,
} from '../domain/model'
function storage(name: 'localStorage' | 'sessionStorage') {
  try {
    return window[name]
  } catch {
    return undefined
  }
}
export const api = createStore(
  storage('localStorage'),
  storage('sessionStorage'),
  Date.now,
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ===
    'navigate',
)
window.addEventListener('storage', () => api.sync())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) api.auth.background()
  else {
    api.sync()
    api.auth.expire()
  }
})
window.addEventListener('pagehide', api.auth.background)
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    api.sync()
    api.auth.expire()
  }
})
let expiry: number | undefined
function scheduleExpiry() {
  clearTimeout(expiry)
  const { session, data } = api.get()
  if (!session) return
  let deadline = session.expires
  if (session.role === 'admin') {
    for (const row of data.attendance)
      if (!row.end && row.expires !== undefined) deadline = Math.min(deadline, row.expires)
  }
  expiry = window.setTimeout(api.auth.expire, Math.max(0, deadline - Date.now() + 10))
}
api.subscribe(scheduleExpiry)
scheduleExpiry()
export function useApp() {
  const { data: d, session: s } = useSyncExternalStore(api.subscribe, api.get)
  const c = d.clients.find((x) => x.id === s?.id) as Person
  return { d, s, c, admin: s?.role === 'admin' }
}
export const mobile = () => matchMedia('(max-width: 767px)').matches
export function useMobile() {
  const [m, set] = useState(mobile)
  useEffect(() => {
    const resize = () => set(mobile())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return m
}
export function useTask() {
  const [error, set] = useState(''),
    [busy, wait] = useState(false),
    lock = useRef(false)
  async function run(task: () => unknown, success = 'Changes saved') {
    if (lock.current) return
    lock.current = true
    wait(true)
    set('')
    try {
      await task()
      if (success) window.dispatchEvent(new CustomEvent('toast', { detail: success }))
      return true
    } catch (e) {
      set(e instanceof Error ? e.message : 'Try again.')
      return false
    } finally {
      wait(false)
      lock.current = false
    }
  }
  return { run, busy, clearError: () => set(''), error: error ? <p role="alert">{error}</p> : null }
}
export function Toast() {
  const [msg, set] = useState('')
  useEffect(() => {
    let t: number
    function show(e: Event) {
      set((e as CustomEvent).detail)
      clearTimeout(t)
      t = window.setTimeout(() => set(''), 2800)
    }
    window.addEventListener('toast', show)
    return () => {
      clearTimeout(t)
      window.removeEventListener('toast', show)
    }
  }, [])
  return (
    <div role="status" className={msg ? 'toast' : ''}>
      {msg}
    </div>
  )
}
export type Fields = Record<string, string>
export function Form({
  children,
  save,
  label = 'Save changes',
  done,
  disabled = false,
  success,
  className = 'stack',
}: {
  children: ReactNode
  save: (f: Fields) => unknown
  label?: string
  done?: () => void
  disabled?: boolean
  success?: string
  className?: string
}) {
  const { run, busy, error, clearError } = useTask()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || disabled) return
    const form = e.currentTarget
    const fields = Object.fromEntries(new FormData(form)) as Fields
    if (await run(() => save(fields), success)) done?.()
  }
  return (
    <form
      className={className}
      onSubmit={submit}
      onInvalid={clearError}
      onInput={error ? clearError : undefined}
    >
      {children}
      {error}
      <button className="primary" disabled={busy || disabled}>
        {label}
      </button>
    </form>
  )
}
export function DateField({
  label,
  value,
  set,
  name,
  clearable = false,
}: {
  label: string
  value: string
  set: (day: string) => void
  name?: string
  clearable?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="date-field">
      <label>
        {label}
        <span className="input date-control">
          <input
            ref={input}
            aria-label={label}
            name={name}
            type="date"
            value={value}
            required={!!name}
            onChange={(event) => set(event.currentTarget.value)}
          />
          {!value && (
            <span className="date-hint" aria-hidden="true">
              Select date
            </span>
          )}
          <CalendarDays aria-hidden="true" />
        </span>
      </label>
      {clearable && value && (
        <button
          type="button"
          aria-label="Clear date"
          onClick={(event) => {
            set('')
            if (event.detail === 0) input.current?.focus()
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
export function Field({
  ref,
  name,
  label,
  value = '',
  options,
  type = 'text',
  hint,
  optional = false,
}: {
  ref?: Ref<HTMLInputElement>
  name: string
  label: string
  value?: string | number
  options?: (string | { id: string; name: string })[]
  type?: string
  hint?: string
  optional?: boolean
}) {
  const [show, set] = useState(false)
  const pin = label.includes('PIN')
  const errorId = useId()
  const [pinError, setPinError] = useState(false)
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={value} required={!optional}>
          <option value="" disabled>
            Choose…
          </option>
          {options.map((x) =>
            typeof x === 'string' ? (
              <option key={x}>{x}</option>
            ) : (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ),
          )}
        </select>
      ) : (
        <span className="input">
          <input
            ref={ref}
            aria-label={label}
            name={name}
            defaultValue={value}
            type={show ? 'text' : type}
            placeholder={hint}
            required={!optional}
            inputMode={
              pin
                ? 'numeric'
                : name === 'quantity' || name === 'amount' || name === 'charge'
                  ? 'decimal'
                  : undefined
            }
            pattern={pin ? '[0-9]{4}' : undefined}
            title={pin ? 'Enter exactly four digits' : undefined}
            aria-invalid={pinError || undefined}
            aria-describedby={pinError ? errorId : undefined}
            onInvalid={pin ? () => setPinError(true) : undefined}
            onBlur={
              pin
                ? (e) => setPinError(!e.currentTarget.validity.valid && (pinError || !!e.currentTarget.value))
                : undefined
            }
            onInput={pin && pinError ? (e) => setPinError(!e.currentTarget.validity.valid) : undefined}
            maxLength={240}
            autoComplete="off"
          />
          {type === 'password' && (
            <button
              className="icon"
              type="button"
              aria-label={(show ? 'Hide ' : 'Show ') + label}
              onClick={() => set(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          )}
        </span>
      )}
      {pinError && (
        <small id={errorId} role="alert">
          Enter exactly four digits (0–9).
        </small>
      )}
    </label>
  )
}
export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!,
      trigger = document.activeElement
    el.showModal()
    return () => {
      el.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="row">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Empty({ children = 'No matching records.' }: { children?: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Filter({
  value,
  set,
  options,
  label,
}: {
  value: string
  set: (v: string) => void
  options: string[]
  label: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {options.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  )
}
export function SearchBox({
  value,
  set,
  label = 'Search',
}: {
  value: string
  set: (v: string) => void
  label?: string
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
export function Tabs({
  options,
  value,
  set,
}: {
  options: string[]
  value: string
  set: (s: string) => void
}) {
  return (
    <div className="tabs">
      {options.map((x) => (
        <button type="button" aria-pressed={x === value} key={x} onClick={() => set(x)}>
          {x}
        </button>
      ))}
    </div>
  )
}
export function Pill({ children }: { children: string }) {
  return <span className={'pill ' + children.split(' ')[0]}>{children}</span>
}
export function Coin({ id }: { id: string }) {
  return (
    <span aria-hidden className={'coin ' + id}>
      {({ AED: 'د.إ', GBP: '£', THB: '฿', USDT: '₮', INR: '₹', Domestic: '₹', Refill: '+' } as Fields)[id] ||
        id.slice(0, 2)}
    </span>
  )
}
export function Banner({ n, hide }: { n: Notice; hide?: () => void }) {
  return (
    <div className="banner">
      <span>
        <b>{n.title}</b> {n.message}
      </span>
      {hide && n.dismissible && (
        <button className="icon" onClick={hide} aria-label="Dismiss notice">
          <X />
        </button>
      )}
    </div>
  )
}
export function OrderRow({ o }: { o: Order }) {
  const { admin, d } = useApp()
  return (
    <Link
      className="record"
      to={
        admin
          ? '/admin/' +
            { Buy: 'sales', Sell: 'purchases', Domestic: 'transfers', Refill: 'accounts' }[o.kind] +
            '/' +
            o.id
          : '/client/transactions/' + o.id
      }
    >
      <Coin id={o.product} />
      <div className="grow">
        <b>
          {admin ? company[o.kind] : o.kind} {['Buy', 'Sell'].includes(o.kind) && o.product}
        </b>
        <small>
          {o.id} · {admin ? d.clients.find((c) => c.id === o.client)?.name + ' · ' : ''}
          {dateLabel(o.history[0].at)}
        </small>
      </div>
      <div className="end">
        <b>{o.total ? money(o.total) : number(o.quantity, 2) + ' kg'}</b>
        <Pill>{status(o)}</Pill>
      </div>
      <ArrowRight className="desktop" />
    </Link>
  )
}
export const visible = (products: Product[], c: Person) =>
  products
    .filter((p) => p.state !== 'Draft')
    .sort((a, b) => Number(c.stars.includes(b.id)) - Number(c.stars.includes(a.id)))
export function Waves() {
  return (
    <svg className="waves" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden>
      {Array.from({ length: 42 }, (_, i) => (
        <path key={i} d={`M -10 ${178 + i * 3} C 176 ${-80 + i * 8} 300 ${440 - i * 6} 614 ${35 + i * 5}`} />
      ))}
    </svg>
  )
}
