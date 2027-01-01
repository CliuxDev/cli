// SPDX-License-Identifier: Apache-2.0
import { after } from 'node:test'
import { change, settingsOf } from '../src/account/profiles.ts'
import { run } from '../src/run.ts'
import { PACE } from '../src/api/client.ts'
import { COMMANDS } from '../src/commands/index.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { plainOn } from '../src/cli/plain.ts'
import { shown } from '../src/cli/text.ts'
import { digestOf, fakeCliux, type Answers } from './fake-cliux.ts'
import { cliux, emptyFolder } from './helper.ts'

PACE.second = 1
export const KEY = 'made-up-key-of-the-tests-1234567890'
export const ME = { email: 'ada@example.com', signedInWith: 'computer', name: 'Desk', canWrite: true, mayPublish: false, endsAt: '2027-12-31T00:00:00.000Z', sites: [{ id: 's1', name: 'Bakery' }], agencies: [] }
export const closing: Array<() => Promise<void>> = []
after(async () => {
  for (const close of closing) await close()
})

/** As if the person had said yes to these sites on this computer, and to no other. */
export function confirmed(env: Record<string, string>, ...sites: string[]): void {
  const profile = settingsOf(env).current!
  change(env, (settings) => void (settings.known[profile] = sites))
}

/** A computer with nothing on it, and a server that knows one code. */
export async function computer(more: Answers = {}) {
  let challenge = ''
  const server = await fakeCliux({
    'GET /about': () => ({ data: { open: true } }),
    'POST /login/exchange': ({ body }) => (body.code === 'a-code-that-is-good-once' && digestOf(body.verifier) === challenge ? { data: { key: KEY, email: 'ada@example.com', device: 'Desk', canWrite: true, endsAt: ME.endsAt } } : { status: 400, error: { code: 'code_expired' } }),
    'GET /me': ({ headers }) => (headers.authorization === `Cliux ${KEY}` ? { data: ME } : { status: 401, error: { code: 'not_signed_in' } }),
    'POST /logout': () => ({ data: {} }),
    ...more,
  })
  closing.push(server.close)
  const home = emptyFolder()
  const env = { CLIUX_CONFIG_DIR: home, CLIUX_KEY_STORE: 'file', CLIUX_SERVER: server.url, CI: '1', LANG: 'en_US.UTF-8' }
  /** Signs in, with this in place of a person at a browser. */
  const signIn = async (browser: (page: URL, back: (query: Record<string, string>, host?: string) => Promise<number>) => Promise<unknown>, typed: string[] = []) => {
    let out = ''
    const terminal: Terminal = {
      result(text) {
        out += `${shown(text, false)}\n`
        const said = text.startsWith('{"event":"open"') ? JSON.parse(text) : null
        if (!said) return
        const page = new URL(said.url)
        challenge = page.searchParams.get('challenge')!
        void browser(page, async (query) => (await fetch(`http://127.0.0.1:${page.searchParams.get('port')}/?${new URLSearchParams(query)}`, { redirect: 'manual' })).status)
      },
      say: () => {},
      piped: async () => null,
      asks: false,
      window: null,
      paper: (words) => plainOn(terminal, words),
      env,
      cwd: home,
    }
    const exit = await run(['login', '--json', ...typed], terminal, { commands: COMMANDS, typedAs: 'cliux' })
    return { exit, out, last: JSON.parse(out.trim().split('\n').at(-1)!) }
  }
  return { server, home, env, signIn, run: (...typed: string[]) => cliux(typed, { env, cwd: home }) }
}
export const yes = (page: URL, back: (query: Record<string, string>) => Promise<number>) => back({ code: 'a-code-that-is-good-once', state: page.searchParams.get('state')! })
