import { CheckCircle2, CircleMinus } from 'lucide-react'
import { price, stockOptions, type Product } from '../domain/model'

export function StockControl({
  p,
  onSelect,
  disabled,
}: {
  p: Product
  onSelect: (stock: Product['stock']) => void
  disabled?: boolean
}) {
  return (
    <div className="stock-control" role="group" aria-label={'Stock availability ' + p.id}>
      {stockOptions.map((stock) => (
        <button
          key={stock}
          type="button"
          aria-pressed={p.stock === stock}
          disabled={disabled}
          onClick={() => {
            if (stock !== p.stock) onSelect(stock)
          }}
        >
          <StockIndicator stock={stock} />
        </button>
      ))}
    </div>
  )
}
export function StockIndicator({ stock }: { stock: Product['stock'] }) {
  const Icon = stock === 'In stock' ? CheckCircle2 : CircleMinus
  return (
    <span className={'stock ' + (stock === 'In stock' ? 'present' : 'absent')}>
      <Icon aria-hidden />
      {stock}
    </span>
  )
}
export function Rate({ p, value }: { p: Product; value: number }) {
  const label = price(value, p.precision)
  return p.state === 'Suspended' ? (
    <span className="suspended-rate">
      <span className="rate-stamp">SUSPENDED</span>
      <b>{label}</b>
    </span>
  ) : (
    <b>{label}</b>
  )
}
