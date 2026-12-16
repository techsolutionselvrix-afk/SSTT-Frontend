import { balance, inrAmount, type Entry } from './model'
export function statement(entries: Entry[], id: string, from: string, to: string) {
  const list = entries
    .filter((e) => e.credit === id || e.debit === id)
    .sort((a, b) => a.at.localeCompare(b.at))
  const opening = balance(
    list.filter((e) => e.at.slice(0, 10) < from),
    id,
  )
  const reversed = new Set(entries.map((e) => e.reverses).filter(Boolean))
  let closing = opening
  const rows = list
    .filter((e) => e.at.slice(0, 10) >= from && e.at.slice(0, 10) <= to)
    .map((e) => {
      closing += balance([e], id)
      return {
        ...e,
        balance: closing,
        state: e.void ? 'Void' : e.reverses ? 'Reversal' : reversed.has(e.id) ? 'Reversed' : 'Posted',
      }
    })
  return { rows, opening, closing, id, from, to }
}
export async function pdf(report: ReturnType<typeof statement>, name: string) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica)
  doc.setTitle('SSTT Demo statement')
  const amount = inrAmount
  for (let i = 0; i < Math.max(1, report.rows.length); i += 22) {
    const page = doc.addPage([700, 842])
    function draw(text: string, x: number, y: number, size = 10) {
      page.drawText(text.replace(/[^ -~]/g, '?'), { x, y, size, font, color: rgb(0.06, 0.14, 0.24) })
    }
    draw('SSTT   /   ' + name.slice(0, 45) + '   /   INR statement', 28, 796, 16)
    draw('DEMO / NOT A FINANCIAL DOCUMENT', 28, 771, 12)
    draw(
      report.from +
        ' to ' +
        report.to +
        '  (IST)     Opening ' +
        amount(report.opening) +
        '     Closing ' +
        amount(report.closing),
      28,
      744,
    )
    const cols = [28, 132, 235, 394, 493, 586]
    ;['Date / IST', 'Entry ID', 'Description', 'Debit', 'Credit', 'Balance'].forEach((s, j) =>
      draw(s, cols[j], 715),
    )
    report.rows.slice(i, i + 22).forEach((e, j) => {
      const y = 690 - 29 * j
      ;[
        e.at.replace('T', ' '),
        e.id,
        e.note.slice(0, 25),
        e.debit === report.id ? amount(e.amount) : '-',
        e.credit === report.id ? amount(e.amount) : '-',
        amount(e.balance),
      ].forEach((v, k) =>
        draw(
          v,
          cols[k],
          y,
          Math.min(
            8,
            ((cols[k + 1] ?? 682) - cols[k] - 6) /
              Math.max(font.widthOfTextAtSize(v.replace(/[^ -~]/g, '?'), 1), 1),
          ),
        ),
      )
      draw(e.state + ' / ' + e.ref.slice(0, 45), 132, y - 11, 8)
    })
    draw(
      'SSTT    /    Page ' + (1 + i / 22) + ' of ' + Math.max(1, Math.ceil(report.rows.length / 22)),
      28,
      28,
    )
  }
  return doc.save()
}
