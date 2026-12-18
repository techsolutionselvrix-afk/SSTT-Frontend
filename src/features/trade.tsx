import { Rate, StockIndicator } from './availability'
import { RateHistory } from './RateHistory'
import { additionalNotes } from '../domain/addons'
import { useEffect, useState, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Star,
  Eye,
  EyeOff,
  Wallet,
  Headphones,
  Clock3,
  Layers,
  CheckCircle2,
  ChevronRight,
  Plus,
  ArrowUpRight,
  Copy,
  Download,
} from 'lucide-react'
import {
  api,
  Coin,
  useApp,
  useTask,
  visible,
  Empty,
  OrderRow,
  Waves,
  Pill,
  SearchBox,
  DateField,
  Filter,
  Tabs,
  Field,
  Form,
  Modal,
} from '../app/ui'
import {
  balance,
  price,
  money,
  dateLabel,
  number,
  status,
  sides,
  block,
  effective,
  decimal,
  quote,
  uid,
  check,
  company,
  steps,
  reviewer,
  reviewBlock,
  cities,
  proofLabel,
  type Product,
  type Side,
  type Order,
} from '../domain/model'
import type { RequestInput } from '../services/store'
export function WalletCard() {
  const { d, c } = useApp(),
    hide = c.hideBalance,
    { run, error } = useTask()
  return (
    <section className="wallet">
      <Waves />
      <div className="line">
        <Wallet />
        Available demo balance
        <button
          className="icon"
          aria-label={hide ? 'Show balance' : 'Hide balance'}
          onClick={() => run(api.auth.toggleBalance, '')}
        >
          {hide ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {error}
      <strong>{hide ? '••••••' : money(balance(d.entries, c.id))}</strong>
      <div className="line">
        {block(d.settings, c) ? (
          <button className="gold" disabled>
            Refill paused
          </button>
        ) : (
          <Link className="button gold" to="/client/wallet?refill=1">
            <Plus />
            Refill wallet
          </Link>
        )}
        <Link className="button clear" to="/client/statement">
          Statement
          <ArrowUpRight />
        </Link>
      </div>
    </section>
  )
}
function Home() {
  const { d, c } = useApp(),
    orders = d.orders.filter((o) => o.client === c.id)
  return (
    <>
      <div className="two">
        <WalletCard />
        <section>
          <div className="row">
            <h2>Transaction summary</h2>
            <Link to="/client/transactions">
              View all <ArrowRight />
            </Link>
          </div>
          <div className="stats">
            {[Clock3, Layers, CheckCircle2].map((Icon, i) => {
              const label = ['Pending', 'Unsettled', 'Completed'][i]
              return (
                <Link to={'/client/transactions?status=' + label} key={label}>
                  <Icon />
                  <strong>{orders.filter((o) => status(o) === label).length}</strong>
                  <small>{label}</small>
                </Link>
              )
            })}
          </div>
        </section>
      </div>
      <div className="two lower">
        <section>
          <div className="row">
            <h2>Product rates</h2>
            <Link to="/client/products">
              All products <ArrowRight />
            </Link>
          </div>
          <Board compact />
        </section>
        <section>
          <div className="row">
            <h2>Recent activity</h2>
            <Link to="/client/transactions">
              View all <ArrowRight />
            </Link>
          </div>
          {orders.slice(0, 5).map((o) => (
            <OrderRow key={o.id} o={o} />
          ))}
          {!orders.length && (
            <Empty>
              <Link to="/client/products">Explore products</Link>
            </Empty>
          )}
        </section>
      </div>
      <div className="row">
        <Link to="/client/support">
          <Headphones />
          Get support
        </Link>
        <Link to="/client/transfers">
          Domestic transfers <ArrowRight />
        </Link>
      </div>
    </>
  )
}
function StarButton({ id }: { id: string }) {
  const { c } = useApp(),
    { run, error } = useTask(),
    pinned = c.stars.includes(id)
  return (
    <>
      <button
        className={'icon star ' + (pinned ? 'on' : '')}
        aria-label={(pinned ? 'Unpin ' : 'Pin ') + id}
        aria-pressed={pinned}
        onClick={() =>
          run(() => api.catalog.star(id), pinned ? 'Removed from favourites' : 'Pinned to favourites')
        }
      >
        <Star />
      </button>
      {error}
    </>
  )
}
function Board({ compact = false }: { compact?: boolean }) {
  const { c, d } = useApp(),
    [search, set] = useState(''),
    list = visible(d.products, c).filter((p) => (p.name + p.id).toLowerCase().includes(search.toLowerCase()))
  return (
    <>
      {!compact && <SearchBox value={search} set={set} label="Search products" />}
      {!c.stars.length && <small>Use a star to pin your favourite products.</small>}
      {!list.length && <Empty />}
      {['Pinned', 'All other products'].map((heading, i) => {
        const rows = list.filter((p) => c.stars.includes(p.id) === !i)
        return rows.length ? (
          <div key={heading}>
            <div className="rates head">
              <span>{i ? 'Products' : 'Pinned'}</span>
              <span>Buy</span>
              <span>Sell</span>
            </div>
            {rows.map((p) => (
              <div className="boardrow" key={p.id}>
                <StarButton id={p.id} />
                <Link to={'/client/products/' + p.id} className="rates">
                  <div className="line">
                    <Coin id={p.id} />
                    <div>
                      <b>{p.id}</b>
                      <small>{p.name}</small>
                    </div>
                  </div>
                  {sides.map((side) => (
                    <Rate key={side} p={p} value={p[side].base} />
                  ))}
                  <ChevronRight />
                  <span className="board-stock">
                    <StockIndicator stock={p.stock} />
                    {(p.reviewRequired || p.state === 'Suspended') && (
                      <span className="suspension">
                        {p.state === 'Suspended' ? 'Rate suspended' : 'Review required'}
                      </span>
                    )}
                  </span>
                </Link>
                {!compact && (
                  <div className="sub">
                    <small>
                      {block(d.settings, c) || p.flow} · INR per {p.unit} · {dateLabel(p.at)}
                    </small>
                    <details>
                      <summary>View slabs</summary>
                      <Slabs p={p} />
                    </details>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : null
      })}
      <small>Sample base rates · INR per unit</small>
    </>
  )
}
export function Slabs({ p }: { p: Product }) {
  return (
    <div className="slabs">
      {sides.map((side) => (
        <div key={side}>
          <h3>
            {side} · {p.unit}
          </h3>
          {p[side].slabs.map((r, i) => (
            <div key={i} className="row">
              <span>
                {number(r.min)}
                {r.max === null ? '+' : ' – ' + number(r.max)}
              </span>
              {r.enabled ? <Rate p={p} value={effective(p[side], r)} /> : <b>Disabled</b>}
            </div>
          ))}
          {!p[side].slabs.length && (
            <div className="row">
              <span>Base</span>
              <Rate p={p} value={p[side].base} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
function ProductNote({ text, terms = false }: { text: string; terms?: boolean }) {
  return (
    <p>
      {terms && (
        <>
          <b>Proposed settlement terms — demonstration only</b>
          <br />
        </>
      )}
      {text}
    </p>
  )
}
function ProductView({ p }: { p: Product }) {
  const [side, set] = useState<Side>('Buy')
  return (
    <>
      <Link to="/client/products">← All products</Link>
      <section>
        <div className="line">
          <Coin id={p.id} />
          <h2>
            {p.id} · {p.name}
          </h2>
          <StarButton id={p.id} />
          <Pill>{p.state}</Pill>
        </div>
        <p>
          INR per {p.unit} · {dateLabel(p.at)}
        </p>
        <div className="pair product-sides">
          {sides.map((x) => (
            <button key={x} aria-pressed={side === x} onClick={() => set(x)}>
              {x} <Rate p={p} value={p[x].base} />
            </button>
          ))}
        </div>
        <div className="line">
          <StockIndicator stock={p.stock} />
          {p.state === 'Suspended' && <span className="suspension">Rate suspended</span>}
          {p.reviewRequired && <small>Pending admin review</small>}
        </div>
        <ProductNote text={p.note} />
      </section>
      <div className="two">
        <section>
          {p.flow === 'Quote only' || !p[side].direct ? (
            <>
              <h2>Quote only</h2>
              <p>Direct requests are unavailable for this side.</p>
              <Link to="/client/support">
                Contact support <ArrowRight />
              </Link>
            </>
          ) : (
            <Request key={side} kind={side} p={p} />
          )}
        </section>
        <section>
          <h2>Rate slabs</h2>
          <Slabs p={p} />
        </section>
      </div>
      {additionalNotes[p.id] && (
        <section>
          <ProductNote text={additionalNotes[p.id]} terms />
        </section>
      )}
    </>
  )
}
export function Request({ kind, p }: { kind: Order['kind']; p?: Product }) {
  const { d, c } = useApp(),
    nav = useNavigate(),
    [preview, set] = useState<{ r: RequestInput; rate: number; total: number }>(),
    [weight, w] = useState(false)
  const unavailable = block(d.settings, c, p, kind === 'Buy' || kind === 'Sell' ? kind : undefined),
    dom = kind === 'Domestic',
    review = dom || p?.flow === 'Review'
  const stale = preview && preview.r.revision !== (p?.revision ?? 0)
  return (
    <>
      <h2>
        {kind} {p?.id || 'request'}
      </h2>
      {unavailable && <p>{unavailable}</p>}
      <Form
        label="Review request"
        disabled={!!unavailable}
        success=""
        save={(f) => {
          const quantity = decimal(f.quantity, p ? 0 : 2)
          const r = {
            id: uid('SSTT'),
            quantity,
            kind,
            product: p?.id || '',
            revision: p?.revision ?? 0,
            city: f.city,
            to: f.to,
            preference: f.preference,
            weight,
          }
          if (dom) check(f.city !== f.to, 'Choose different cities.')
          set({ r, ...(p ? quote(p, kind as Side, quantity) : { rate: 0, total: weight ? 0 : quantity }) })
        }}
      >
        {dom && (
          <Tabs
            options={['INR amount', 'Weight (kg)']}
            value={weight ? 'Weight (kg)' : 'INR amount'}
            set={(v) => w(v.startsWith('Weight'))}
          />
        )}
        <Field
          key={weight ? 'kg' : 'quantity'}
          name="quantity"
          label={p ? 'Quantity (' + p.unit + ')' : weight ? 'Weight (kg)' : 'Amount (INR)'}
        />
        {review && (
          <>
            <Field label={dom ? 'From city' : 'City'} name="city" options={cities} />
            {dom ? (
              <Field label="To city" name="to" options={cities} />
            ) : (
              <Field
                label="Proposed settlement preference"
                options={['Wallet review', 'Cash review only', 'Discuss with support']}
                name="preference"
              />
            )}
            <Link to="/client/support">City missing? Contact support</Link>
          </>
        )}
        <small>Review only. Execution requires separate compliance and backend approval.</small>
      </Form>
      {preview && (
        <Modal title="Review request" close={() => set(undefined)}>
          <Form
            label="Submit demo request"
            disabled={!!unavailable || !!stale}
            success="Demo request submitted"
            save={async () => nav('/client/transactions/' + (await api.orders.submit(preview.r)))}
          >
            {stale && <p role="alert">Quote changed. Close and review again.</p>}
            {unavailable}
            <b>
              {kind} {p?.id} ·{' '}
              {p
                ? number(preview.r.quantity) +
                  ' × ' +
                  (stale ? 'previous quote' : price(preview.rate, p.precision))
                : weight
                  ? number(preview.r.quantity / 100, 2) + ' kg'
                  : 'INR'}
            </b>
            {review && (
              <span>
                {preview.r.city} · {preview.r.to || preview.r.preference}
              </span>
            )}
            <h2>{preview.total ? money(preview.total) : 'Quote pending'}</h2>
            <p>
              {p?.note}{' '}
              {review ? 'Next, an administrator reviews the request.' : 'Next, add a sample receipt.'}
            </p>
          </Form>
        </Modal>
      )}
    </>
  )
}
export function Orders({ kind }: { kind?: Order['kind'] }) {
  const { admin, c, d } = useApp(),
    [params, set] = useSearchParams(),
    [search, find] = useState(''),
    [product, filter] = useState('All products'),
    [day, date] = useState('')
  const titles = { Buy: 'sales', Sell: 'purchases', Domestic: 'transfers', Refill: 'refills' }
  const requested = params.get('status') || 'All',
    stage = ['Pending', 'Unsettled', 'Completed', 'Cancelled'].includes(requested) ? requested : 'All',
    orders = d.orders.filter(
      (o) =>
        (admin || o.client === c.id) &&
        (!kind || o.kind === kind) &&
        (product === 'All products' || o.product === product) &&
        (!day || o.history[0].at.startsWith(day)) &&
        (o.id + o.client + d.clients.find((x) => x.id === o.client)?.name)
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
  const rows = orders.filter((o) => stage === 'All' || status(o) === stage)
  return (
    <section>
      <div className="row">
        <h2>
          {kind && admin ? stage + ' ' + titles[kind] : 'Activity'} · {rows.length}
        </h2>
        <SearchBox label="Search ID or client" value={search} set={find} />
      </div>
      <Tabs
        value={stage}
        set={(v) => set({ status: v })}
        options={['All', 'Pending', 'Unsettled', 'Completed', 'Cancelled']}
      />
      <div className="date-filters">
        {!['Domestic', 'Refill'].includes(kind || '') && (
          <label>
            Product
            <Filter
              value={product}
              set={filter}
              options={[
                'All products',
                ...d.products.filter((p) => admin || p.state !== 'Draft').map((x) => x.id),
              ]}
              label="Product"
            />
          </label>
        )}
        <DateField label="Request date" value={day} set={date} clearable />
      </div>
      {rows.map((o) => (
        <div key={o.id}>
          <OrderRow o={o} />
          {admin && <small>{steps[o.stage]}</small>}
        </div>
      ))}
      {!rows.length && <Empty />}
    </section>
  )
}
function Evidence({ set, ready }: { set: (s: string) => void; ready: boolean }) {
  const [url, show] = useState(''),
    mounted = useRef(true),
    { run, error, busy } = useTask()
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  return (
    <>
      <p>{proofLabel}</p>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          run(() => {
            show('')
            set('Sample')
          }, '')
        }
      >
        Use sample file
      </button>
      {['Gallery', 'Camera'].map((v, i) => (
        <label key={v}>
          {v} · local test image only
          <input
            type="file"
            disabled={busy}
            capture={i ? 'environment' : undefined}
            accept="image/jpeg,image/png"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              set('')
              show('')
              if (file)
                run(async () => {
                  check(
                    ['image/jpeg', 'image/png'].includes(file.type) && file.size <= 2_000_000,
                    'Use JPEG or PNG up to 2 MB.',
                  )
                  const bitmap = await createImageBitmap(file)
                  bitmap.close()
                  if (!mounted.current) return
                  show(URL.createObjectURL(file))
                  set('Sample')
                }, '')
            }}
          />
        </label>
      ))}
      {error}
      {ready && (
        <div className="empty">
          {url ? <img src={url} alt="Temporary preview" /> : 'Sample document · SSTT'}
          <p>Only the sample checkpoint is recorded.</p>
          <button
            type="button"
            onClick={() => {
              set('')
              show('')
            }}
          >
            Delete and retry
          </button>
        </div>
      )}
    </>
  )
}
export function Detail({ id }: { id: string }) {
  const { d, c, admin } = useApp(),
    [input, set] = useState(''),
    [modal, open] = useState(''),
    { run, error } = useTask()
  const reference = useRef<HTMLSpanElement>(null)
  const o = d.orders.find((x) => x.id === id && (admin || x.client === c.id))
  if (!o) return <Empty>Request unavailable.</Empty>
  const { stage, token } = o,
    unavailable = reviewBlock(d, o),
    active = !['Complete', 'Cancelled'].includes(stage),
    can = active && (admin ? 'admin' : 'client') === reviewer(stage)
  const label = admin ? company[o.kind] : o.kind
  return (
    <div className="two">
      <section>
        <div className="row">
          <h2>
            {label} · {id}
          </h2>
          <Pill>{status(o)}</Pill>
        </div>
        <strong className="detail-total">{o.total ? money(o.total) : number(o.quantity, 2) + ' kg'}</strong>
        <p>
          {o.client} · {number(o.quantity, o.rate ? 0 : 2)} {o.unit}{' '}
          {o.rate > 0 ? '× ' + price(o.rate, o.precision) : ''} {o.context}
        </p>
        {o.note && (
          <p>
            Admin note · {o.note} · Sample charge {money(o.charge ?? 0)}
          </p>
        )}
        {token && (
          <div className="stack">
            <div className="line">
              <span>
                Sample reference · <span ref={reference}>{token}</span>
              </span>
              <button
                className="icon"
                aria-label="Copy reference"
                onClick={() =>
                  run(async () => {
                    try {
                      if (navigator.clipboard?.writeText) return await navigator.clipboard.writeText(token)
                    } catch {
                      // Permission denied. Keep the sample reference available for manual copying.
                    }
                    if (reference.current) window.getSelection()?.selectAllChildren(reference.current)
                    throw new Error(
                      'Automatic copying is unavailable. Select the sample reference and choose Copy.',
                    )
                  }, 'Reference copied')
                }
              >
                <Copy />
              </button>
            </div>
            <small>{proofLabel}</small>
            <div className="line">
              <a
                download={id + '.txt'}
                href={
                  'data:text/plain;charset=utf-8,' +
                  encodeURIComponent(
                    proofLabel + '\n' + id + ' · ' + token + '\n' + o.history.map((h) => h.text).join('\n'),
                  )
                }
              >
                <Download />
                Sample record
              </a>
              <button onClick={() => open('Share preview')}>Share preview</button>
            </div>
          </div>
        )}
        {o.history.some((h) => h.stage === 'Match' || h.stage === 'Acknowledge') && (
          <details>
            <summary>View sample receipt</summary>
            <div className="empty">
              SSTT · Receipt fixture · {id}
              <p>{proofLabel}</p>
            </div>
          </details>
        )}
        {stage === 'Complete' && o.flow !== 'Wallet' && (
          <details>
            <summary>View sample delivery record</summary>
            <div className="empty">
              SSTT · Delivery fixture · {id}
              <p>{proofLabel}</p>
            </div>
          </details>
        )}
        <h3>Timeline</h3>
        {o.history.map((e, i) => (
          <div key={i} className="timeline">
            {e.text}
            <small>{dateLabel(e.at)}</small>
          </div>
        ))}
        {error}
      </section>
      <section>
        <h2>{steps[stage]}</h2>
        <p>Fictional review only. No payment or delivery takes place.</p>
        {unavailable && <p role="alert">{unavailable}</p>}
        {can && (
          <Form
            key={stage}
            label={
              stage === 'Agreement'
                ? 'Agree to sample quote'
                : stage === 'Quote'
                  ? 'Send review quote'
                  : stage === 'Scanner'
                    ? 'Submit sample result'
                    : stage === 'Receipt'
                      ? 'Submit sample receipt'
                      : 'Confirm review'
            }
            disabled={
              !!unavailable ||
              (['Receipt', 'Delivery'].includes(stage) && input !== 'Sample') ||
              (stage === 'Scanner' && input !== 'Match')
            }
            save={async (f) => {
              if (admin && stage !== 'Quote')
                check(confirm('Confirm this simulated review step?'), 'Review unchanged.')
              await api.orders.advance(
                id,
                stage,
                stage === 'Quote' ? f.note : stage === 'Agreement' ? 'Agree' : input || 'Confirm',
                stage === 'Quote' ? (/^0(?:\.0{1,2})?$/.test(f.charge) ? 0 : decimal(f.charge)) : undefined,
              )
              set('')
            }}
          >
            {stage === 'Quote' && (
              <>
                <Field label="Quote and remarks" name="note" />
                <Field label="Sample charge (INR)" name="charge" />
              </>
            )}
            {['Receipt', 'Delivery'].includes(stage) && <Evidence ready={input === 'Sample'} set={set} />}
            {stage === 'Scanner' && (
              <>
                <p>Sample QR / address outcome · No decoding or verification.</p>
                <small>{proofLabel}</small>
                <Filter
                  label="Result"
                  value={input || 'Choose result'}
                  set={set}
                  options={['Choose result', 'Mismatch', 'Unsupported QR', 'Match']}
                />
                {input && input !== 'Match' && (
                  <span role="alert">{input} · Retry with a matching fixture.</span>
                )}
              </>
            )}
          </Form>
        )}
        {stage === 'Agreement' && !admin && (
          <details>
            <summary>Ask for a revised quote</summary>
            <Form
              label="Return to admin review"
              success="Question added to request"
              save={(f) => api.orders.askForReview(id, f.question)}
            >
              <Field name="question" label="Question about this quote" />
            </Form>
          </details>
        )}
        {admin && active && (
          <button className="danger" onClick={() => open('Cancel request')}>
            Cancel request
          </button>
        )}
      </section>
      {modal && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Share preview' ? (
            <p>
              SSTT · {id} · {token}. External sharing requires approval.
            </p>
          ) : (
            <Form
              label="Confirm cancellation"
              save={(f) => api.orders.cancel(id, f.reason)}
              done={() => open('')}
            >
              <Field name="reason" label="Cancellation reason" />
            </Form>
          )}
        </Modal>
      )}
    </div>
  )
}
export default function Trade() {
  const { id } = useParams(),
    { d, admin } = useApp(),
    root = useLocation().pathname.split('/')[2]
  if (root === 'home') return <Home />
  if (root === 'products') {
    const p = d.products.find((p) => !p.deleted && p.id === id && p.state !== 'Draft')
    return id ? (
      p ? (
        <ProductView key={p.id} p={p} />
      ) : (
        <Empty>
          Product unavailable. <Link to="/client/products">All products</Link>
        </Empty>
      )
    ) : (
      <>
        <RateHistory />
        <section>
          <Board />
        </section>
      </>
    )
  }
  if (id) return <Detail id={id} />
  if (root === 'transfers' && !admin)
    return (
      <div className="two">
        <section>
          <Request kind="Domestic" />
        </section>
        <Orders kind="Domestic" />
      </div>
    )
  return (
    <Orders
      kind={
        root === 'sales'
          ? 'Buy'
          : root === 'purchases'
            ? 'Sell'
            : root === 'transfers'
              ? 'Domestic'
              : undefined
      }
    />
  )
}
