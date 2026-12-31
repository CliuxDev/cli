// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { compareLines, counted, patchOf } from '../src/cli/diff.ts'
import { emptyFolder } from './helper.ts'

/** The same numbers each time, so a failure can be looked at. */
function numbers(seed: number) {
  let at = seed
  return (below: number) => {
    at = (at * 1103515245 + 12345) % 2147483648
    return at % below
  }
}

test('a comparison says both texts, and a patch made of it is one other programs apply', () => {
  const next = numbers(7)
  const folder = emptyFolder()
  for (let round = 0; round < 60; round += 1) {
    const text = (from?: string[]) => (from ?? Array.from({ length: next(40) }, () => `line ${next(9)}`)).filter(() => next(8) > 0).flatMap((line) => (next(8) === 0 ? [line, `added ${next(5)}`] : [line]))
    const before = text()
    const after = next(5) === 0 ? text() : text(before)
    const [a, b] = [before, after].map((lines) => lines.map((line) => `${line}\n`).join('')) as [string, string]
    const lines = compareLines(a, b)
    assert.deepEqual(lines.filter(([what]) => what !== '+').map(([, line]) => line), before)
    assert.deepEqual(lines.filter(([what]) => what !== '-').map(([, line]) => line), after)
    if (a === b) continue
    writeFileSync(join(folder, 'text'), a)
    const applied = spawnSync('git', ['apply', '-p1', '--unidiff-zero', '-'], { cwd: folder, input: patchOf(['a/text', 'b/text'], lines), encoding: 'utf8' })
    // git takes a file that ends up empty away.
    if (b !== '' && a !== '') assert.deepEqual([applied.stderr, readFileSync(join(folder, 'text'), 'utf8')], ['', b])
  }
})

test('two texts with nothing in common are shown whole, and quickly', () => {
  const lines = (word: string) => Array.from({ length: 6000 }, (_, at) => `${word} ${at}`).join('\n')
  const from = Date.now()
  assert.deepEqual(counted(compareLines(lines('a'), lines('b'))), { added: 6000, removed: 6000 })
  assert.ok(Date.now() - from < 5000)
})
