// SPDX-License-Identifier: Apache-2.0
import { Wrong } from './head.ts'

/** A table as programs for tables write it: one line for each row, a comma between two cells, quotes around one that holds either. */
export const tableText = (rows: ReadonlyArray<readonly string[]>): string => rows.map((cells) => cells.map((cell) => (/[",;\n\r]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(',')).join('\n') + '\n'

/** The rows by the names in the first one. Some of those programs put a semicolon or a tab where others put a comma: the first line tells. */
export function tableOf(text: string, names: readonly string[]): Array<{ line: number; cells: Record<string, string> }> {
  const plain = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
  const first = plain.slice(0, plain.indexOf('\n') < 0 ? undefined : plain.indexOf('\n'))
  const between = [',', ';', '\t'].reduce((best, one) => (first.split(one).length > first.split(best).length ? one : best))
  const rows = rowsOf(plain, between)
  const [head, ...others] = rows
  const called = head?.cells.map((cell) => cell.trim().toLowerCase()) ?? []
  const missing = names.find((name) => !called.includes(name))
  if (missing) throw new Wrong('table_head', 1, { names: names.join(',') })
  return others.filter(({ cells }) => cells.some((cell) => cell.trim())).map(({ line, cells }) => ({ line, cells: Object.fromEntries(names.map((name) => [name, (cells[called.indexOf(name)] ?? '').trim()])) }))
}

function rowsOf(text: string, between: string): Array<{ line: number; cells: string[] }> {
  const rows: Array<{ line: number; cells: string[] }> = []
  let [cells, cell, quoted, line, began]: [string[], string, boolean, number, number] = [[], '', false, 1, 1]
  const endCell = () => {
    cells.push(cell)
    cell = ''
  }
  const endRow = () => {
    endCell()
    rows.push({ line: began, cells })
    cells = []
  }
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at]!
    if (letter === '\n') line += 1
    if (quoted) {
      if (letter !== '"') cell += letter
      else if (text[at + 1] === '"') cell += text[(at += 1)]!
      else quoted = false
    } else if (letter === '"' && cell === '') quoted = true
    else if (letter === between) endCell()
    else if (letter === '\n') {
      endRow()
      began = line
    } else cell += letter
  }
  if (quoted) throw new Wrong('table_quotes', began)
  if (cell || cells.length) endRow()
  return rows
}
