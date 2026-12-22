import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PagedWorkbook } from './parse.ts'
import css from './ExcelBody.module.css'

function columnLabel(value: number): string {
  let label = ''
  for (let column = value; column > 0; column = Math.floor((column - 1) / 26)) {
    label = String.fromCharCode(65 + (column - 1) % 26) + label
  }
  return label
}

function cellAddress(value: string): { row: number; column: number } | undefined {
  const match = /^(?:\$?([a-z]{1,3})\$?)?([1-9]\d{0,6})$/iu.exec(value.trim())
  if (!match) return
  let column = 0
  for (const letter of (match[1] ?? 'A').toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64
  return { row: Number(match[2]), column }
}

export function LargeExcelBody({ workbook, chinese, scrollportRef }: {
  readonly workbook: PagedWorkbook
  readonly chinese: boolean
  readonly scrollportRef: (element: HTMLElement | null) => void
}): ReactNode {
  const [view, setView] = useState({ sheet: 0, page: workbook.firstPage })
  const [address, setAddress] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(false)
  const grid = useRef<HTMLDivElement | null>(null)
  const labels = chinese
    ? { sheet: '工作表', cell: '输入行号或单元格', jump: '定位', back: '上一批', next: '下一批', read: '正在读取', failed: '读取失败，请重试', invalid: '此位置超出工作表范围', row: '行号', title: '工作簿预览' }
    : { sheet: 'Worksheet', cell: 'Row or cell address', jump: 'Go to', back: 'Previous rows', next: 'Next rows', read: 'Reading', failed: 'Could not read this range. Try again.', invalid: 'This address is outside the worksheet.', row: 'Row', title: 'Workbook preview' }
  const { sheet, page } = view
  const current = workbook.sheets[sheet]!
  const lastRow = page.firstRow + page.values.length - 1
  const lastColumn = page.firstColumn + (page.values[0]?.length ?? 1) - 1
  async function navigate(target: number, row: number, column: number): Promise<void> {
    if (active.current) return
    const selection = workbook.sheets[target]!
    if (row > selection.rows || column > selection.columns) {
      setError(labels.invalid)
      return
    }
    active.current = true
    setPending(true)
    setError('')
    try {
      const next = await workbook.page(target, row, column)
      setView({ sheet: target, page: next })
      grid.current?.scrollTo(0, 0)
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === 'AbortError')) setError(labels.failed)
    } finally {
      active.current = false
      setPending(false)
    }
  }

  return <section className={css.body} data-excel-paged-preview aria-label={labels.title}>
    <div className={css.rangeControls}>
      <select aria-label={labels.sheet} value={sheet} disabled={pending} onChange={event => {
        setAddress('')
        void navigate(Number(event.target.value), 1, 1)
      }}>
        {workbook.sheets.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
      </select>
      <form onSubmit={event => {
        event.preventDefault()
        const target = cellAddress(address)
        if (!target) setError(labels.invalid)
        else void navigate(sheet, target.row, target.column)
      }}>
        <input aria-label={labels.cell} placeholder={chinese ? '行号 / A1' : 'Row / A1'} value={address}
          onChange={event => { setAddress(event.target.value) }} disabled={pending} />
        <Button size="sm" type="submit" disabled={pending || address.trim() === ''}>{labels.jump}</Button>
      </form>
    </div>
    {error && <div className={css.notice} role="alert">{error}</div>}
    <div className={css.rangeGrid} aria-busy={pending} ref={element => {
      grid.current = element
      scrollportRef(element)
    }}>
      <table>
        <thead><tr><th scope="col">{labels.row}</th>
          {Array.from({ length: lastColumn - page.firstColumn + 1 }, (_, index) => {
            const label = columnLabel(page.firstColumn + index)
            return <th scope="col" key={label}>{label}</th>
          })}
        </tr></thead>
        <tbody>{page.values.map((row, index) => {
          const rowNumber = page.firstRow + index
          return <tr key={rowNumber} data-excel-row={rowNumber}>
            <th scope="row">{rowNumber}</th>
            {row.map((cell, col) => <td key={page.firstColumn + col} title={cell}>{cell}</td>)}
          </tr>
        })}</tbody>
      </table>
    </div>
    <footer className={css.rangeFooter}>
      <span role="status">{pending ? labels.read : `${page.firstRow}–${lastRow} / ${current.rows}`}</span>
      <div>
        <Button size="sm" disabled={pending || page.firstRow === 1} onClick={() => {
          void navigate(sheet, Math.max(1, page.firstRow - 100), page.firstColumn)
        }}>{labels.back}</Button>
        <Button size="sm" disabled={pending || lastRow === current.rows} onClick={() => {
          void navigate(sheet, lastRow + 1, page.firstColumn)
        }}>{labels.next}</Button>
      </div>
    </footer>
  </section>
}
