import { uuidV4 } from '../domain/uuid'
import { useRef, useState } from 'react'
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom'
import { Download, FileText, Plus, Star } from 'lucide-react'
import {
  api,
  Form,
  Field,
  Modal,
  Tabs,
  Pill,
  Empty,
  useApp,
  useTask,
  SearchBox,
  type Fields,
} from '../app/ui'
import {
  uid,
  check,
  balance,
  money,
  status,
  pools,
  cities,
  decimal,
  type Person,
  type Token,
} from '../domain/model'
import { available, tokenStatus, ist } from '../domain/addons'
import { practiceCode } from '../services/demoAuth'
import { statement } from '../domain/statement'
import { Ledger, Adjustment, downloadStatement, statementStart } from './finance'
const actions = [
  'Deposit wallet balance',
  'Withdraw wallet balance',
  'Change password',
  'Lock login',
  'Change group',
  'Edit client details',
]
const Password = () => (
  <>
    <Field name="password" label="Temporary demo password" type="password" />
    <Field name="confirm" label="Confirm password" type="password" />
  </>
)
function password(f: Fields) {
  check(
    f.password === f.confirm && f.password.length >= 8,
    'Match both passwords with at least eight characters.',
  )
  return f.password
}
function Contact({ c }: { c?: { mobile: string; email: string } }) {
  return (
    <>
      <Field label="Email" name="email" hint="demo@example.invalid" value={c?.email} />
      <Field label="Mobile" name="mobile" hint="DEMO-123" value={c?.mobile} />
    </>
  )
}
function ClientForm({ c, done }: { c?: Person; done: (id?: string) => void }) {
  const { d } = useApp()
  return (
    <Form
      label={c ? 'Save changes' : 'Create client'}
      success={c ? 'Client details updated' : ''}
      save={async (f) => {
        const id = c?.id || uid('CL')
        await api.customers.save(
          {
            id,
            name: f.name,
            email: f.email,
            mobile: f.mobile,
            group: f.group,
            account: f.account,
            referrer: f.referrer,
            rate: f.rate,
            basis: f.basis,
            locked: c?.locked ?? false,
            first: c?.first ?? true,
            epoch: c?.epoch ?? 0,
            stars: c?.stars || [],
          },
          c ? undefined : password(f),
          c ? undefined : f.pin,
        )
        done(id)
      }}
    >
      <p>Fictional details only. Passwords are temporary and stay in this tab’s memory.</p>
      <Field name="name" label="Username" value={c?.name} />
      {!c && (
        <>
          <Password />
          <Field name="pin" label="4-digit PIN" type="password" />
        </>
      )}
      <Contact c={c} />
      <Field label="Referred by" name="referrer" options={d.groups} value={c?.referrer} />
      <Field label="Group name" name="group" options={d.groups} value={c?.group} />
      <Field label="Commission to account name" name="account" options={d.parties} value={c?.account} />
      <Field label="Proposed commission rate and unit" name="rate" value={c?.rate || '0.05 paise'} />
      <Field label="Proposed basis" name="basis" value={c?.basis || 'Unresolved'} />
      <small>Calculation pending client confirmation</small>
    </Form>
  )
}
function StatementActions({ client }: { client: Person }) {
  const { d } = useApp()
  const { run, busy, error } = useTask()
  const download = () =>
    run(() => {
      const report = statement(d.entries, client.id, statementStart, d.settings.day)
      return downloadStatement(report, client.name)
    }, '')
  return (
    <div className="client-statement stack" role="group" aria-label={'Statement & PDF for ' + client.name}>
      <h3>Statement &amp; PDF</h3>
      <div className="actions">
        <Link className="button" to={'/admin/clients/' + client.id + '#statement'}>
          <FileText aria-hidden="true" />
          View Statement
        </Link>
        <button type="button" onClick={download} disabled={busy} aria-busy={busy}>
          <Download aria-hidden="true" />
          Download PDF
        </button>
      </div>
      {error}
    </div>
  )
}
function Customer({ c, detail = false }: { c: Person; detail?: boolean }) {
  const { d } = useApp(),
    [action, set] = useState(-1),
    close = () => set(-1)
  const list = actions.map((x, i) => (i === 3 && c.locked ? 'Unlock login' : x))
  return (
    <section>
      <div className="row">
        <div>
          <h2>{c.name}</h2>
          <small>
            {c.id} · {d.groups.find((g) => g.id === c.group)?.name} · {c.locked ? 'Locked' : 'Active'}
          </small>
        </div>
        <strong>{money(balance(d.entries, c.id))}</strong>
      </div>
      <div className="customer">
        <div className="actions">
          {list.map((label, i) => (
            <button key={label} onClick={() => set(i)}>
              <b>{'DWCLGE'[i]}</b> {label}
            </button>
          ))}
        </div>
        <div className="stack">
          <b>Purchases</b>
          {['Pending', 'Unsettled', 'Completed'].map((x) => (
            <div className="row" key={x}>
              {x === 'Completed' ? 'Settled' : x}
              <b>
                {money(
                  d.orders
                    .filter((o) => o.client === c.id && o.kind === 'Sell' && status(o) === x)
                    .reduce((n, o) => n + o.total, 0),
                )}
              </b>
            </div>
          ))}
          {detail ? (
            <Link to={'/admin/clients/' + c.id + '#statement'}>Statement &amp; PDF</Link>
          ) : (
            <StatementActions client={c} />
          )}
        </div>
      </div>
      {action >= 0 && (
        <Modal title={list[action] + ' · ' + c.name} close={close}>
          {action < 2 ? (
            <Adjustment id={c.id} withdraw={action === 1} done={close} />
          ) : action === 5 ? (
            <ClientForm c={c} done={close} />
          ) : (
            <Form
              label="Confirm change"
              done={close}
              save={(f) =>
                action === 2
                  ? api.customers.reset(c.id, password(f))
                  : action === 3
                    ? api.customers.lock(c.id, f.reason)
                    : api.customers.save({ ...c, group: f.group })
              }
            >
              {action === 2 ? (
                <>
                  <p>Require a new password at next login. Use demo values only.</p>
                  <Password />
                </>
              ) : action === 3 ? (
                <Field name="reason" label="Reason" />
              ) : (
                <Field label="Group name" name="group" value={c.group} options={d.groups} />
              )}
            </Form>
          )}
        </Modal>
      )}
    </section>
  )
}
function Credentials({ id, close }: { id: string; close: () => void }) {
  const [revealed, reveal] = useState(false)
  const [sample] = useState(() => ({
    password: 'Sample-' + uuidV4().slice(0, 6),
    pin: practiceCode(),
  }))
  return (
    <Modal title="Demo credentials preview" close={close}>
      <p>One-time format preview. The examples below cannot sign you in. No credentials are sent.</p>
      <div className="stack">
        <div className="row">
          <b>User ID</b>
          {id}
        </div>
        <div className="row">
          <b>Password</b>
          {revealed ? sample.password : '••••••••'}
        </div>
        <div className="row">
          <b>PIN</b>
          {revealed ? sample.pin : '••••'}
        </div>
      </div>
      <button aria-pressed={revealed} onClick={() => reveal(!revealed)}>
        {revealed ? 'Hide samples' : 'Reveal samples'}
      </button>
      <small>
        Sign out and use the values you entered in this tab. After a reload, choose a practice password under
        Demo profiles.
      </small>
      <button className="primary" onClick={close}>
        View clients
      </button>
    </Modal>
  )
}
function Customers() {
  const { d } = useApp(),
    [issued, issue] = useState<string>(),
    [tab, set] = useState('Active clients'),
    [q, find] = useState(''),
    [key, update] = useState(0),
    { id } = useParams(),
    nav = useNavigate(),
    path = useLocation().pathname
  if (path.endsWith('/new'))
    return (
      <div className="two">
        <section>
          <h2>Add new client</h2>
          {issued ? (
            <Credentials
              id={issued}
              close={() => {
                issue(undefined)
                nav('/admin/clients')
              }}
            />
          ) : (
            <ClientForm done={issue} />
          )}
        </section>
        <section>
          <h2>Create group</h2>
          <Form
            key={key}
            label="Create group"
            done={() => update(key + 1)}
            save={(f) =>
              api.customers.group({
                name: f.name,
                id: uid('G'),
                holder: f.holder,
                email: f.email,
                mobile: f.mobile,
              })
            }
          >
            <Field name="holder" label="Holder name" />
            <Contact />
            <Field name="name" label="Group name" />
          </Form>
        </section>
      </div>
    )
  if (id) {
    const c = d.clients.find((x) => x.id === id)
    return c ? (
      <>
        <Customer c={c} detail />
        <div id="statement" tabIndex={-1}>
          <Ledger person={c} />
        </div>
      </>
    ) : (
      <Empty />
    )
  }
  const includes = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const rows =
    tab === 'Groups'
      ? d.groups
          .filter((x) => includes(x.name + x.holder))
          .map((g) => (
            <section key={g.id}>
              <h2>{g.name}</h2>
              <p>
                {g.holder} · {g.email} · {g.mobile}
              </p>
              {d.clients.filter((c) => c.group === g.id).length} clients
            </section>
          ))
      : tab === 'Account holders'
        ? d.parties
            .filter((p) => includes(p.name))
            .map((p) => (
              <section key={p.id}>
                <h2>{p.name}</h2>
                <p>
                  {p.id} · {money(balance(d.entries, p.id))}
                </p>
              </section>
            ))
        : d.clients
            .filter((c) => includes(c.name + c.id) && c.locked === (tab === 'Locked clients'))
            .map((c) => <Customer key={c.id} c={c} />)
  return (
    <>
      <div className="row">
        <SearchBox label="Search records" value={q} set={find} />
        <Link className="button primary" to="/admin/clients/new">
          <Plus />
          Add client
        </Link>
      </div>
      <Tabs
        options={['Active clients', 'Locked clients', 'Groups', 'Account holders']}
        value={tab}
        set={set}
      />
      <div className="two">{rows}</div>
      {!rows.length && <Empty />}
    </>
  )
}
function Tokens() {
  const { d } = useApp(),
    [pool, set] = useState(pools[0]),
    [manual, mark] = useState(false),
    [search, find] = useState(''),
    [edit, open] = useState<Partial<Token>>()
  const tabs = useRef<HTMLDivElement>(null)
  const used = 'Used Token'
  const orders = new Map(d.orders.map((o) => [o.id, o]))
  const inPool = (t: Token) => (t.order || t.used ? used : t.pool)
  const rows = d.tokens.filter(
    (t) =>
      inPool(t) === pool &&
      [t.id, t.serial, t.name, t.product, tokenStatus(t), t.order, t.returned ? 'returned' : '']
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  const count = (name: string) => d.tokens.filter((t) => inPool(t) === name).length
  return (
    <>
      <div className="row">
        <SearchBox label="Search tokens" value={search} set={find} />
        <button className="primary" onClick={() => open({})}>
          <Plus />
          New token
        </button>
      </div>
      <div className="tabs token-tabs" ref={tabs}>
        {[pools[0], used, ...pools.slice(1)].map((name) => (
          <button key={name} aria-pressed={pool === name} type="button" onClick={() => set(name)}>
            {name === pools[0] ? 'Saved Token' : name}{' '}
            {(name === pools[0] || name === used) && <span>{count(name)}</span>}
          </button>
        ))}
      </div>
      <section className="inventory">
        <small>
          {pool === pools[0]
            ? 'Open Token pool · Available for demo requests'
            : pool === used
              ? 'Includes in-progress reservations and consumed records.'
              : 'Routed records are outside the Open Token pool.'}
        </small>
        {rows.map((t) => {
          const last = t.events?.at(-1)
          const linked = t.order ? orders.get(t.order) : undefined
          const at =
            last?.at ??
            (t.used
              ? linked?.history.find((e) => e.stage === 'Scanner' || e.stage === 'Delivery')
              : linked?.history.find((e) => e.stage === 'Receipt')
            )?.at
          return (
            <details key={t.id}>
              <summary>
                {t.id} · {t.product} · {t.serial} <Pill>{tokenStatus(t)}</Pill>
                {t.order && <b className="token-order">{t.order}</b>}
                {t.returned && available(t) && (
                  <span>
                    <Star aria-hidden="true" /> Returned from cancelled order
                  </span>
                )}
                {(t.used || t.order) && (
                  <small>
                    {at ? ist(at) : 'Time unavailable'}
                    {last?.actor && ' · ' + last.actor}
                  </small>
                )}
              </summary>
              <div className="stack">
                <dl className="token-details">
                  <div>
                    <dt>Denomination</dt>
                    <dd>{t.denomination}</dd>
                  </div>
                  <div>
                    <dt>Amount (INR)</dt>
                    <dd>{money(t.amount)}</dd>
                  </div>
                  <div>
                    <dt>Fictional name</dt>
                    <dd>{t.name}</dd>
                  </div>
                  <div>
                    <dt>Mobile</dt>
                    <dd>{t.mobile}</dd>
                  </div>
                  <div>
                    <dt>City</dt>
                    <dd>{t.city}</dd>
                  </div>
                  <div>
                    <dt>Remarks</dt>
                    <dd>{t.remarks || '—'}</dd>
                  </div>
                </dl>
                {t.events?.map((e, i) => (
                  <small key={i}>
                    {ist(e.at)} · {e.action} {e.order} {e.actor}
                  </small>
                ))}
                {t.order || t.used ? (
                  <small>Locked to preserve usage history.</small>
                ) : (
                  <button
                    onClick={() => {
                      mark(false)
                      open(t)
                    }}
                  >
                    Edit token
                  </button>
                )}
              </div>
            </details>
          )
        })}
        {!rows.length && <Empty>{search ? 'No matching records.' : 'No tokens in this section.'}</Empty>}
      </section>
      {edit && (
        <Modal title={edit.id ? 'Edit token' : 'New sample token'} close={() => open(undefined)}>
          <Form
            label="Save token"
            done={() => {
              open(undefined)
              requestAnimationFrame(() =>
                tabs.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus(),
              )
            }}
            save={async (f) => {
              const direct = !!f.manual
              if (direct)
                check(
                  confirm(
                    'Mark ' + edit.id + ' as Used by Admin? It will no longer be available for demo orders.',
                  ),
                  'No changes saved.',
                )
              await api.tokens.save(
                {
                  id: edit.id || uid('TK'),
                  version: edit.version,
                  product: f.product,
                  denomination: f.denomination,
                  serial: f.serial,
                  name: f.name,
                  mobile: f.mobile,
                  city: f.city,
                  amount: decimal(f.amount),
                  remarks: f.remarks,
                  pool: f.pool,
                },
                !!edit.id,
                direct,
              )
              find('')
              set(direct ? used : f.pool)
            }}
          >
            <Field
              label="Eligible product"
              name="product"
              options={d.products.filter((x) => x.flow !== 'Quote only').map((x) => x.id)}
              value={edit.product}
            />
            <div className="token-fields">
              <Field label="Denomination" name="denomination" value={edit.denomination} />
              <Field label="Sample serial number" name="serial" hint="DEMO-XYZ" value={edit.serial} />
              <Field label="Fictional name" name="name" value={edit.name} />
              <Field name="mobile" label="Mobile" hint="DEMO-123" value={edit.mobile} />
              <Field name="city" label="City" options={cities} value={edit.city} />
              <Field name="amount" label="Amount (INR)" value={edit.amount ? edit.amount / 100 : ''} />
            </div>
            <Field name="remarks" label="Remarks" value={edit.remarks} />
            {edit.id && (
              <>
                <label>
                  <input
                    type="checkbox"
                    name="manual"
                    disabled={edit.pool !== pools[0]}
                    checked={manual}
                    onChange={(e) => mark(e.target.checked)}
                  />{' '}
                  Directly used by Admin
                </label>
                {edit.pool !== pools[0] && <small>Save to Open Token before marking direct use.</small>}
              </>
            )}
            {edit.id && manual ? (
              <>
                <input type="hidden" name="pool" value={pools[0]} />
                <small>Saving will permanently move this demo record to Used Token.</small>
              </>
            ) : (
              <Field name="pool" label="Routing section" options={pools} value={edit.pool || pools[0]} />
            )}
          </Form>
        </Modal>
      )}
    </>
  )
}
export default function People() {
  return useLocation().pathname.endsWith('tokens') ? <Tokens /> : <Customers />
}
