import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { api, useApp, Modal, Tabs, Field, DateField, Filter, Form, Empty, Pill, useTask } from '../app/ui'
import { decimal, check, money, dateLabel, balance, type Person, type Entry } from '../domain/model'
import { statement, pdf } from '../domain/statement'
import { WalletCard, Request, Orders, Detail } from './trade'
export function Adjustment({ id, withdraw, done }: { id: string; withdraw: boolean; done: () => void }) {
  return (
    <Form
      label={withdraw ? 'Confirm debit' : 'Confirm credit'}
      done={done}
      save={(f) => {
        const amount = decimal(f.amount)
        check(confirm('Post ' + money(amount) + ' to ' + id + ' in the demo ledger?'), 'Entry not posted.')
        return api.ledger.post(id, withdraw ? -amount : amount, f.ref, f.note)
      }}
    >
      <p>Fictional funding source · Sawariya Seth</p>
      <Field label="Amount (INR)" name="amount" />
      <Field name="ref" label="Sample reference" />
      <Field name="note" label="Reason" />
    </Form>
  )
}
function Dates({ from, to, set }: { from: string; to: string; set: (a: string, b: string) => void }) {
  return (
    <div className="date-filters">
      <DateField label="From" value={from} set={(v) => set(v, to)} />
      <DateField label="To" value={to} set={(v) => set(from, v)} />
    </div>
  )
}
export const statementStart = '2026-01-01'

export async function downloadStatement(report: ReturnType<typeof statement>, name: string) {
  const bytes = await pdf(report, name),
    link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }))
  link.download = ['SSTT', report.id, report.from, report.to].join('-') + '.pdf'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

