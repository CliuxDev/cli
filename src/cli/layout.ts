// SPDX-License-Identifier: Apache-2.0
import type { Block, Row, Sign } from './blocks.ts'
import { bad, bold, changed, cut, faint, good, padded, widthOf, wrapped } from './text.ts'
import type { Signs } from './window.ts'

/*
  How things are laid out in lines of a width, without the line that runs
  beside them. Both the commands and the whole-window view are made of these.
*/
export const signOf = (sign: Sign, signs: Signs): string =>
  ({ new: good('+'), changed: changed('~'), gone: bad('-'), good: good(signs.ok), bad: bad(signs.no), warn: changed('!'), on: good(signs.on), off: faint(signs.off), waits: changed(signs.on) })[sign]

/** Beside the first column there has to be room for this much, or the second goes below it. */
const ROOM = 24

/** Two columns; where they do not fit beside each other, the second under the first. */
export function rowLines({ rows, facts }: { rows: readonly Row[]; facts: boolean }, width: number, signs: Signs): string[] {
  const signed = rows.some(([, , sign]) => sign)
  const room = width - (signed ? 2 : 0)
  const first = Math.max(0, ...rows.filter(([, right]) => right).map(([left]) => widthOf(left)))
  const second = Math.max(0, ...rows.map(([, right]) => widthOf(right)))
  const beside = first + 2 + Math.min(ROOM, second) <= room
  return rows.flatMap(([left, right, sign]) => {
    const name = facts ? faint : (text: string) => text
    const lines = !right
      ? wrapped(left, room)
      : beside
        ? wrapped(right, room - first - 2).map((line, at) => `${padded(at ? '' : name(left), first)}  ${line}`)
        : [...(left ? wrapped(name(left), room) : []), ...wrapped(right, room - 2).map((line) => `  ${line}`)]
    return signed ? lines.map((line, at) => `${sign && !at ? signOf(sign, signs) : ' '} ${line}`) : lines
  })
}

/** Something at the right end of a line, as far out as `edge` where there is room, and never on top of it. */
export function withAside(line: string, aside: string, edge: number): string {
  return aside ? `${line}${' '.repeat(Math.max(2, edge - widthOf(line) - widthOf(aside)))}${aside}` : line
}

/** A comparison as somebody reads it: what went, what came, and the number each line has in its text. */
export function patchLines({ head, state, file, patch, sign }: Extract<Block, { is: 'patch' }>, width: number, edge: number, signs: Signs): string[] {
  const [, , ...lines] = patch.replace(/\n$/, '').split('\n')
  const parts: Array<{ what: string; number: number; line: string } | null> = []
  let [before, after] = [0, 0]
  for (const line of lines) {
    const hunk = /^@@ -(\d+)\S* \+(\d+)/.exec(line)
    if (hunk) {
      if (parts.length) parts.push(null)
      ;[before, after] = [Number(hunk[1]), Number(hunk[2])]
      continue
    }
    const what = line[0]!
    parts.push({ what, number: what === '-' ? before : after, line: line.slice(1) })
    if (what !== '+') before += 1
    if (what !== '-') after += 1
  }
  const count = (what: string) => parts.filter((one) => one?.what === what).length
  const digits = Math.max(0, ...parts.map((one) => String(one?.number ?? '').length))
  const counts = [count('+') && good(`+${count('+')}`), count('-') && bad(`-${count('-')}`)].filter(Boolean).join(' ')
  const name = bold(cut(head, width - widthOf(counts) - 4))
  const short = widthOf(name) + widthOf(state) + widthOf(counts) + 6 <= width
  return [
    withAside(`${signOf(sign, signs)} ${name}${short ? `  ${state}` : ''}`, counts, Math.min(edge, width)),
    ...(short ? [] : wrapped(state, width - 2).map((line) => `  ${line}`)),
    ...(file ? wrapped(faint(file), width - 2).map((line) => `  ${line}`) : []),
    ...parts.flatMap((one) => {
      if (!one) return [faint(`  ${' '.repeat(digits)} ${signs.more}`)]
      const paint = one.what === '+' ? good : one.what === '-' ? bad : (text: string) => text
      return wrapped(one.line, width - digits - 5).map((line, at) => `  ${faint(at ? ' '.repeat(digits) : String(one.number).padStart(digits))} ${paint(`${one.what} ${line}`)}`)
    }),
  ]
}
