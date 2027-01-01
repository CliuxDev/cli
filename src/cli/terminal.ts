// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'
import type { Paper } from './blocks.ts'
import { drawnOn } from './draw.ts'
import { plainOn } from './plain.ts'
import { shown } from './text.ts'
import { colourOf, windowOn, type Window } from './window.ts'

/** Where a command reads and writes. Tests hand in their own. */
export interface Terminal {
  /** The result, and nothing else: what a pipe or a script reads. */
  result(text: string): void
  /** Everything said to the person beside the result. */
  say(text: string): void
  /** Everything on standard input, or null when a person is typing there. */
  piped(): Promise<Buffer | null>
  /** Whether somebody is there to answer a question. */
  readonly asks: boolean
  /** One line somebody types after `prompt`, or null when they stop. For a question where nothing is drawn. */
  typed?(prompt: string): Promise<string | null>
  /** How a command says what it has to say: drawn for a person who looks, in plain lines for everything else. */
  paper(words: Words): Paper
  /** Where things are drawn, when they are. */
  readonly window: Window | null
  readonly env: Readonly<Record<string, string | undefined>>
  readonly cwd: string
}

export function thisTerminal(): Terminal {
  const { env, stdin, stdout, stderr } = process
  const ending = (text: string) => (text.endsWith('\n') ? text : `${text}\n`)
  const window = windowOn({ stdin, stdout, stderr }, env)
  const terminal: Terminal = {
    result: (text) => void stdout.write(shown(ending(text), colourOf(stdout, env))),
    say: (text) => void stderr.write(shown(ending(text), colourOf(stderr, env))),
    async piped() {
      if (stdin.isTTY) return null
      const parts: Buffer[] = []
      for await (const part of stdin) parts.push(part as Buffer)
      return Buffer.concat(parts)
    },
    asks: stdin.isTTY === true && stderr.isTTY === true && !env.CI,
    async typed(prompt) {
      const { createInterface } = await import('node:readline')
      const lines = createInterface({ input: stdin, output: stderr })
      return new Promise((answered) => {
        lines.once('close', () => answered(null))
        lines.once('SIGINT', () => lines.close())
        lines.question(shown(prompt, false), (said) => {
          answered(said)
          lines.close()
        })
      })
    },
    paper: (words) => (window ? drawnOn(window, words) : plainOn(terminal, words)),
    window,
    env,
    cwd: process.cwd(),
  }
  return terminal
}