export function Ledger({ person }: { person?: Person }) {
  const { d, admin } = useApp(),
    [account, choose] = useState(person?.id || 'COMPANY'),
    [mode, filter] = useState('Date-wise'),
    [range, set] = useState([statementStart, d.settings.day]),
    [modal, show] = useState(''),
    [rev, select] = useState<Entry>(),
    { run, error } = useTask()
  const [from, to] = range,
    parties = [...d.parties, ...d.clients],
    name = parties.find((x) => x.id === account)?.name,
    report = statement(d.entries, account, from, to)
  if (!name)
    return (
      <section>
        <p>Account no longer available.</p>
        <button onClick={() => choose('COMPANY')}>Return to company account</button>
      </section>
    )
  function period(v: string, start: string) {
    filter(v)
    if (v === 'Date-wise') return
    if (!start) return set(['', ''])
    const a = new Date(start + 'T00:00Z'),
      b = new Date(a)
    if (v === 'Week-wise') {
      a.setUTCDate(a.getUTCDate() - ((a.getUTCDay() + 6) % 7))
      b.setTime(+a + 6 * 86400000)
    } else {
      a.setUTCDate(1)
      b.setUTCMonth(b.getUTCMonth() + 1, 0)
    }
    set([a.toISOString().slice(0, 10), b.toISOString().slice(0, 10)])
  }
  return (
    <section>
      <div className="row">
        <h2>{name}</h2>
        {!person && (
          <button onClick={() => show('New party')}>
            <Plus />
            New party
          </button>
        )}
      </div>
      {!person && (
        <div className="line">
          <select aria-label="Ledger account" value={account} onChange={(e) => choose(e.target.value)}>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {account !== 'COMPANY' &&
            ['Debit', 'Credit'].map((x) => (
              <button key={x} onClick={() => show(x)}>
                {x}
              </button>
            ))}
        </div>
      )}
      <Tabs
        value={mode}
        options={['Date-wise', 'Week-wise', 'Month-wise']}
        set={(v) => period(v, d.settings.day)}
      />
      {mode === 'Date-wise' ? (
        <Dates from={from} to={to} set={(a, b) => set([a, b])} />
      ) : (
        <div className="date-filters">
          <DateField label="Period containing" value={from} set={(v) => period(mode, v)} />
          {from && (
            <span>
              {from} – {to}
            </span>
          )}
        </div>
      )}
      {!from || !to || from > to ? (
        <p role="alert">Choose a valid date range.</p>
      ) : (
        <>
          <div className="row">
            <div>
              Opening <b>{money(report.opening)}</b>
            </div>
            <div>
              Closing <b>{money(report.closing)}</b>
            </div>
            <button onClick={() => run(() => downloadStatement(report, name), '')}>
              <Download />
              Download PDF
            </button>
          </div>
          {error}
          {!report.rows.length && <Empty>No entries in this period.</Empty>}
          {report.rows.map((e) => (
            <article className="entry" key={e.id}>
              <div className="grow">
                <b>{e.note}</b>
                <small>
                  {e.id} · {e.ref} · {dateLabel(e.at)}
                </small>
                <Pill>{e.state}</Pill>
              </div>
              {['Debit', 'Credit', 'Balance'].map((x, i) => (
                <div key={x}>
                  <small>{x}</small>
                  <b>
                    {i === 2
                      ? money(e.balance)
                      : (i ? e.credit : e.debit) === account
                        ? money(e.amount)
                        : '—'}
                  </b>
                </div>
              ))}
              {admin && e.state === 'Posted' && <button onClick={() => select(e)}>Reverse</button>}
            </article>
          ))}
        </>
      )}
      {rev && (
        <Modal title={'Reverse ' + rev.id} close={() => select(undefined)}>
          <Form
            save={(f) => api.ledger.reverse(rev.id, f.reason)}
            done={() => select(undefined)}
            label="Confirm reversal"
          >
            <p>Append a balancing entry for {money(rev.amount)}.</p>
            <Field name="reason" label="Reason" />
          </Form>
        </Modal>
      )}
      {modal && (
        <Modal title={modal} close={() => show('')}>
          {modal === 'New party' ? (
            <Form save={(f) => api.ledger.party(f.name)} done={() => show('')}>
              <Field label="Party name" name="name" />
            </Form>
          ) : (
            <Adjustment id={account} withdraw={modal === 'Debit'} done={() => show('')} />
          )}
        </Modal>
      )}
    </section>
  )
}
function Commissions() {
  const { d } = useApp(),
    [view, set] = useState('Group-wise'),
    [key, choose] = useState('All'),
    [product, filter] = useState('All'),
    [[from, to], dates] = useState(['2026-01-01', d.settings.day])
  const group = view === 'Group-wise',
    choices = group ? d.groups : d.parties
  const rows = d.commissions
    .map((r) => ({ ...r, o: d.orders.find((o) => o.id === r.order)! }))
    .filter(
      (r) =>
        from &&
        to &&
        (key === 'All' || (group ? r.group : r.account) === key) &&
        (product === 'All' || r.o.product === product) &&
        r.o.history.at(-1)!.at.slice(0, 10) >= from &&
        r.o.history.at(-1)!.at.slice(0, 10) <= to,
    )
  return (
    <section>
      <h2>Commission statement</h2>
      <p>
        0.05 paise · Calculation pending client confirmation. Entries below are independent fictional
        examples. No automatic payouts.
      </p>
      <Link to="/admin/clients">Edit rate and basis under Edit client details</Link>
      {d.clients
        .filter((c) => key === 'All' || (group ? c.group : c.account) === key)
        .map((c) => (
          <small key={c.id}>
            {c.name} · {c.rate} · {c.basis}
          </small>
        ))}
      <Tabs
        options={['Group-wise', 'Account-wise']}
        value={view}
        set={(v) => {
          set(v)
          choose('All')
        }}
      />
      <div className="line">
        <select value={key} aria-label="Group or account" onChange={(e) => choose(e.target.value)}>
          <option>All</option>
          {choices.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <Filter
          label="Product"
          value={product}
          set={filter}
          options={['All', ...d.products.map((p) => p.id)]}
        />
      </div>
      <Dates from={from} to={to} set={(a, b) => dates([a, b])} />
      {(!from || !to || from > to) && <p role="alert">Choose a valid date range.</p>}
      <h3>Posted samples · {money(rows.reduce((v, r) => v + (r.status === 'Posted' ? r.amount : 0), 0))}</h3>
      {rows.map((r) => (
        <div className="record" key={r.order}>
          <div className="grow">
            <Link to={'/admin/' + (r.o.kind === 'Buy' ? 'sales' : 'purchases') + '/' + r.order}>
              {r.order} · {r.o.product}
            </Link>
            <small>
              {d.groups.find((g) => g.id === r.group)?.name} ·{' '}
              {d.parties.find((a) => a.id === r.account)?.name} · {r.rate} ·{' '}
              {dateLabel(r.o.history.at(-1)!.at)}
            </small>
          </div>
          <b>{r.amount ? money(r.amount) : '—'}</b>
          <Pill>{r.status}</Pill>
        </div>
      ))}
      {!rows.length && <Empty />}
    </section>
  )
}
export default function Finance() {
  const path = useLocation().pathname.split('/')[2],
    { id } = useParams(),
    { d, c } = useApp(),
    [q, set] = useSearchParams()
  if (path === 'accounts')
    return id ? (
      <Detail id={id} />
    ) : (
      <>
        <Ledger />
        <Orders kind="Refill" />
      </>
    )
  if (path === 'commissions') return <Commissions />
  if (path === 'statement') return <Ledger person={c} />
  const pending = d.orders.filter(
    (o) => o.kind === 'Refill' && o.client === c.id && !['Complete', 'Cancelled'].includes(o.stage),
  )
  return (
    <>
      <div className="two">
        <WalletCard />
        <section>
          <h2>Wallet summary</h2>
          <p>Pending refills · {money(pending.reduce((n, o) => n + o.total, 0))}</p>
          <p>Settled balance · {c.hideBalance ? '••••••' : money(balance(d.entries, c.id))}</p>
          <small>Product requests do not post to the wallet.</small>
        </section>
      </div>
      <Orders kind="Refill" />
      {q.has('refill') && (
        <Modal title="Wallet refill" close={() => set({})}>
          <Request kind="Refill" />
        </Modal>
      )}
    </>
  )
}
