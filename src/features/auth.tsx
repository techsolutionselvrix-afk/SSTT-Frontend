import { useState } from 'react'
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
import { developerCredit } from '../app/branding'
import logo from '../assets/sstt.jpeg'
import { check, faq, hoursText } from '../domain/model'
const login = z.object({
  username: z.string().trim().min(1, 'Enter your issued username.'),
  password: z.string().min(1, 'Enter your demo password.'),
})
export function Secret({ pin = false, first = false }: { pin?: boolean; first?: boolean }) {
  const has = pin ? api.auth.hasPin() : api.auth.hasPassword()
  const [version, setVersion] = useState(0)
  return (
    <Form
      key={version}
      done={() => setVersion((v) => v + 1)}
      label={pin ? 'Save PIN' : 'Change password and sign out'}
      success={pin ? 'Quick unlock enabled' : 'Password changed. Sign in again.'}
      save={(f) => {
        check(f.next === f.confirm, 'Confirmation does not match.')
        return pin ? api.auth.pin(f.next, f.current) : api.auth.password(f.next, f.current)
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
export function Auth() {
  const { s, c, d } = useApp()
  const [show, toggle] = useState(false),
    [modal, set] = useState('')
  const { run, error, busy } = useTask()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(login) })
  const path = useLocation().pathname
  if (s?.locked && path !== '/unlock') return <Navigate replace to="/unlock" />
  if (c?.first && path !== '/first-login') return <Navigate replace to="/first-login" />
  if (!s && path !== '/login') return <Navigate replace to="/login" />
  if (s && !s.locked && !c?.first)
    return <Navigate replace to={s.role === 'admin' ? '/admin/overview' : '/client/home'} />
  function enter(id: string, password?: string) {
    set('')
    void run(async () => {
      await api.auth.enter(id, password)
    }, '')
  }
  const content = (
    <main className="login">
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
              <h1>{s.locked ? 'Unlock session' : 'Set a new password'}</h1>
              {s.locked ? (
                <Form label="Unlock" save={(f) => api.auth.unlock(f.pin)}>
                  <Field name="pin" label="Four-digit PIN" type="password" />
                </Form>
              ) : (
                <Secret first />
              )}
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
              <p>Sign in with your admin-issued account.</p>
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
              <button key={x.id} className="row full" onClick={() => enter(x.id)}>
                {x.name}
                <small>{x.locked ? 'Locked' : x.first ? 'First login' : x.id}</small>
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
