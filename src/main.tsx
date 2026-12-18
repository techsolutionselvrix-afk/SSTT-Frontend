import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { LogOut, Menu, Clock3, Headphones, Ellipsis, ChevronRight } from 'lucide-react'
import { Auth, Profile, Security } from './features/auth'
import { block, stamp, dateLabel, unread } from './domain/model'
import { clientMenu, adminMenu } from './app/nav'
import { api, Toast, Modal, Banner, useApp, useMobile, useTask } from './app/ui'
import logo from './assets/sstt.jpeg'
import './style.css'
import { BrandIntro } from './app/BrandIntro'
const Trade = lazy(() => import('./features/trade')),
  TrashBin = lazy(() => import('./features/TrashBin')),
  Admin = lazy(() => import('./features/admin')),
  Finance = lazy(() => import('./features/finance')),
  Attendance = lazy(() => import('./features/Attendance')),
  People = lazy(() => import('./features/people')),
  Communications = lazy(() => import('./features/communications'))
function Missing() {
  return (
    <section>
      <h1>Page unavailable</h1>
      <Link to="/">Return to portal</Link>
    </section>
  )
}
function Shell({ role }: { role: 'client' | 'admin' }) {
  const { s, c, d, admin } = useApp(),
    { pathname, hash } = useLocation(),
    [drawer, set] = useState(false),
    small = useMobile(),
    { run, error } = useTask()
  useEffect(() => {
    set(false)
    const target = hash === '#statement' ? document.getElementById('statement') : null
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
    ;(target ?? document.getElementById('main'))?.focus({ preventScroll: true })
  }, [pathname, hash])
  if (!s) return <Navigate to="/login" replace />
  if (s.locked)
    return (
      <Navigate
        to="/unlock"
        state={{ from: role === 'client' ? pathname : undefined, sessionId: s.sessionId }}
        replace
      />
    )
  if (c?.first) return <Navigate to="/first-login" replace />
  if (s.role !== role)
    return (
      <section>
        <h1>Access restricted</h1>
        <Link to="/">Return to your portal</Link>
      </section>
    )
  const menu = admin ? adminMenu : clientMenu,
    path = pathname.split('/').slice(2).join('/'),
    root = path.split('/')[0]
  const label = menu.find(([id]) => id === path || id === root)?.[1] || 'Not found'
  const name = admin ? d.settings.admin : c.name,
    closed = block(d.settings, c)
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x.charAt(0))
    .join('')
    .toUpperCase()
  const count = d.clients.reduce((sum, x) => sum + unread(d.messages.filter((m) => m.client === x.id)), 0)
  const links = (
    <>
      <nav aria-label="Main">
        {menu.map(([id, title, Icon, group]) => (
          <div key={id}>
            {group && <div className="group">{group}</div>}
            <NavLink end={id === 'clients' && path === 'clients/new'} to={'/' + role + '/' + id}>
              <Icon />
              {title}
              {admin && id === 'support' && count > 0 && <b>{count}</b>}
            </NavLink>
          </div>
        ))}
      </nav>
      <button className="logout" onClick={api.auth.logout}>
        <LogOut />
        Sign out
      </button>
    </>
  )
  return (
    <div className="shell">
      <aside>
        <div className="logo">
          <img src={logo} alt="SSTT" />
        </div>
        {links}
      </aside>
      {drawer && (
        <Modal title="Navigation" close={() => set(false)}>
          <div
            className="drawer"
            onClick={(e) => {
              if ((e.target as Element).closest('a')) set(false)
            }}
          >
            {links}
          </div>
        </Modal>
      )}
      <div className="workspace">
        <header>
          <button aria-label="Open menu" className="icon mobile" onClick={() => set(true)}>
            <Menu />
          </button>
          <span className="desktop">{admin ? 'Admin' : 'Client'} portal</span>
          <ChevronRight className="desktop" />
          <strong>{label}</strong>
          <span className="demo">Demo</span>
          <span className="grow" />
          <span className="clock">
            <Clock3 />
            {d.settings.time} IST
          </span>
          <span className={'availability ' + (closed ? 'off' : '')}>
            {!d.settings.enabled ? 'Paused' : closed ? 'Closed' : d.settings.override ? 'Override' : 'Open'}
          </span>
          <Link aria-label="Support" className="icon desktop" to={'/' + role + '/support'}>
            <Headphones />
          </Link>
          <Link
            className="avatar"
            aria-label={initials + ' · ' + name + (admin ? ' settings' : ' profile')}
            to={admin ? '/admin/settings' : '/client/profile'}
          >
            {initials}
          </Link>
        </header>
        <main id="main" tabIndex={-1} key={pathname}>
          <div className="heading">
            <div>
              <h1>
                {root === 'home'
                  ? 'Good ' +
                    (d.settings.time < '12' ? 'morning' : d.settings.time < '17' ? 'afternoon' : 'evening') +
                    ', ' +
                    name.split(' ')[0]
                  : root === 'overview'
                    ? 'Operations overview'
                    : label}
              </h1>
              <small>
                {['home', 'overview'].includes(root)
                  ? 'Last updated · ' + dateLabel(stamp(d.settings))
                  : 'Simulation only · Use fictional data'}
              </small>
            </div>
          </div>
          {closed && <div className="banner">{closed} · New requests paused</div>}
          {!admin &&
            d.notices
              .filter(
                (n) =>
                  n.published &&
                  !n.hidden.includes(c.id) &&
                  ['Both', small ? 'Mobile App' : 'Website'].includes(n.channel) &&
                  [root, 'All'].includes(n.section),
              )
              .map((n) => (
                <Banner
                  key={n.id}
                  n={n}
                  hide={() => run(() => api.notices.dismiss(n.id), 'Notice dismissed')}
                />
              ))}
          {error}
          <Suspense
            fallback={
              <div className="loading" role="status">
                Loading workspace…
              </div>
            }
          >
            <Outlet />
          </Suspense>
          <footer>SSTT · Demo environment · No real funds or transactions</footer>
        </main>
      </div>
      {!admin && (
        <nav className="bottom" aria-label="Quick navigation">
          {[0, 1, 2, 4].map((i, j) => {
            const [id, , Icon] = clientMenu[i]
            return (
              <NavLink key={id} to={'/client/' + id}>
                <Icon />
                {['Home', 'Rates', 'Activity', 'Wallet'][j]}
              </NavLink>
            )
          })}
          <button onClick={() => set(true)}>
            <Ellipsis />
            More
          </button>
        </nav>
      )}
    </div>
  )
}
function App() {
  const [offline, update] = useState(!navigator.onLine)
  useEffect(() => {
    const net = () => update(!navigator.onLine)
    window.addEventListener('online', net)
    window.addEventListener('offline', net)
    return () => {
      window.removeEventListener('online', net)
      window.removeEventListener('offline', net)
    }
  }, [])
  return (
    <BrowserRouter>
      <BrandIntro />
      {offline && (
        <div className="banner">
          Offline · Demo data stays local. <button onClick={() => update(!navigator.onLine)}>Retry</button>
        </div>
      )}
      <Routes>
        {['/', '/login', '/first-login', '/unlock'].map((p) => (
          <Route path={p} key={p} element={<Auth key={p} />} />
        ))}
        {(['client', 'admin'] as const).map((role) => (
          <Route key={role} path={role} element={<Shell role={role} />}>
            <Route index element={<Navigate to={role === 'admin' ? 'overview' : 'home'} replace />} />
            {(role === 'admin' ? adminMenu : clientMenu).map(([p]) => {
              const Page =
                (
                  {
                    profile: Profile,
                    security: Security,
                    support: Communications,
                    settings: Communications,
                    policies: Communications,
                    notices: Communications,
                    clients: People,
                    'clients/new': People,
                    tokens: People,
                    trash: TrashBin,
                    attendance: Attendance,
                    commissions: Finance,
                    accounts: Finance,
                    wallet: Finance,
                    statement: Finance,
                    overview: Admin,
                    rates: Admin,
                  } as Record<string, React.ElementType>
                )[p] ?? (role === 'admin' && p === 'products' ? Admin : Trade)
              return (
                <Route
                  key={p}
                  path={
                    p +
                    ([
                      ...(role === 'client'
                        ? ['products', 'transactions']
                        : ['clients', 'sales', 'purchases', 'accounts']),
                      'transfers',
                    ].includes(p)
                      ? '/:id?'
                      : '')
                  }
                  element={<Page />}
                />
              )
            })}
            <Route path="*" element={<Missing />} />
          </Route>
        ))}
        <Route path="*" element={<Missing />} />
      </Routes>
      <Toast />
    </BrowserRouter>
  )
}
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <section>
        <h1>Demo unavailable</h1>
        <button onClick={() => location.reload()}>Retry</button>
        <button
          onClick={() => {
            if (confirm('Clear local SSTT demo data?')) {
              localStorage.removeItem('sstt.demo.v1')
              sessionStorage.removeItem('sstt.demo.v1')
              location.assign('/')
            }
          }}
        >
          Reset demo
        </button>
      </section>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
