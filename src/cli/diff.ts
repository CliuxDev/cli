// SPDX-License-Identifier: Apache-2.0

/** One line of a comparison: in both, only in the first, only in the second. */
export type Line = readonly [' ' | '-' | '+', string]

/** Past this many differing lines the two are shown whole, one after the other. */
const MOST = 2000

/** The shortest way from one text to the other, line by line (Myers, 1986). */
export function compareLines(before: string, after: string): Line[] {
  const [a, b] = [linesOf(before), linesOf(after)]
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1
  let end = 0
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1
  const kept = (lines: string[]): Line[] => lines.map((line) => [' ', line])
  return [...kept(a.slice(0, start)), ...middle(a.slice(start, a.length - end), b.slice(start, b.length - end)), ...kept(a.slice(a.length - end))]
}

const linesOf = (text: string): string[] => (text === '' ? [] : text.replace(/\n$/, '').split('\n'))

function middle(a: string[], b: string[]): Line[] {
  const whole = (): Line[] => [...a.map((line) => ['-', line] as const), ...b.map((line) => ['+', line] as const)]
  if (!a.length || !b.length) return whole()
  // `far[k]`: how far into `a` the best way on diagonal k has come. One copy is kept for each step, to walk back on.
  let far = new Map<number, number>([[1, 0]])
  const steps: Array<Map<number, number>> = []
  for (let d = 0; d <= Math.min(MOST, a.length + b.length); d += 1) {
    const next = new Map<number, number>()
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && (far.get(k - 1) ?? -1) < (far.get(k + 1) ?? -1))
      let x = down ? far.get(k + 1)! : far.get(k - 1)! + 1
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x += 1
      next.set(k, x)
      if (x >= a.length && x - k >= b.length) return walkedBack(a, b, [...steps, far], k)
    }
    steps.push(far)
    far = next
  }
  return whole()
}

function walkedBack(a: string[], b: string[], steps: Array<Map<number, number>>, last: number): Line[] {
  const lines: Line[] = []
  let [x, k] = [a.length, last]
  for (let d = steps.length - 1; d >= 0; d -= 1) {
    const far = steps[d]!
    const down = k === -d || (k !== d && (far.get(k - 1) ?? -1) < (far.get(k + 1) ?? -1))
    const from = down ? k + 1 : k - 1
    const began = d === 0 ? 0 : down ? far.get(from)! : far.get(from)! + 1
    while (x > began) lines.push([' ', a[(x -= 1)]!])
    if (d === 0) break
    if (down) lines.push(['+', b[x - k - 1]!])
    else lines.push(['-', a[(x -= 1)]!])
    k = from
  }
  return lines.reverse()
}

export const counted = (lines: readonly Line[]): { added: number; removed: number } => ({ added: lines.filter(([what]) => what === '+').length, removed: lines.filter(([what]) => what === '-').length })

const AROUND = 3

/** The same as programs that apply a patch read it: the changed lines with three around them. */
export function patchOf(names: readonly [string, string], lines: readonly Line[]): string {
  const near = lines.map(() => false)
  lines.forEach(([what], at) => {
    if (what !== ' ') near.fill(true, Math.max(0, at - AROUND), at + AROUND + 1)
  })
  const out = [`--- ${names[0]}`, `+++ ${names[1]}`]
  let [a, b] = [1, 1]
  for (let at = 0; at < lines.length; ) {
    if (!near[at]) {
      a += 1
      b += 1
      at += 1
      continue
    }
    const part: Line[] = []
    for (; at < lines.length && near[at]; at += 1) part.push(lines[at]!)
    const [inA, inB] = [part.filter(([what]) => what !== '+').length, part.filter(([what]) => what !== '-').length]
    out.push(`@@ -${inA ? a : a - 1},${inA} +${inB ? b : b - 1},${inB} @@`, ...part.map(([what, line]) => what + line))
    a += inA
    b += inB
  }
  return `${out.join('\n')}\n`
}
