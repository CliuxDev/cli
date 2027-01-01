// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { agree, ask, choose } from '../src/cli/ask.ts'
import { about, address, done, last, patch, rows, text, type Paper } from '../src/cli/blocks.ts'
import { compareLines, patchOf } from '../src/cli/diff.ts'
import { drawnOn } from '../src/cli/draw.ts'
import { Refusal } from '../src/cli/refusal.ts'
import { bold, cut, faint, held, shown, typed, unmarked, widthOf, wrapped } from '../src/cli/text.ts'
import { windowOn } from '../src/cli/window.ts'
import type { Context } from '../src/registry.ts'
import { wordsOf } from '../src/words/index.ts'
import { keyboard } from './keyboard.ts'
import { faultsOf, screen } from './screen.ts'

const words = wordsOf('en')
const later = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds))
const textOf = async (one: ReturnType<typeof screen>) => (await one.lines()).map((line) => line.text).join('\n')

function drawing(how: Parameters<typeof screen>[0] = {}) {
  const person = keyboard()
  const on = screen({ keyboard: person.keys, ...how })
  const paper = drawnOn(on.window, words)
  const context = { paper, words, language: 'en', json: false, terminal: { asks: true, say() {}, window: on.window } } as unknown as Context
  return { on, paper, person, context, text: () => textOf(on) }
}

test('one line runs from the name to what comes next', async () => {
  const { on, paper, text: seen } = drawing()
  paper.tell([about('Bakery'), done('Read'), rows([['home.js', 'changed', 'changed'], ['about.js', 'new', 'new']]), text('Two files.'), address('https://cliux.com/x'), last('Next: cliux publish')])
  paper.close()
  assert.equal(
    await seen(),
    `◆  Cliux  Bakery
│
✓  Read
│  ~ home.js   changed
│  + about.js  new
│
│  Two files.
│
│  https://cliux.com/x
│
└  Next: cliux publish`
  )
  assert.deepEqual(await faultsOf(on, 80, 'Bakery Read home.js'), [])
})

