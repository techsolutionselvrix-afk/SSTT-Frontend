import { useState } from 'react'
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom'
import { Download, FileText, Plus, Star } from 'lucide-react'
import { api, Form, Field, Modal, Tabs, Pill, Empty, useApp, useTask, SearchBox, type Fields } from '../app/ui'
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
function ClientForm({ c, done }: { c?: Person; done: () => void }) {
  const { d } = useApp()
  return (
    <Form
      done={done}
      label={c ? 'Save changes' : 'Create client'}
      save={(f) =>
        api.customers.save(
          {
            id: c?.id || uid('CL'),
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
        )
      }
    >
      <p>Fictional details only. Passwords are temporary and stay in this tab’s memory.</p>
      <Field name="name" label="Username" value={c?.name} />
      {!c && <Password />}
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
function Customers() {
  const { d } = useApp(),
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
          <ClientForm done={() => nav('/admin/clients')} />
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
    [search, find] = useState(''),
    [edit, open] = useState<Partial<Token>>()
  const rows = d.tokens.filter(
    (t) =>
      t.pool === pool && (t.id + t.serial + t.name + t.product).toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <>
      <div className="row">
        <SearchBox label="Search tokens" value={search} set={find} />
        <button className="primary" onClick={() => open({})}>
          <Plus />
          New token
        </button>
      </div>
      <Tabs options={pools} value={pool} set={set} />
      <section>
        {rows.map((t) => (
          <details key={t.id}>
            <summary>
              {t.id} · {t.product} · {t.serial} <Pill>{t.used ? 'Used' : t.order ? 'Reserved' : 'Open'}</Pill>{' '}
              {t.returned && (
                <span>
                  <Star /> Returned from cancelled order
                </span>
              )}
            </summary>
            <p>
              {t.denomination} · {t.name} · {t.mobile} · {t.city} · {money(t.amount)} · {t.remarks} ·{' '}
              {t.order}
            </p>
            {!t.order && <button onClick={() => open(t)}>Edit token</button>}
          </details>
        ))}
        {!rows.length && <Empty />}
      </section>
      {edit && (
        <Modal title={edit.id ? 'Edit token' : 'New sample token'} close={() => open(undefined)}>
          <Form
            label="Save token"
            done={() => open(undefined)}
            save={async (f) => {
              await api.tokens.save(
                {
                  id: edit.id || uid('TK'),
                  returned: edit.returned,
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
              )
              set(f.pool)
            }}
          >
            <Field
              label="Eligible product"
              name="product"
              options={d.products.filter((x) => x.flow !== 'Quote only').map((x) => x.id)}
              value={edit.product}
            />
            <Field label="Denomination" name="denomination" value={edit.denomination} />
            <Field label="Sample serial number" name="serial" hint="DEMO-XYZ" value={edit.serial} />
            <Field label="Fictional name" name="name" value={edit.name} />
            <Field name="mobile" label="Mobile" hint="DEMO-123" value={edit.mobile} />
            <Field name="city" label="City" options={cities} value={edit.city} />
            <Field name="amount" label="Amount (INR)" value={edit.amount ? edit.amount / 100 : ''} />
            <Field name="remarks" label="Remarks" value={edit.remarks} />
            <Field name="pool" label="Routing section" options={pools} value={edit.pool || pools[0]} />
          </Form>
        </Modal>
      )}
    </>
  )
}
export default function People() {
  return useLocation().pathname.endsWith('tokens') ? <Tokens /> : <Customers />
}
