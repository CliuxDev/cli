// SPDX-License-Identifier: Apache-2.0
import { EventEmitter } from 'node:events'
import xterm from '@xterm/headless'
import type { Block, Paper } from '../src/cli/blocks.ts'
import { drawnOn } from '../src/cli/draw.ts'
import { windowOn, type Window } from '../src/cli/window.ts'
import type { Words } from '../src/words/index.ts'

/*
  A terminal nobody sees. What is written to it goes through the same kind of
  program that shows it to a person, so a test reads what would be on screen:
  a line that was too long is two, and what was drawn over is gone.
*/
export interface Screen {
  window: Window
  /** Everything that was written, codes and all. */
  written(): string
  /** The lines as they are on screen now, with what has scrolled away above them. */
  lines(): Promise<Array<{ text: string; goesOn: boolean }>>
  resize(columns: number, rows: number): void
}

export function screen({ columns = 80, rows = 24, depth = 24, env = {}, keyboard = null }: { columns?: number; rows?: number; depth?: number; env?: Record<string, string>; keyboard?: NodeJS.ReadStream | null } = {}): Screen {
  const terminal = new xterm.Terminal({ cols: columns, rows, scrollback: 10_000, allowProposedApi: true, convertEol: true })
  const stdout = Object.assign(new EventEmitter(), { isTTY: true, columns, rows, getColorDepth: () => depth, write: (text: string) => void ((written += text), terminal.write(text)) })
  let written = ''
  const window = windowOn({ stdin: keyboard ?? ({} as never), stdout: stdout as never, stderr: { isTTY: true } }, { LANG: 'en_US.UTF-8', WT_SESSION: '1', ...env })!
  return {
    window,
    written: () => written,
    async lines() {
      await new Promise<void>((done) => terminal.write('', done))
      const { active } = terminal.buffer
      const all = Array.from({ length: active.length }, (_, at) => active.getLine(at)!).map((line) => ({ text: line.translateToString(true, 0, terminal.cols), goesOn: line.isWrapped }))
      while (all.length && !all.at(-1)!.text) all.pop()
      return all
    },
    resize(columns, rows) {
      Object.assign(stdout, { columns, rows })
      terminal.resize(columns, rows)
      stdout.emit('resize')
    },
  }
}

/** One that says everything to each of these. */
export const together = (papers: readonly Paper[]): Paper => ({
  tell: (said) => papers.forEach((one) => one.tell(said)),
  warn: (text) => papers.forEach((one) => one.warn(text)),
  during: (what, work, aloud) => papers.reduceRight((next, one) => () => one.during(what, next, aloud), work)(),
  meanwhile: (what) => papers.forEach((one) => one.meanwhile(what)),
  aside: (work) => work(null),
  fail: (one) => papers.forEach((paper) => paper.fail(one)),
  close: () => papers.forEach((one) => one.close()),
})

const WIDTHS = [60, 80, 120]
/** Draws whatever a command says at three widths as well. What comes back says what is wrong with how it looked. */
export function watched(words: Words): { paper: Paper; faults(plain: string): Promise<string[]>; screens: readonly Screen[] } {
  const screens = WIDTHS.map((columns) => screen({ columns }))
  let framed = true
  const look = (one: Block) => void (one.is === 'raw' && (framed = false))
  const all = together(screens.map(({ window }) => drawnOn(window, words)))
  return {
    screens,
    paper: { ...all, tell: (said) => (said.forEach((one) => one && look(one)), all.tell(said)) },
    faults: async (plain) => (await Promise.all(screens.map((one, at) => faultsOf(one, WIDTHS[at]!, framed ? asDrawn(plain, words) : null)))).flat(),
  }
}

/** What the plain text says in words and the drawn one in another way: with a sign, a number beside a line, or only while it lasts. */
function asDrawn(plain: string, { failed, publish, login, help }: Words): string {
  const said = plain.startsWith(help.usage) || plain.includes(`\n${help.usage}`) ? plain.slice(plain.indexOf(failed)) : plain
  return [failed, publish.waits, publish.running, login.waits].reduce((text, one) => text.replaceAll(one, ''), said).replace(/^(?:---|\+\+\+|@@).*$/gm, '').replace(/^[-+](?=\S)/gm, '')
}

/** What is left whole, and folded by the terminal itself. */
const WHOLE = /^["(]?(?:https?:\/\/|\/\w|[A-Za-z]:\\)/
const over = (before: string, after: string) => !WHOLE.test(`${before.split(' ').at(-1)}${after.split(' ')[0]}`)
const wordsIn = (text: string) => text.split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word))

/** What nobody should ever see, whatever a command had to say. `plain` is the same without drawing. */
export async function faultsOf(one: Screen, columns: number, plain: string | null): Promise<string[]> {
  const lines = await one.lines()
  const codes = [...one.written().matchAll(/\u001b\[([\d;?]*)([A-Za-z])/g)]
  const last = (letters: RegExp) => codes.filter(([all]) => letters.test(all)).at(-1)?.[0]
  const text = lines.map((line) => line.text).join('\n')
  const faults = [
    last(/\?25[lh]$/)?.endsWith('l') && 'the cursor stays hidden',
    (last(/m$/) ?? '\u001b[0m') !== '\u001b[0m' && 'a colour stays on',
    /[\u2800-\u28ff]/.test(text) && 'the sign that turns is still there',
    /[\ufdd0-\ufdef]/.test(text) && 'a mark of ours is shown',
  ]
  if (plain !== null && lines.length) {
    const starts = lines.filter(({ text: line, goesOn }) => !goesOn && !/^(?:[◆│✓✗└?](?: {2}|$)| {3}|https?:)/.test(line)).map((line) => line.text)
    const wide = lines.filter(({ goesOn }, at) => goesOn && over(lines[at - 1]!.text, lines[at]!.text)).map((line) => line.text)
    const whole = text.replace(/\n[│ ] +/g, ' ')
    const gone = wordsIn(plain).filter((word) => !whole.includes(word) && !text.replace(/\n(?:[│ ] *)?/g, '').includes(word))
    faults.push(
      !lines[0]!.text.startsWith('◆') && 'it does not begin with its name',
      !/^└/m.test(text) && 'it has no end',
      (text.match(/^[◆└]/gm)?.length ?? 0) !== 2 && 'it begins or ends twice',
      starts.length > 0 && `beside the line: ${starts[0]}`,
      wide.length > 0 && `wider than the window: ${wide[0]}`,
      gone.length > 0 && `not said: ${gone.slice(0, 5).join(' ')}`
    )
  }
  return faults.filter((fault) => typeof fault === 'string').map((fault) => `${columns}: ${fault}`)
}
