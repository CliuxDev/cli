// SPDX-License-Identifier: Apache-2.0
import { shown } from './text.ts'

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
  readonly env: Readonly<Record<string, string | undefined>>
  readonly cwd: string
}

/** Colour is decoration here: nothing is said by it alone. */
function coloured(stream: NodeJS.WriteStream, env: NodeJS.ProcessEnv): boolean {
  if (env.NO_COLOR) return false
  if (env.FORCE_COLOR) return env.FORCE_COLOR !== '0'
  return stream.isTTY === true && env.TERM !== 'dumb'
}

export function thisTerminal(): Terminal {
  const { env, stdin, stdout, stderr } = process
  const ending = (text: string) => (text.endsWith('\n') ? text : `${text}\n`)
  return {
    result: (text) => void stdout.write(shown(ending(text), coloured(stdout, env))),
    say: (text) => void stderr.write(shown(ending(text), coloured(stderr, env))),
    async piped() {
      if (stdin.isTTY) return null
      const parts: Buffer[] = []
      for await (const part of stdin) parts.push(part as Buffer)
      return Buffer.concat(parts)
    },
    asks: stdin.isTTY === true && stderr.isTTY === true && !env.CI,
    env,
    cwd: process.cwd(),
  }
}