test('whoever waits is told for what, from when it can be noticed until it is over', async () => {
  const { on, paper, text: seen } = drawing()
  paper.tell([about('Bakery')])
  const quick = paper.during('Quick', async () => 1)
  assert.equal(await quick, 1)
  assert.doesNotMatch(on.written(), /Quick/)
  let over!: () => void
  const long = paper.during('Reading', () => new Promise<void>((done) => (over = done)))
  await later(220)
  assert.match(await seen(), /^◆ {2}Cliux {2}Bakery\n│\n[⠋-⠿] {2}Reading$/)
  assert.match(on.written(), /\u001b\[\?25l/)
  paper.meanwhile('Trying again (2 of 3)')
  assert.match(await seen(), /Trying again \(2 of 3\)$/)
  paper.meanwhile(null)
  assert.match(await seen(), /Reading$/)
  // Something happens while it goes on: it is put above what moves.
  paper.tell([text('One is done.')])
  assert.match(await seen(), /│ {2}One is done\.\n│\n[⠋-⠿] {2}Reading$/)
  over()
  await long
  paper.tell([done('Read')])
  paper.close()
  assert.match(await seen(), /│ {2}One is done\.\n│\n✓ {2}Read +0\.\d s\n└$/)
  assert.deepEqual(await faultsOf(on, 80, ''), [])
})

test('a wait that is made of many short ones is one wait', async () => {
  const { paper, on } = drawing()
  paper.tell([about('Bakery')])
  for (let i = 0; i < 6; i += 1) await paper.during(`Part ${i}`, () => later(50))
  assert.match(on.written(), /Part [345]/)
  assert.doesNotMatch(on.written(), /Part [01]/)
})

test('a wait before the name is known leaves room for it', async () => {
  const { paper, text: seen } = drawing()
  await paper.during('Asking Cliux', () => later(200))
  paper.tell([about('Bakery'), done('Here')])
  paper.close()
  assert.match(await seen(), /^◆ {2}Cliux {2}Bakery\n│\n✓ {2}Here +0\.2 s\n└$/)
})

test('a yes or a no is a key away, and only the answer stays', async () => {
  for (const [keys, agreed] of [[['y'], true], [['enter'], false], [['left', 'enter'], true], [['n'], false], [['escape'], false], [['stop'], false]] as const) {
    const { context, person, text: seen, on } = drawing()
    const answer = agree(context, { flag: '--yes', question: 'Send 2 files?' }).then(() => true, (error) => (assert.equal((error as Refusal).reason, 'cancelled'), false))
    await later(5)
    assert.match(await seen(), /^◆ {2}Cliux\n│\n\? {2}Send 2 files\?\n│ {2}○ Yes {4}● No\n│\n│ {2}y is yes, n is no\. Enter takes the one that is marked\.$/)
    assert.equal(person.isRaw(), true)
    await person.press(...keys)
    assert.equal(await answer, agreed, keys.join(' '))
    assert.equal(person.isRaw(), false)
    assert.match(await seen(), agreed ? /\n\? {2}Send 2 files\? {2}Yes$/ : /\n\? {2}Send 2 files\? {2}(?:No|stopped)$/)
    context.paper.close()
    assert.deepEqual(await faultsOf(on, 80, ''), [])
  }
})

test('one of many is found by writing', async () => {
  const sites = Array.from({ length: 30 }, (_, i) => ({ value: `s${i}`, label: i === 17 ? 'Işık Fırını' : `Site ${i}` }))
  const { context, person, text: seen } = drawing()
  const chosen = choose(context, { flag: '--site', question: 'Which site?', options: sites })
  await later(5)
  const first = await seen()
  assert.match(first, /│ {2}Find: *\n│ {2}› Site 0\n│ {4}Site 1\n/)
  assert.match(first, /and 22 more/)
  await person.press('up')
  assert.match(await seen(), /› Site 29/)
  await person.press('f', 'ı', 'r')
  assert.match(await seen(), /Find: fır *\n│ {2}› Işık Fırını\n│\n/)
  await person.press('enter')
  assert.equal(await chosen, 's17')
  assert.match(await seen(), /\? {2}Which site\? {2}Işık Fırını$/)
})

test('a few words are written, put right and taken', async () => {
  const { context, person, text: seen } = drawing()
  const named = ask(context, { flag: '--name', question: 'What is it called?', example: 'Price list', wrong: (said) => (said.length < 2 ? 'two letters at least' : null) })
  await later(5)
  assert.match(await seen(), /│ {3}Price list/)
  await person.press('x', 'enter')
  assert.match(await seen(), /two letters at least/)
  await person.press('backspace', 'Opening hourz', 'backspace', 's', 'enter')
  assert.equal(await named, 'Opening hours')
})

test('what somebody named cannot move the cursor, in a question either', async () => {
  const evil = 'B\ufdd7a\u001b[2Jke\u001b]0;x\u0007ry\u009b1A\u202e'
  const { context, person, on, text: seen } = drawing()
  context.paper.tell([about(evil), rows([[evil, evil]], { head: evil }), address(`https://x.test/${evil}`), patch({ head: evil, state: evil, patch: patchOf([evil, evil], compareLines(evil, `${evil}1`)), sign: 'new' })])
  const chosen = choose(context, { flag: '--site', question: evil, options: [{ value: 'a', label: evil }, { value: 'b', label: 'B' }] })
  await later(5)
  await person.press('enter')
  await chosen
  context.paper.fail({ message: evil, next: evil, stopped: false })
  context.paper.close()
  // Ours are: colour, one line up, clear, hide and show the cursor, and hold.
  const ours = /\u001b\[(?:[\d;]*m|2K|G|A|J|\?25[lh]|\?2026[lh])/g
  assert.doesNotMatch(on.written().replace(ours, ''), /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202e]/)
  assert.match(await seen(), /^◆ {2}Cliux {2}Ba\[2Jke\]0;xry1A/)
})

test('a comparison has colours, and says the same without them', async () => {
  const before = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`)
  const after = before.map((line) => (line === 'line 4' ? `line four ${'long '.repeat(30)}` : line === 'line 25' ? 'line 25!' : line))
  const { on, paper, text: seen } = drawing({ columns: 60 })
  paper.tell([about('B'), patch({ head: 'code/pages/home.js', state: 'changed here', sign: 'changed', patch: patchOf(['a', 'b'], compareLines(before.join('\n'), after.join('\n'))) })])
  paper.close()
  const said = await seen()
  assert.match(said, /│ {2}~ code\/pages\/home\.js {2}changed here +\+2 -2\n/)
  assert.match(said, /│ {5}4 - line 4\n│ {5}4 \+ line four long/)
  assert.match(said, /\n│ {7}…\n/)
  assert.match(on.written(), /\u001b\[32m\+ line 25!/)
  assert.deepEqual(await faultsOf(on, 60, ''), [])
})

test('nothing is drawn into a pipe, a build, or for whoever wants it plain', () => {
  const face = { isTTY: true, columns: 80, rows: 24, getColorDepth: () => 24, write: () => true, on: () => {}, off: () => {} } as never
  const at = (env: Record<string, string>, more: object = {}) => windowOn({ stdin: {} as never, stdout: Object.assign({}, face, more) as never, stderr: { isTTY: true } }, env)
  assert.ok(at({}))
  for (const [name, value] of [['CI', '1'], ['CLIUX_PLAIN', '1'], ['TERM', 'dumb']] as const) assert.equal(at({ [name]: value }), null)
  assert.equal(at({}, { isTTY: false }), null)
  assert.equal(at({}, { columns: 30 }), null)
  assert.equal(windowOn({ stdin: {} as never, stdout: face, stderr: { isTTY: false } }, {}), null)
})

test('a terminal that draws only letters gets letters', { skip: process.platform === 'win32' }, async () => {
  const on = screen({ env: { LANG: 'C' } })
  const paper: Paper = drawnOn(on.window, words)
  paper.tell([about('B'), done('Read'), rows([['a', 'b', 'on']])])
  paper.fail({ message: 'No.', next: 'cliux', stopped: false })
  paper.close()
  assert.match(await textOf(on), /^\* {2}Cliux {2}B\n\|\n\+ {2}Read\n\| {2}\* a {2}b\n\|\nx {2}No\.\n\|\n\+ {2}Next: cliux$/)
})

test('without colour there is not one colour', async () => {
  const { on, paper } = drawing({ env: { NO_COLOR: '1' } })
  paper.tell([about('B'), done('Read')])
  paper.close()
  assert.doesNotMatch(on.written(), /\u001b\[[\d;]*m/)
  const real = screen({ depth: 24 })
  drawnOn(real.window, words).tell([about('B'), done('x')])
  assert.equal(real.written().match(/38;2;255;0;243/g)?.length, 1)
})

test('lines end between words, keep their colour and their indent', () => {
  assert.deepEqual(wrapped('one two three', 7).map(unmarked), ['one two', 'three'])
  assert.deepEqual(wrapped(`  ${bold('one two three')} four`, 9).map((line) => shown(line, true)), ['  \u001b[22;1mone two\u001b[0m', '  \u001b[22;1mthree\u001b[0m', '  four'])
  assert.deepEqual(wrapped(`Then: ${typed('cliux publish')}`, 16).map(unmarked), ['Then:', 'cliux publish'])
  assert.deepEqual(wrapped(held('a b c d e f'), 5).map(unmarked), ['a b c', 'd e f'])
  assert.deepEqual(wrapped('漢字漢字 👩\u200d👩\u200d👧👩\u200d👩\u200d👧', 5).map(unmarked), ['漢字', '漢字', '👩\u200d👩\u200d👧👩\u200d👩\u200d👧'])
  assert.deepEqual(wrapped('see https://cliux.com/connect/approvals/abcdef now', 12).map(unmarked), ['see', 'https://cliux.com/connect/approvals/abcdef', 'now'])
  assert.deepEqual(wrapped('', 5), [''])
  for (const width of [1, 2, 3, 7, 20]) for (const line of wrapped(`  ${faint('İstanbul’da')}   bir fırın, ${bold('ekmek')} 🍞🍞🍞`, width)) assert.ok(widthOf(line) <= Math.max(width, 3), `${width}: ${unmarked(line)}`)
  assert.equal(unmarked(cut('a long name of a site', 10, '…')), 'a long na…')
  assert.equal(unmarked(cut('https://cliux.com/connect', 10, '…')), 'https://c…')
  assert.equal(shown(bold(`a ${faint('b')} c`), true), '\u001b[22;1ma \u001b[2mb\u001b[0m\u001b[22;1m c\u001b[0m')
})

test('no command writes for itself: what it says is a list, and somebody else decides how it looks', () => {
  const folder = new URL('../src/', import.meta.url)
  const own = (readdirSync(folder, { recursive: true }) as string[])
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.ts') && !['run.ts', 'main.ts', 'create.ts', 'cli/terminal.ts', 'cli/plain.ts', 'cli/window.ts', 'cli/ask.ts'].includes(file))
    .filter((file) => /terminal\.(?:say|result)\(|std(?:out|err)\.write/.test(readFileSync(new URL(file, folder), 'utf8')))
  assert.deepEqual(own, [])
})
