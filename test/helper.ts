// SPDX-License-Identifier: Apache-2.0
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import assert from 'node:assert/strict'
import type { Paper } from '../src/cli/blocks.ts'
import { nextOf, Refusal, sentenceOf } from '../src/cli/refusal.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { shown } from '../src/cli/text.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { plainOn } from '../src/cli/plain.ts'
import type { AnyCommand, Context } from '../src/registry.ts'
import { run } from '../src/run.ts'
import { LANGUAGES, wordsOf, type Language, type Words } from '../src/words/index.ts'
import { together, watched } from './screen.ts'

const made: string[] = []
after(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true })
})
export function emptyFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'cliux-test-'))
  made.push(folder)
  return folder
}

export interface Ran {
  exit: number
  out: string
  err: string
  /** The one document of `--json`. */
  json: { status: string; reason?: string; message?: string; next?: string | null; retryable?: boolean; data?: any }
}

/** Runs the program as a script would: nobody at the keyboard, everything written down. What it says is drawn as well, and has to look right. */
export async function cliux(typed: string[], given: { cwd?: string; env?: Record<string, string>; piped?: Buffer } = {}): Promise<Ran> {
  const written = { out: '', err: '' }
  const env = { CLIUX_CONFIG_DIR: join(given.cwd ?? emptyFolder(), '.config'), LANG: 'en_US.UTF-8', ...given.env }
  const add = (to: 'out' | 'err') => (text: string) => void (written[to] += `${shown(text, false)}\n`)
  let eyes = null as ReturnType<typeof watched> | null
  const terminal: Terminal = {
    result: add('out'),
    say: add('err'),
    piped: async () => given.piped ?? null,
    asks: false,
    env,
    cwd: given.cwd ?? emptyFolder(),
    window: null,
    paper: (words) => together([plainOn(terminal, words), (eyes = watched(words)).paper]),
  }
  const otherwise: string[] = []
  const exit = await run(typed, terminal, { commands: COMMANDS.map((one) => inEveryLanguage(one, otherwise)), typedAs: 'cliux' })
  const faults = [...((await eyes?.faults(written.out + written.err)) ?? []), ...otherwise]
  if (process.env.CLIUX_TEST_SCREENS) await keepScreens(typed, faults, eyes)
  else assert.deepEqual(faults, [], `cliux ${typed.join(' ')}`)
  return {
    exit,
    ...written,
    get json() {
      return JSON.parse(written.out)
    },
  }
}

/** The same command, whose result or refusal is drawn in every other language as well and has to look right there. Asked with --json nobody sees it drawn, so then it is drawn in all of them. */
function inEveryLanguage(command: AnyCommand, faults: string[]): AnyCommand {
  const drawn = async (language: Language, context: Context, say: (paper: Paper, words: Words) => void) => {
    const words = wordsOf(language)
    let plain = ''
    const add = (text: string) => void (plain += `${shown(text, false)}\n`)
    const eyes = watched(words)
    const paper = together([plainOn({ ...context.terminal, result: add, say: add }, words), eyes.paper])
    say(paper, words)
    paper.close()
    faults.push(...(await eyes.faults(plain)).map((fault) => `${language} ${fault}`))
  }
  return {
    ...command,
    async work() {
      const work = await command.work()
      return {
        ...work,
        async run(input, context) {
          const others = LANGUAGES.filter((language) => context.json || language !== context.language)
          try {
            const data = await work.run(input, context)
            for (const language of others) await drawn(language, context, (paper, words) => paper.tell(work.show?.(command.output.parse(data) as never, { ...context, json: false, language, words }) ?? []))
            return data
          } catch (error) {
            if (error instanceof Refusal) for (const language of others) await drawn(language, context, (paper, words) => paper.fail({ message: sentenceOf(error, words), next: nextOf(error), stopped: error.reason === 'cancelled' }))
            throw error
          }
        },
      }
    },
  }
}

/** A starter in a folder of its own, changed as the test needs it. */
export function starter(kind: 'both' | 'widget' | 'console', change: Record<string, (text: string) => string> = {}): string {
  const folder = join(emptyFolder(), 'plugin')
  cpSync(new URL(`../assets/starters/${kind}`, import.meta.url), folder, { recursive: true })
  for (const [file, edit] of Object.entries(change)) writeFileSync(join(folder, file), edit(readFileSync(join(folder, file), 'utf8')))
  return folder
}

/** For somebody who wants to look: every screen of every test, in a file each. */
async function keepScreens(typed: readonly string[], faults: readonly string[], eyes: ReturnType<typeof watched> | null): Promise<void> {
  for (const [at, one] of (eyes?.screens ?? []).entries()) {
    const text = (await one.lines()).map((line) => `${line.goesOn ? '>>' : ''}${line.text}`).join('\n')
    if (text) appendFileSync(join(process.env.CLIUX_TEST_SCREENS!, `${at}.txt`), `\n$ cliux ${typed.join(' ')}\n${(at ? [] : faults).map((fault) => `!! ${fault}\n`).join('')}${text}\n`)
  }
}
