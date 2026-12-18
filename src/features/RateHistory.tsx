import { useState } from 'react'
import { History, ChevronDown } from 'lucide-react'
import { DateField, Empty, useApp } from '../app/ui'
import { ist } from '../domain/addons'
import { price } from '../domain/model'

export function RateHistory() {
  const { d, admin } = useApp()
  const [shown, show] = useState(false),
    [day, filter] = useState(''),
    [limit, setLimit] = useState(20)
  const toggle = (
    <button aria-expanded={shown} onClick={() => show(!shown)}>
      <History /> Rate History <ChevronDown />
    </button>
  )
  if (!shown) return <div className="history">{toggle}</div>
  const columns = new Map(
    d.products.filter((p) => !p.deleted && p.state !== 'Draft').map((p) => [p.id, p.name]),
  )
  for (const row of d.history)
    for (const [id, rate] of Object.entries(row.rates)) if (!columns.has(id)) columns.set(id, rate.name)
  const rows = d.history.filter((r) => r.at.startsWith(day))
  return (
    <div className="history">
      {toggle}
      <section>
        <div className="row">
          <div>
            <h2>Rate History · {rows.length}</h2>
            <small>Demo selling rates · What clients pay in INR per unit, before slabs</small>
          </div>
          <DateField
            label="Update date"
            value={day}
            set={(v) => {
              filter(v)
              setLimit(20)
            }}
            clearable
          />
        </div>
        {!rows.length ? (
          <Empty>
            {day
              ? 'No updates on this date.'
              : 'History starts with the first change to a published selling rate.'}
          </Empty>
        ) : (
          <>
            <small>
              Newest first · Updated prices are highlighted. Scroll within the table to compare more products.
            </small>
            <div className="comparison" role="region" aria-label="Compare selling rates" tabIndex={0}>
              <table aria-label="Selling rate history">
                <thead>
                  <tr>
                    <th scope="col">Date &amp; Time (IST)</th>
                    {Array.from(columns, ([id, name]) => (
                      <th key={id} scope="col">
                        {id}
                        <small>{name}</small>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map((r) => (
                    <tr key={r.id}>
                      <th scope="row">
                        <time dateTime={r.at}>{ist(r.at)}</time>
                        {admin && <small>{r.actor}</small>}
                      </th>
                      {Array.from(columns, ([id, name]) => {
                        const rate = r.rates[id],
                          changed = r.changed.includes(id)
                        return (
                          <td key={id}>
                            {rate ? (
                              <>
                                <b className={changed ? 'changed' : ''}>
                                  {changed && (
                                    <span role="img" aria-label="Updated">
                                      ●{' '}
                                    </span>
                                  )}
                                  {price(rate.base, rate.precision)}
                                </b>
                                <small>
                                  per {rate.unit}
                                  {rate.name !== name ? ' · ' + rate.name : ''}
                                </small>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > limit && <button onClick={() => setLimit(limit + 20)}>Show more updates</button>}
          </>
        )}
      </section>
    </div>
  )
}
