import { uuidV4 } from '../domain/uuid'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Plus, Trash2, ArrowRight } from 'lucide-react'
import {
  api,
  Form,
  Field,
  Filter,
  SearchBox,
  Empty,
  Modal,
  OrderRow,
  Pill,
  useApp,
  useTask,
  type Fields,
} from '../app/ui'
import {
  sides,
  decimal,
  price,
  dateLabel,
  status,
  steps,
  reviewer,
  unread,
  validate,
  type Product,
  type Slab,
  type Side,
} from '../domain/model'
import { StockControl, StockIndicator } from './availability'
import { DeleteItem } from './TrashBin'
import { RateHistory } from './RateHistory'
import { Slabs } from './trade'
const blank = { base: 100, robot: true, direct: true, slabs: [] }
const draft: Product = {
  name: '',
  id: '',
  unit: '',
  flow: 'Standard',
  Buy: blank,
  Sell: blank,
  note: '',
  at: '',
  revision: 0,
  precision: 2,
  state: 'Draft',
  stock: 'In stock',
}
function Overview() {
  const { d } = useApp()
  const active = d.products.filter((p) => !p.deleted)
  const queue = d.orders.filter((o) => reviewer(o.stage) === 'admin')
  const published = d.notices.filter((n) => n.published).length
  return (
    <>
      <div className="metrics">
        {[
          ['Live products', active.filter((p) => !p.reviewRequired && p.state === 'Live').length, 'rates'],
          ['Suspended', active.filter((p) => p.state === 'Suspended').length, 'products'],
          ['Clients / groups', d.clients.length + ' / ' + d.groups.length, 'clients'],
          [
            'Unread support',
            d.clients.reduce((v, c) => v + unread(d.messages.filter((m) => m.client === c.id)), 0),
            'support',
          ],
        ].map(([title, v, path]) => (
          <Link key={title} to={'/admin/' + path}>
            <small>{title}</small>
            <strong>{v}</strong>
          </Link>
        ))}
      </div>
      <div className="two">
        <section>
          <h2>Review queue · {queue.length}</h2>
          {queue.map((o) => (
            <div key={o.id}>
              <OrderRow o={o} />
              <small>{steps[o.stage]}</small>
            </div>
          ))}
          {!queue.length && <Empty>All caught up.</Empty>}
        </section>
        <section>
          <div className="row">
            <h2>Rate updates</h2>
            <Link to="/admin/rates">
              Update rates <ArrowRight />
            </Link>
          </div>
          {active
            .sort((a, b) => b.at.localeCompare(a.at))
            .map((p) => (
              <div className="record" key={p.id}>
                <b>{p.id}</b>
                <small className="grow">{dateLabel(p.at)}</small>
                <Pill>{p.reviewRequired ? 'Review' : p.state}</Pill>
              </div>
            ))}
          <Link to="/admin/notices">
            {published} published {published === 1 ? 'notice' : 'notices'} <ArrowRight />
          </Link>
        </section>
      </div>
      <section>
        <h2>Recent activity</h2>
        <div className="line">
          {['Pending', 'Unsettled', 'Completed', 'Cancelled'].map((x) => (
            <Pill key={x}>{x + ' · ' + d.orders.filter((o) => status(o) === x).length}</Pill>
          ))}
        </div>
        {d.orders.slice(0, 5).map((o) => (
          <OrderRow key={o.id} o={o} />
        ))}
      </section>
    </>
  )
}
const fmt = (x: number, p: Product) => (x / 10 ** p.precision).toFixed(p.precision)
function Editor({ p, close }: { p: Product; close: () => void }) {
  const [rows, set] = useState({ Buy: p.Buy.slabs, Sell: p.Sell.slabs }),
    [stock, setStock] = useState(p.stock),
    [preview, show] = useState<Product>()
  function read(f: Fields) {
    const next = {
      ...p,
      stock,
      name: f.name,
      id: f.code,
      unit: f.unit,
      note: f.note,
      flow: f.flow as Product['flow'],
      precision: Number(f.precision),
    }
    for (const side of sides) {
      const robot = !!f[side + 'robot']
      next[side] = {
        base: decimal(f[side], next.precision),
        direct: !!f[side + 'direct'],
        robot,
        slabs: rows[side].map((_, i) => {
          const k = side + i
          return {
            min: decimal(f[k + 'min'], 0),
            max: f[k + 'max'] ? decimal(f[k + 'max'], 0) : null,
            enabled: !!f[k + 'enabled'],
            value: decimal(f[k + 'value'], next.precision, robot),
          }
        }),
      }
    }
    validate(next)
    show(next)
  }
  function update(side: Side, list: Slab[]) {
    set({ ...rows, [side]: list })
    show(undefined)
  }
  const { run, error } = useTask()
  return (
    <Modal title={p.id ? 'Edit ' + p.id : 'New product'} close={close}>
      <div onChange={() => show(undefined)}>
        <Form save={read} success="" label="Preview changes">
          <div className="pair">
            {p.id ? (
              <input type="hidden" name="code" value={p.id} />
            ) : (
              <Field name="code" label="Identifier" hint="ABC" />
            )}
            <Field name="name" label="Product name" value={p.name} />
            <Field label="Currency / unit" name="unit" value={p.unit} />
            <Field name="precision" label="Rate decimals" value={p.precision} options={['2', '3', '4']} />
            <Field
              name="flow"
              label="Workflow"
              value={p.flow}
              options={['Standard', 'Review', 'Quote only']}
            />
          </div>
          <StockControl
            p={{ ...p, stock }}
            onSelect={(v) => {
              setStock(v)
              show(undefined)
            }}
          />
          <label>
            Product note
            <textarea name="note" rows={2} maxLength={240} defaultValue={p.note} />
          </label>
          {sides.map((side) => (
            <fieldset key={side}>
              <legend>{side}</legend>
              <Field name={side} label="Base rate (INR)" value={fmt(p[side].base, p)} />
              <label>
                <input type="checkbox" name={side + 'direct'} defaultChecked={p[side].direct} /> Direct
                requests
              </label>
              <label>
                <input type="checkbox" name={side + 'robot'} defaultChecked={p[side].robot} /> Robot · add
                signed offset to base
              </label>
              <small>With robot off, enter a fixed rate. Leave maximum blank for no limit.</small>
              {rows[side].map((r, i) => {
                const k = side + i
                return (
                  <div key={keyFor(r)} className="slabedit">
                    <Field name={k + 'min'} label="Min" value={r.min || ''} />
                    <Field name={k + 'max'} label="Max" optional value={r.max ?? ''} />
                    <Field name={k + 'value'} label="Offset / fixed" value={fmt(r.value, p)} />
                    <label>
                      <input name={k + 'enabled'} type="checkbox" defaultChecked={r.enabled} /> On
                    </label>
                    <button
                      type="button"
                      aria-label="Remove slab"
                      className="icon"
                      onClick={() =>
                        update(
                          side,
                          rows[side].filter((x) => x !== r),
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                )
              })}
              <button
                type="button"
                onClick={() => update(side, [...rows[side], { min: 0, max: null, value: 0, enabled: true }])}
              >
                <Plus />
                Add slab
              </button>
            </fieldset>
          ))}
        </Form>
      </div>
      {preview && (
        <div className="stack">
          <h3>
            {preview.id} · {preview.name}
          </h3>
          <StockIndicator stock={preview.stock} />
          <Slabs p={preview} />
          {error}
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api.catalog.save(preview)
                close()
              })
            }
          >
            {preview.state === 'Draft' ? 'Save draft' : 'Confirm changes'}
          </button>
        </div>
      )}
    </Modal>
  )
}
const keys = new WeakMap<Slab, string>()
function keyFor(r: Slab) {
  if (!keys.has(r)) keys.set(r, uuidV4())
  return keys.get(r)
}
function Rates({ p, quick, edit }: { p: Product; quick: boolean; edit: () => void }) {
  const { run, error, busy } = useTask(),
    [review, reviewing] = useState(false),
    [dirty, set] = useState(false),
    [preview, show] = useState(false)
  const next = p.state === 'Live' ? 'Suspended' : 'Live',
    action = p.state === 'Draft' ? 'Go live' : p.state === 'Live' ? 'Suspend' : 'Resume'
  return (
    <section className="product-card">
      <div className="row">
        <h2>
          {p.id} · {p.name}
        </h2>
        <Pill>{p.state}</Pill>
      </div>
      <small>
        {dateLabel(p.at)} · INR / {p.unit} · {p.flow}
      </small>
      {quick ? (
        <StockIndicator stock={p.stock} />
      ) : (
        <StockControl
          p={p}
          disabled={busy}
          onSelect={(stock) => run(() => api.catalog.save({ ...p, stock }), p.id + ' · ' + stock)}
        />
      )}
      {p.reviewRequired && (
        <div className="review-required">
          <b>Review required</b>
          <small>Trading is paused after restoration.</small>
          {!quick ? (
            <button onClick={() => reviewing(true)}>Review product</button>
          ) : (
            <Link to="/admin/products">Review in Products</Link>
          )}
        </div>
      )}
      {!preview && !review && error}
      {review && (
        <Modal title={'Review restored product · ' + p.id} close={() => reviewing(false)}>
          <h3>
            {p.name} · {p.flow}
          </h3>
          <div className="line">
            <Pill>{p.state}</Pill>
            <StockIndicator stock={p.stock} />
          </div>
          <p>{p.note}</p>
          {sides.map((side) => (
            <b key={side}>
              {side} · {price(p[side].base, p.precision)} ·{' '}
              {p[side].direct ? 'Direct requests' : 'Quote only'}
            </b>
          ))}
          <Slabs p={p} />
          <p>
            Approval clears the review hold. Stock, publication, rate and operating-hour restrictions still
            apply.
          </p>
          {error}
          <div className="confirm-actions">
            <button onClick={() => reviewing(false)}>Cancel</button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => run(() => api.catalog.approve(p), p.id + ' reviewed')}
            >
              Approve product
            </button>
          </div>
        </Modal>
      )}
      {quick ? (
        <div onChange={() => set(true)}>
          <Form
            disabled={!dirty}
            done={() => set(false)}
            save={(f) =>
              api.catalog.save({
                ...p,
                Buy: { ...p.Buy, base: decimal(f.Buy, p.precision) },
                Sell: { ...p.Sell, base: decimal(f.Sell, p.precision) },
              })
            }
            label={dirty ? 'Save unsaved rates' : 'Save rates'}
          >
            <div className="pair">
              {sides.map((x) => (
                <Field
                  key={x}
                  name={x}
                  label={x + ' · ' + (p[x].robot ? 'Robot' : 'Manual')}
                  value={fmt(p[x].base, p)}
                />
              ))}
            </div>
          </Form>
        </div>
      ) : (
        <div className="line">
          {sides.map((x) => (
            <b key={x}>
              {x} {price(p[x].base, p.precision)}
            </b>
          ))}
        </div>
      )}
      <div className="line product-actions">
        {!quick && <button onClick={edit}>Edit product</button>}
        <button onClick={() => show(true)}>{action}</button>
        {!quick && <DeleteItem item={{ kind: 'Product', id: p.id, version: p.revision }} name={p.name} />}
      </div>
      {preview && (
        <Modal title={action + ' · ' + p.id} close={() => show(false)}>
          {dirty && (
            <p role="alert">Unsaved rate edits will be discarded. This action uses the last saved rates.</p>
          )}
          <p>{p.note}</p>
          <StockIndicator stock={p.stock} />
          <p>
            {action === 'Suspend'
              ? 'Both sides and all slab rates will be suspended.'
              : 'Stock and any review requirements will stay unchanged.'}
          </p>
          <Slabs p={p} />
          {error}
          <button
            className="primary"
            onClick={() => run(() => api.catalog.save({ ...p, state: next }), p.id + ' · ' + next)}
          >
            Confirm {action.toLowerCase()}
          </button>
        </Modal>
      )}
    </section>
  )
}
function BatchRates({ products, close }: { products: Product[]; close: () => void }) {
  return (
    <Modal title="Edit selling rates" close={close}>
      <Form
        label="Save all rates"
        done={close}
        save={(f) => {
          const edits = products
            .map((p) => ({ ...p, Buy: { ...p.Buy, base: decimal(f[p.id], p.precision) } }))
            .filter((p, i) => p.Buy.base !== products[i].Buy.base)
          if (!edits.length) throw Error('Change at least one selling rate.')
          return api.catalog.saveMany(edits)
        }}
      >
        <p>Client Buy · INR per unit. Changes save together in one demo update.</p>
        {products.map((p) => (
          <Field key={p.id} label={p.id + ' · ' + p.name} name={p.id} value={fmt(p.Buy.base, p)} />
        ))}
      </Form>
    </Modal>
  )
}
export default function Admin() {
  const path = useLocation().pathname.split('/')[2],
    { d } = useApp(),
    quick = path === 'rates'
  const [search, find] = useState(''),
    [filter, set] = useState('All'),
    [batch, setBatch] = useState<Product[]>(),
    [edit, open] = useState<Product>()
  if (path === 'overview') return <Overview />
  const list = d.products.filter(
    (p) =>
      !p.deleted &&
      (p.id + p.name).toLowerCase().includes(search.toLowerCase()) &&
      (filter === 'All' || p.state === filter) &&
      (!quick || p.state !== 'Draft'),
  )
  return (
    <>
      {quick && <RateHistory />}
      {batch &&
        (batch.some((x) => d.products.find((p) => p.id === x.id)?.deleted) ? (
          <Modal title="Product unavailable" close={() => setBatch(undefined)}>
            A product moved to the Trash Bin. Reopen the rate editor.
          </Modal>
        ) : (
          <BatchRates products={batch} close={() => setBatch(undefined)} />
        ))}
      <div className="line product-list-heading">
        <SearchBox value={search} set={find} />
        <Filter
          label="Product state"
          value={filter}
          set={set}
          options={quick ? ['All', 'Live', 'Suspended'] : ['All', 'Live', 'Suspended', 'Draft']}
        />
        {quick && (
          <button disabled={!list.length} onClick={() => setBatch(list)}>
            Edit selling rates
          </button>
        )}
        {!quick && (
          <button className="primary" onClick={() => open(draft)}>
            <Plus />
            New product
          </button>
        )}
      </div>
      <div className="two">
        {list.map((p) => (
          <Rates key={p.id + ':' + p.revision} p={p} quick={quick} edit={() => open(p)} />
        ))}
      </div>
      {!list.length && <Empty />}
      {edit &&
        (edit.id && d.products.find((p) => p.id === edit.id)?.deleted ? (
          <Modal title="Product unavailable" close={() => open(undefined)}>
            This product moved to the Trash Bin.
          </Modal>
        ) : (
          <Editor p={edit} close={() => open(undefined)} />
        ))}
    </>
  )
}
