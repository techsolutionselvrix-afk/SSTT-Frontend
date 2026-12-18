import { useRef, useState } from 'react'
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom'
import { Download, FileText, Plus, Star } from 'lucide-react'
import { api, Form, Field, Modal, Tabs, Pill, Empty, useApp, useTask, SearchBox } from '../app/ui'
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
import { DeleteItem } from './TrashBin'
import { pendingAssignments } from '../domain/trash'
import { tokenStatus, ist } from '../domain/addons'
import { generateDemoCredentials } from '../services/demoAuth'
import { credentialIssues, passwordHint, nameIssue, mobileIssue, emailIssue } from '../domain/credentials'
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
type Issued = { id: string; password?: string; pin?: string }
function Password() {
  return (
    <>
      <Field name="password" label="Temporary demo password" type="password" description={passwordHint} />
      <Field name="confirm" label="Confirm password" type="password" />
    </>
  )
}
function Contact({ c }: { c?: { mobile: string; email: string } }) {
  return (
    <>
      <Field label="Email" name="email" hint="demo@example.invalid" value={c?.email} />
      <Field label="Mobile" name="mobile" hint="DEMO-123" value={c?.mobile} />
    </>
  )
}
function ClientForm({ c, done }: { c?: Person; done: (result: Issued) => void }) {
  const { d } = useApp()
  const generated = useRef<ReturnType<typeof generateDemoCredentials> | null>(null)
  const [version, reset] = useState(0)
  const { run, error } = useTask()
  function generate(form: HTMLFormElement) {
    const inputs = ['password', 'confirm', 'pin'].map(
      (name) => form.elements.namedItem(name) as HTMLInputElement,
    )
    if (
      inputs.some((input) => input.value) &&
      !confirm('Replace the password, confirmation and PIN with generated demo values?')
    )
      return
    const values = generateDemoCredentials()
    generated.current = values
    inputs[0].value = inputs[1].value = values.password
    inputs[2].value = values.pin
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
  }
  return (
    <Form
      key={version}
      validate={(f) => ({
        ...credentialIssues(f),
        name: nameIssue(f.name, d.clients, c?.id),
        email: emailIssue(f.email),
        mobile: mobileIssue(f.mobile),
        group: f.group ? '' : 'Choose a group.',
        account: f.account ? '' : 'Choose a commission account.',
        referrer: f.referrer ? '' : 'Choose a referrer.',
      })}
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
          c ? undefined : f.password,
          c ? undefined : f.pin,
        )
        const sample = generated.current
        generated.current = null
        done({
          id,
          password: sample && sample.password === f.password ? sample.password : undefined,
          pin: sample && sample.pin === f.pin ? sample.pin : undefined,
        })
      }}
    >
      <p>
        {c
          ? 'Use fictional details only.'
          : 'Use fictional details only. The user ID is assigned on save. Passwords and PINs stay in this tab until reload.'}
      </p>
      <Field name="name" label="Username" value={c?.name} />
      {!c && (
        <>
          <div className="credential-tools">
            <button
              type="button"
              onClick={(e) => {
                const form = e.currentTarget.form!
                void run(() => generate(form), '')
              }}
            >
              Generate demo credentials
            </button>
            <button
              type="button"
              className="text"
              onClick={() => {
                generated.current = null
                reset((v) => v + 1)
              }}
            >
              Reset form
            </button>
          </div>
          {error}
          <Password />
          <Field name="pin" label="4-digit PIN" type="pin" />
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
              validate={action === 2 ? credentialIssues : undefined}
              done={close}
              save={(f) =>
                action === 2
                  ? api.customers.reset(c.id, f.password)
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
function CreateClient() {
  const [issued, issue] = useState<Issued>()
  const [revealed, reveal] = useState(false)
  const nav = useNavigate()
  if (!issued) return <ClientForm done={issue} />
  function close() {
    issue(undefined)
    reveal(false)
    nav('/admin/clients')
  }
  const generated = !!(issued.password || issued.pin)
  return (
    <Modal title="Demo credentials preview" close={close}>
      <p>Client created. Sign in with the user ID and temporary password in this tab.</p>
      <dl className="issued-credentials">
        <div>
          <dt>User ID</dt>
          <dd>{issued.id}</dd>
        </div>
        <div>
          <dt>Password</dt>
          <dd>{(revealed && issued.password) || '••••••••'}</dd>
        </div>
        <div>
          <dt>PIN</dt>
          <dd>{(revealed && issued.pin) || '••••'}</dd>
        </div>
      </dl>
      {generated && (
        <button aria-pressed={revealed} onClick={() => reveal(!revealed)}>
          {revealed ? 'Hide demo credentials' : 'Reveal demo credentials'}
        </button>
      )}
      <small>
        {generated
          ? 'Only generated values can be revealed here.'
          : 'Use the password and PIN you entered. They stay masked here.'}{' '}
        After a reload, use First login &amp; other profiles for a practice password. Nothing is sent.
      </small>
      <button className="primary" onClick={close}>
        View clients
      </button>
    </Modal>
  )
}
function Customers() {
  const { d } = useApp(),
    [tab, set] = useState('Active clients'),
    [q, find] = useState(''),
    [key, update] = useState(0),
    { id } = useParams(),
    path = useLocation().pathname
  if (path.endsWith('/new'))
    return (
      <div className="two">
        <section>
          <h2>Add new client</h2>
          <CreateClient />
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
  const pendingToken = pendingAssignments(d)
  const active = d.tokens.filter((t) => !t.deleted)
  const rows = active.filter(
    (t) =>
      inPool(t) === pool &&
      [t.id, t.serial, t.name, t.product, tokenStatus(t), t.order, t.returned ? 'returned' : '']
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  const count = (name: string) => active.filter((t) => inPool(t) === name).length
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
            ? 'Open Token pool · Returned references cannot be assigned again.'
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
            <details key={t.id + ':' + t.version}>
              <summary>
                {t.id} · {t.product} · {t.serial} <Pill>{tokenStatus(t)}</Pill>
                {t.order && <b className="token-order">{t.order}</b>}
                {t.returned && !t.used && !t.order && (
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
                {t.order || t.used || t.returned ? (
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
                {(pool === pools[0] || pool === used) &&
                  (pendingToken(t) ? (
                    <small>Protected while the request is pending.</small>
                  ) : (
                    <DeleteItem
                      item={{
                        kind: t.used ? 'Used Token' : 'Saved Token',
                        id: t.id,
                        version: t.version ?? 0,
                      }}
                      name={t.id}
                    />
                  ))}
              </div>
            </details>
          )
        })}
        {!rows.length && <Empty>{search ? 'No matching records.' : 'No tokens in this section.'}</Empty>}
      </section>
      {edit &&
        (edit.id && d.tokens.find((t) => t.id === edit.id)?.deleted ? (
          <Modal title="Token unavailable" close={() => open(undefined)}>
            This token moved to the Trash Bin.
          </Modal>
        ) : (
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
                      'Mark ' +
                        edit.id +
                        ' as Used by Admin? It will no longer be available for demo orders.',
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
                options={d.products.filter((x) => !x.deleted && x.flow !== 'Quote only').map((x) => x.id)}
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
        ))}
    </>
  )
}
export default function People() {
  return useLocation().pathname.endsWith('tokens') ? <Tokens /> : <Customers />
}
