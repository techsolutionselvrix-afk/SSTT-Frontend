import { useState, useRef } from 'react'
import { Navigate, Link, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod/v3'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Eye,
  EyeOff,
  ArrowRight,
  Headphones,
  UserRound,
  ShieldCheck,
  LockKeyhole,
  ChevronRight,
} from 'lucide-react'
import { api, Field, Form, Modal, useApp, useTask, Waves } from '../app/ui'
import { policy } from '../domain/addons'
import { developerCredit } from '../app/branding'
import logo from '../assets/sstt.jpeg'
import { check, faq, hoursText } from '../domain/model'
const login = z.object({
  username: z.string().trim().min(1, 'Enter your issued username.'),
  password: z.string().min(1, 'Enter your demo password.'),
})
export function Secret({ pin = false, first = false }: { pin?: boolean; first?: boolean }) {
  const has = pin ? api.auth.hasCustomPin() : api.auth.hasPassword()
  const [changePin, choose] = useState(!policy.optionalPinChange)
  const issued = api.auth.hasPin()
  const [version, setVersion] = useState(0)
  return (
    <Form
      key={version}
      done={() => setVersion((v) => v + 1)}
      label={pin ? 'Save PIN' : 'Change password and sign out'}
      success={pin ? 'Quick unlock enabled' : 'Password changed. Sign in again.'}
      save={(f) => {
        check(f.next === f.confirm, 'Confirmation does not match.')
        if (first && changePin) check(f.newPin === f.confirmPin, 'PIN confirmation does not match.')
        return pin
          ? api.auth.pin(f.next, f.current)
          : api.auth.password(f.next, f.current, first && changePin ? f.newPin : undefined)
      }}
    >
      <p>
        {pin ? 'Choose exactly four digits.' : 'Use at least eight characters.'} Use fictional values only.
        Saved in this tab’s memory until reload.
      </p>
      {!first && has && (
        <Field name="current" type="password" label={'Current ' + (pin ? 'PIN' : 'password')} />
      )}
      <Field name="next" type="password" label={'New ' + (pin ? 'PIN' : 'password')} />
      <Field name="confirm" type="password" label={'Confirm ' + (pin ? 'PIN' : 'password')} />
      {first && (
        <>
          <h2>{issued ? 'Change PIN' : 'Quick unlock'}</h2>
          {policy.optionalPinChange && (
            <div className="tabs">
              <button type="button" aria-pressed={!changePin} onClick={() => choose(false)}>
                {issued ? 'Keep issued PIN' : 'Set up later'}
              </button>
              <button type="button" aria-pressed={changePin} onClick={() => choose(true)}>
                {issued ? 'Change PIN' : 'Set up PIN'}
              </button>
            </div>
          )}
          {changePin && (
            <>
              <Field name="newPin" type="password" label="New PIN" />
              <Field name="confirmPin" type="password" label="Confirm PIN" />
            </>
          )}
          <small>
            Sign in again after changing your password. Quick unlock uses a practice code if this page
            reloads.
          </small>
        </>
      )}
    </Form>
  )
}
export function Security() {
  useApp()
  const { run, error } = useTask()
  return (
    <div className="two">
      <section>
        <h2>Change password</h2>
        <Secret />
      </section>
      <section>
        <h2>Quick unlock</h2>
        <p>
          With a PIN, reopening this demo locks the workspace. After a reload, use a temporary practice code.
          Without a PIN, sign in again.
        </p>
        <Secret key={String(api.auth.hasPin())} pin />
        {api.auth.hasPin() && (
          <button onClick={() => run(api.auth.lock, '')}>
            <LockKeyhole />
            Lock session
          </button>
        )}
        {error}
      </section>
    </div>
  )
}
function Unlock() {
  const [sample, setSample] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  async function unlock(pin: string) {
    try {
      await api.auth.unlock(pin)
    } catch (error) {
      if (input.current) {
        input.current.value = ''
        input.current.focus()
      }
      throw error
    }
  }
  return (
    <Form label="Unlock" success="" save={(f) => unlock(f.pin)}>
      <Field ref={input} name="pin" label="Four-digit PIN" type="password" />
      {!api.auth.hasCustomPin() && (
        <>
          <small>
            This demo cannot recover your custom PIN after a reload. Use a temporary practice code for this
            screen.
          </small>
          {sample ? (
            <b role="status">Practice code · {sample}</b>
          ) : (
            <button type="button" onClick={() => setSample(api.auth.challenge())}>
              Show practice code
            </button>
          )}
        </>
      )}
    </Form>
  )
}
export function Auth() {
  const { s, c, d } = useApp()
  const [show, toggle] = useState(false),
    [modal, set] = useState(''),
    [practice, showPractice] = useState('')
  const { run, error, busy } = useTask()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(login) })
  const { pathname: path, state } = useLocation()
  const previous =
    state?.sessionId === s?.sessionId && typeof state?.from === 'string' && state.from.startsWith('/client/')
      ? state.from
      : '/client/home'
  if (s?.locked && path !== '/unlock') return <Navigate replace to="/unlock" />
  if (c?.first && path !== '/first-login') return <Navigate replace to="/first-login" />
  if (!s && path !== '/login') return <Navigate replace to="/login" />
  if (s && !s.locked && !c?.first)
    return <Navigate replace to={s.role === 'admin' ? '/admin/overview' : previous} />
  function enter(id: string, password?: string) {
    set('')
    showPractice('')
    void run(async () => {
      await api.auth.enter(id, password)
    }, '')
  }
  const content = (
    <main className={s ? 'login auth-step' : 'login'}>
      <div className="authbox">
        <div className="brand">
          <Waves />
          <img alt="SSTT" src={logo} />
          <div className="ornament">✧</div>
          <div>PRIVATE PORTAL</div>
        </div>
        <div className="access">
          {s ? (
            <>
              <h1>{s.locked ? 'Unlock session' : 'Change password'}</h1>
              {s.locked ? <Unlock /> : <Secret first />}
              <button className="text" onClick={api.auth.logout}>
                Back to sign in
              </button>
            </>
          ) : (
            <>
              <div className="row">
                <span className="eyebrow">SSTT PORTAL</span>
                <button className="text" onClick={() => set('Support')}>
                  <Headphones />
                  Support
                </button>
              </div>
              <h1>Welcome back</h1>
              <p>{api.auth.signInHint() || 'Sign in with your admin-issued account.'}</p>
              <form
                className="stack"
                noValidate
                onSubmit={handleSubmit((v) => enter(v.username, v.password))}
              >
                <label>
                  Username
                  <input {...register('username')} placeholder="Enter your username" autoComplete="off" />
                </label>
                {errors.username && <span role="alert">{errors.username.message}</span>}
                <label>
                  Password
                  <span className="input">
                    <input
                      {...register('password')}
                      aria-label="Password"
                      type={show ? 'text' : 'password'}
                      autoComplete="off"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      aria-label={show ? 'Hide password' : 'Show password'}
                      className="icon"
                      onClick={() => toggle(!show)}
                    >
                      {show ? <EyeOff /> : <Eye />}
                    </button>
                  </span>
                </label>
                {errors.password && <span role="alert">{errors.password.message}</span>}
                {practice && <small role="status">{practice}</small>}
                {error}
                <button className="primary" disabled={busy}>
                  Sign in <ArrowRight />
                </button>
              </form>
              <div className="rule">
                <span className="demo">Demo Mode</span>
              </div>
              <div className="pair">
                <button onClick={() => enter('CL-101')}>
                  <UserRound />
                  Client
                </button>
                <button onClick={() => enter('ADMIN')}>
                  <ShieldCheck />
                  Admin
                </button>
              </div>
              <button className="text center" onClick={() => set('Demo profiles')}>
                First login & other profiles
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      </div>
      {path !== '/login' && <small>Demonstration only · Fictional data · No real transactions</small>}
      {modal && (
        <Modal title={modal} close={() => set('')}>
          {modal === 'Support' ? (
            <>
              <p>
                Referral access only. Ask your demo administrator to reset a password. External contact is
                unavailable.
              </p>
              {Object.entries(faq).map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  {q === 'When are requests open?' ? hoursText(d.settings) : a}
                </details>
              ))}
            </>
          ) : (
            d.clients.map((x) => (
              <button
                key={x.id}
                className="row full"
                onClick={() => {
                  if (!x.locked && api.auth.needsPractice(x.id)) {
                    set('')
                    void run(
                      () =>
                        showPractice(
                          'Practice sign-in · ' +
                            x.id +
                            ' · One-time password ' +
                            api.auth.practicePassword(x.id),
                        ),
                      '',
                    )
                  } else enter(x.id)
                }}
              >
                {x.name}
                <small>
                  {x.locked
                    ? 'Locked'
                    : api.auth.needsPractice(x.id)
                      ? 'Get practice password'
                      : x.first
                        ? 'First login'
                        : x.id}
                </small>
              </button>
            ))
          )}
        </Modal>
      )}
    </main>
  )
  if (path !== '/login') return content
  return (
    <div className="login-page">
      {content}
      <footer className="login-credit">
        <div>
          <span>{developerCredit.label}</span>
          <strong>{developerCredit.name}</strong>
          <span>© {developerCredit.year}</span>
        </div>
      </footer>
    </div>
  )
}
export function Profile() {
  const { c, d } = useApp()
  return (
    <section>
      <h2>{c.name}</h2>
      <p>
        {c.id} · {c.email} · {c.mobile}
      </p>
      <p>Group · {d.groups.find((x) => x.id === c.group)?.name}</p>
      <p>Referred by · {d.groups.find((x) => x.id === c.referrer)?.name}</p>
      <Link className="button" to="/client/security">
        Manage password and PIN
      </Link>
    </section>
  )
}
