import { useState } from 'react'
import { Trash2, RotateCcw } from 'lucide-react'
import { api, Modal, Empty, SearchBox, Tabs, useApp, useTask } from '../app/ui'
import { ist } from '../domain/addons'
import { filters, trashRows, type ItemRef, type TrashRow } from '../domain/trash'

function focusList() {
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(
        'main .token-tabs [aria-pressed=true], main .trash-filters [aria-pressed=true], main .product-list-heading button.primary',
      )
      ?.focus(),
  )
}

export function DeleteItem({ item, name }: { item: ItemRef; name: string }) {
  const [step, set] = useState<1 | 2>(),
    { busy, error, run, clearError } = useTask()
  const product = item.kind === 'Product'
  function close() {
    if (!busy) {
      clearError()
      set(undefined)
    }
  }
  async function remove() {
    if (await run(() => api.trash.remove(item), name + ' moved to Trash Bin')) {
      set(undefined)
      focusList()
    }
  }
  return (
    <>
      <button className="danger trash-action" onClick={() => set(1)}>
        <Trash2 aria-hidden />
        Delete {item.kind}
      </button>
      {step && (
        <Modal
          key={step}
          title={step === 1 ? 'Delete ' + item.kind + '?' : 'Confirm ' + item.kind + ' Deletion'}
          close={close}
        >
          {step === 1 ? (
            <>
              <p>
                {product
                  ? 'Are you sure you want to remove this product from the active product list?'
                  : 'Remove this token from the ' + item.kind + ' list?'}
              </p>
              <p>
                {product
                  ? 'Clients will no longer see this product. It will move to the Trash Bin.'
                  : 'The token will move to the Trash Bin. Existing order references and usage history will be preserved.'}
              </p>
            </>
          ) : (
            <>
              <strong className="trash-name">{name}</strong>
              <p>
                You can restore this {product ? 'product' : 'token'} from the Trash Bin.{' '}
                {product
                  ? 'An admin must review it before trading can resume.'
                  : item.kind === 'Used Token'
                    ? 'It will remain used.'
                    : 'Only eligible tokens can be assigned.'}
              </p>
            </>
          )}
          {error}
          <div className="confirm-actions">
            {step === 2 && (
              <button className="destructive" disabled={busy} onClick={remove}>
                <Trash2 aria-hidden />
                Move to Trash Bin
              </button>
            )}
            <button disabled={busy} onClick={close}>
              Cancel
            </button>
            {step === 1 && (
              <button className="primary" onClick={() => set(2)}>
                Continue
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

function Restore({ row }: { row: TrashRow }) {
  const [open, show] = useState(false),
    { busy, error, run, clearError } = useTask()
  const product = row.kind === 'Product'
  const message = product
    ? 'Review required in Products before trading.'
    : row.kind === 'Used Token'
      ? 'It remains in Used Token.'
      : 'Returned to Saved Token.'
  async function restore() {
    if (await run(() => api.trash.restore(row), row.name + ' restored. ' + message)) {
      show(false)
      focusList()
    }
  }
  return (
    <>
      <button
        onClick={() => {
          clearError()
          show(true)
        }}
      >
        <RotateCcw aria-hidden />
        Restore
      </button>
      {open && (
        <Modal title={'Restore ' + row.kind + '?'} close={() => show(false)}>
          <strong className="trash-name">{row.name}</strong>
          <p>
            {row.status} · {row.product}
          </p>
          <p>
            {product
              ? 'All saved settings will return. Review this product in Products before trading can resume.'
              : row.kind === 'Used Token'
                ? 'This token will remain used with its original references.'
                : row.status === 'Returned'
                  ? 'This previously assigned token will remain unavailable.'
                  : 'This token will return to Saved Token if still eligible.'}
          </p>
          {error}
          <div className="confirm-actions">
            <button disabled={busy} onClick={() => show(false)}>
              Cancel
            </button>
            <button className="primary" disabled={busy} onClick={restore}>
              Confirm restore
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function TrashBin() {
  const { d } = useApp(),
    [filter, set] = useState('All Items'),
    [search, find] = useState('')
  const rows = trashRows(d, filter, search)
  return (
    <>
      <div className="row trash-filters">
        <SearchBox label="Search Trash Bin" value={search} set={find} />
        <Tabs options={Object.keys(filters)} value={filter} set={set} />
      </div>
      {rows.length > 0 && (
        <div className="two trash-list">
          {rows.map((row) => (
            <section key={row.kind + row.id + ':' + row.version}>
              <div className="row">
                <span className="trash-type">{row.kind}</span>
                <Restore row={row} />
              </div>
              <div>
                <h2>{row.name}</h2>
                <small>
                  {row.product}
                  {row.order && ' · ' + row.order}
                </small>
              </div>
              <div className="trash-meta">
                <small>Original status</small>
                <b>{row.status}</b>
                <small>Deleted</small>
                <time dateTime={row.at}>{ist(row.at)}</time>
                {row.by && (
                  <>
                    <small>Deleted by</small>
                    <span>{row.by}</span>
                  </>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
      {!rows.length && (
        <section>
          <Empty>
            {search.trim() || filter !== 'All Items'
              ? 'No matching items. Try a different filter or search.'
              : 'Trash Bin is empty. Deleted products and tokens will appear here.'}
          </Empty>
        </section>
      )}
    </>
  )
}
