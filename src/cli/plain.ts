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
  const said = asText(one)
  if (said !== null) terminal['to' in one ? one.to : 'result'](said)
}

/** What is written for it, or null for what only somebody who watches is told. */
function asText(one: Block): string | null {
  switch (one.is) {
    case 'title':
      return one.quiet ? null : `${bold(one.name)}${one.more && `  ${one.more}`}`
    case 'step':
      return null
    case 'done':
    case 'raw':
    case 'text':
    case 'last':
      return one.text
    case 'address':
      return one.url
    case 'rows': {
      const lines = one.rows.map(([left, right, sign]) => [one.signs === 'always' && sign && SIGNS[sign] ? `${SIGNS[sign]} ${left}` : left, right] as const)
      return [...(one.head ? [headed(one.head)] : []), ...(lines.length ? [columns(lines, one.indent)] : [])].join('\n')
    }
    case 'patch':
      return [`${bold(one.head)}  ${one.state}`, ...(one.file ? [one.file] : []), one.patch].join('\n')
    case 'page':
      return textOf(one.said)
  }
}

/** The whole of it as one text, for a page of a document. */
export const textOf = (said: Said): string => said.flatMap((one) => (one ? (asText(one) ?? []) : [])).join('\n\n')
