// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'
import type { Block, Paper, Said } from './blocks.ts'
import type { Terminal } from './terminal.ts'
import { bad, bold, columns, headed } from './text.ts'

const SIGNS: Partial<Record<string, string>> = { good: '✓', bad: bad('✗'), on: '*', off: ' ' }

/** Line by line, for whoever reads it with something else than their eyes. */
export function plainOn(terminal: Pick<Terminal, 'result' | 'say'>, words: Words): Paper {
  const tell = (said: Said) => {
    for (const one of said) if (one) write(one, terminal)
  }
  return {
    tell,
    warn: (text) => terminal.say(text),
    async during(what, work, aloud) {
      if (aloud) terminal.say(what)
      return work()
    },
    meanwhile() {},
    aside: (work) => work(null),
    fail: ({ message, next }) => terminal.say(`${bad(words.failed)} ${message}${next ? `\n${words.next} ${bold(next)}` : ''}`),
    close() {},
  }
}

function write(one: Block, terminal: Pick<Terminal, 'result' | 'say'>): void {
  switch (one.is) {
    case 'title':
      if (!one.quiet) terminal[one.to](`${bold(one.name)}${one.more && `  ${one.more}`}`)
      return
    case 'step':
      return
    case 'done':
    case 'raw':
      return terminal.result(one.text)
    case 'text':
    case 'last':
      return terminal[one.to](one.text)
    case 'address':
      return terminal[one.to](one.url)
    case 'rows': {
      const lines = one.rows.map(([left, right, sign]) => [one.signs === 'always' && sign && SIGNS[sign] ? `${SIGNS[sign]} ${left}` : left, right] as const)
      return terminal[one.to]([...(one.head ? [headed(one.head)] : []), ...(lines.length ? [columns(lines, one.indent)] : [])].join('\n'))
    }
    case 'patch':
      return terminal.result([`${bold(one.head)}  ${one.state}`, ...(one.file ? [one.file] : []), one.patch].join('\n'))
  }
}
