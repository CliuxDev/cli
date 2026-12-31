// SPDX-License-Identifier: Apache-2.0
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import type { Terminal } from '../src/cli/terminal.ts'
import { shown } from '../src/cli/text.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { run } from '../src/run.ts'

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

/** Runs the program as a script would: nobody at the keyboard, everything written down. */
export async function cliux(typed: string[], given: { cwd?: string; env?: Record<string, string>; piped?: Buffer } = {}): Promise<Ran> {
  const written = { out: '', err: '' }
  const env = { CLIUX_CONFIG_DIR: join(given.cwd ?? emptyFolder(), '.config'), LANG: 'en_US.UTF-8', ...given.env }
  const add = (to: 'out' | 'err') => (text: string) => void (written[to] += `${shown(text, false)}\n`)
  const terminal: Terminal = { result: add('out'), say: add('err'), piped: async () => given.piped ?? null, asks: false, env, cwd: given.cwd ?? emptyFolder() }
  const exit = await run(typed, terminal, { commands: COMMANDS, typedAs: 'cliux' })
  return {
    exit,
    ...written,
    get json() {
      return JSON.parse(written.out)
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
