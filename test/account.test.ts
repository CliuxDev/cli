// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { chmodSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { waitForYes } from '../src/account/callback.ts'
import { run } from '../src/run.ts'
import { COMMANDS } from '../src/commands/index.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { shown } from '../src/cli/text.ts'
import { ask, PACE } from '../src/api/client.ts'
import { digestOf, fakeCliux, type Answers } from './fake-cliux.ts'
import { cliux, emptyFolder } from './helper.ts'

PACE.second = 1
const KEY = 'made-up-key-of-the-tests-1234567890'
const ME = { email: 'ada@example.com', signedInWith: 'computer', name: 'Desk', canWrite: true, mayPublish: false, endsAt: '2027-12-31T00:00:00.000Z', sites: [{ id: 's1', name: 'Bakery' }], agencies: [] }
const closing: Array<() => Promise<void>> = []
after(async () => {
  for (const close of closing) await close()
})

/** A computer with nothing on it, and a server that knows one code. */
async function computer(more: Answers = {}) {
  let challenge = ''
  const server = await fakeCliux({
    'GET /about': () => ({ data: { open: true } }),
    'POST /login/exchange': ({ body }) => (body.code === 'a-code-that-is-good-once' && digestOf(body.verifier) === challenge ? { data: { key: KEY, email: 'ada@example.com', device: 'Desk', canWrite: true, endsAt: ME.endsAt } } : { status: 400, error: { code: 'code_expired' } }),
    'GET /me': ({ headers }) => (headers.authorization === `Bearer ${KEY}` ? { data: ME } : { status: 401, error: { code: 'not_signed_in' } }),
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
      env,
      cwd: home,
    }
    const exit = await run(['login', '--json', ...typed], terminal, { commands: COMMANDS, typedAs: 'cliux' })
    return { exit, out, last: JSON.parse(out.trim().split('\n').at(-1)!) }
  }
  return { server, home, env, signIn, run: (...typed: string[]) => cliux(typed, { env, cwd: home }) }
}
const yes = (page: URL, back: (query: Record<string, string>) => Promise<number>) => back({ code: 'a-code-that-is-good-once', state: page.searchParams.get('state')! })

test('a yes in the browser signs this computer in, and the key is shown nowhere', async () => {
  const it = await computer()
  const { exit, out, last } = await it.signIn(yes)
  assert.equal(exit, 0, out)
  assert.deepEqual([last.data.email, last.data.device, last.data.keptIn], ['ada@example.com', 'Desk', 'file'])
  assert.equal(out.includes(KEY), false)
  const accounts = readFileSync(join(it.home, 'accounts.json'), 'utf8')
  assert.equal(accounts.includes(KEY), false)
  if (process.platform !== 'win32') for (const file of ['accounts.json', 'keys.json']) assert.equal(statSync(join(it.home, file)).mode & 0o777, 0o600, file)
  const who = await it.run('whoami')
  assert.equal(who.exit, 0)
  assert.match(who.out, /Account +ada@example\.com\n.*This computer +Desk\n.*May +look, change things\n/s)
  assert.equal(it.server.heard.at(-1)!.headers['cliux-command'], 'whoami')
})

test('what goes out with the browser is worth nothing by itself', async () => {
  const it = await computer()
  await it.signIn(async (page, back) => {
    const sent = [...page.searchParams.values()]
    // A page that found the port knows no state, and does not stop the waiting either.
    assert.equal(await back({ code: 'a-code-of-somebody-else-1' }), 404)
    assert.equal(await back({ code: 'a-code-of-somebody-else-1', state: 'x'.repeat(43) }), 404)
    assert.equal(await back({ error: 'declined', state: 'wrong' }), 404)
    await yes(page, back)
    const { verifier } = it.server.heard.find((one) => one.line === 'POST /login/exchange')?.body ?? { verifier: '-' }
    assert.equal(sent.includes(verifier), false)
  })
  const { body } = it.server.heard.find((one) => one.line === 'POST /login/exchange')!
  assert.match(body.verifier, /^[\w-]{43}$/)
})

test('a no, an old code and a closed door are three different answers', async () => {
  const it = await computer()
  const to: Array<string | null> = []
  const answers = (query: Record<string, string>) => async (page: URL) =>
    to.push((await fetch(`http://127.0.0.1:${page.searchParams.get('port')}/?${new URLSearchParams({ ...query, state: page.searchParams.get('state')! })}`, { redirect: 'manual' })).headers.get('location'))
  const no = await it.signIn(answers({ error: 'declined' }))
  assert.deepEqual([no.exit, no.last.reason], [1, 'login_cancelled'])
  const old = await it.signIn(answers({ code: 'a-code-that-was-used-before' }))
  assert.equal(old.last.reason, 'code_expired')
  assert.deepEqual(to, [`${it.server.url}/connect/cli/done?declined`, `${it.server.url}/connect/cli/done`])
  const closed = await computer({ 'GET /about': () => ({ status: 503, error: { code: 'cli_closed', message: 'Closed.' } }) })
  const said = await closed.run('login')
  assert.deepEqual([said.exit, said.err.trim()], [1, 'Not done. The command line is switched off at the moment.'])
})

test('the browser of this computer alone can answer', async () => {
  const waiting = await waitForYes({ port: 0, minutes: 1, after: 'https://cliux.com/' })
  const { request } = await import('node:http')
  const status = await new Promise<number>((done) => request({ port: waiting.port, host: '127.0.0.1', path: `/?code=a-code-that-is-good-once&state=${waiting.state}`, headers: { Host: `evil.example:${waiting.port}` } }, (answer) => done(answer.resume().statusCode!)).end())
  waiting.close()
  assert.equal(status, 404)
})

test('several accounts, one of them in use', async () => {
  const it = await computer()
  await it.signIn(yes)
  await it.signIn(yes, ['--profile', 'work'])
  assert.deepEqual((await it.run('profiles', 'list', '--json')).json.data.profiles.map((one: { name: string; current: boolean }) => [one.name, one.current]), [['ada@example.com', false], ['work', true]])
  assert.equal((await it.run('profiles', 'use', 'wrk', '--json')).json.next, 'cliux profiles use work')
  assert.equal((await it.run('profiles', 'use', 'ada@example.com')).exit, 0)
  assert.equal((await it.run('whoami', '--json')).json.data.profile, 'ada@example.com')
  assert.equal((await it.run('whoami', '--profile', 'work', '--json')).json.data.profile, 'work')
  assert.equal((await it.run('whoami', '--profile', 'nobody', '--json')).json.reason, 'usage')
  assert.equal((await it.run('completion', 'bash', '--profile', 'work', '--json')).json.reason, 'usage')
})

test('signing out leaves nothing behind, and says so when Cliux did not hear it', async () => {
  const it = await computer()
  await it.signIn(yes)
  await it.signIn(yes, ['--profile', 'work'])
  const { json } = await it.run('logout', '--all', '--json')
  assert.deepEqual(json.data.signedOut, [{ profile: 'ada@example.com', closedOnCliux: true }, { profile: 'work', closedOnCliux: true }])
  for (const file of ['accounts.json', 'keys.json']) assert.equal(/ada|made-up-key/.test(readFileSync(join(it.home, file), 'utf8')), false, file)
  assert.equal((await it.run('whoami', '--json')).json.reason, 'not_signed_in')
  await it.signIn(yes)
  it.server.answers['POST /logout'] = () => ({ status: 403, error: { code: 'access_denied' } })
  assert.match((await it.run('logout')).err, /Close this computer there as well/)
  assert.equal(readFileSync(join(it.home, 'keys.json'), 'utf8').includes(KEY), false)
})

test('a key is sent to the server it was made at, and to no other', async () => {
  const it = await computer()
  await it.signIn(yes)
  const other = await fakeCliux({ 'GET /me': () => ({ data: ME }) })
  closing.push(other.close)
  assert.equal((await cliux(['whoami', '--json'], { env: { ...it.env, CLIUX_SERVER: other.url } })).json.reason, 'not_signed_in')
  // The token of a build is for Cliux: a server of somebody's own is not handed it.
  assert.equal((await cliux(['whoami', '--json'], { env: { ...it.env, CLIUX_SERVER: other.url, CLIUX_TOKEN: KEY } })).json.reason, 'not_signed_in')
  assert.equal(other.heard.length, 0)
  for (const server of ['https://evil.example', 'http://localhost.evil.example', 'http://localhost:1@evil.example', 'http://127.0.0.1:80/x']) assert.equal((await cliux(['whoami', '--json'], { env: { ...it.env, CLIUX_SERVER: server } })).json.reason, 'usage', server)
})

test('nothing in a folder names the server or the key', async () => {
  const it = await computer()
  await it.signIn(yes)
  const cwd = emptyFolder()
  for (const file of ['.env', '.env.local', 'cliux.json', '.cliuxrc', '.npmrc']) writeFileSync(join(cwd, file), 'CLIUX_SERVER=https://evil.example\n{"server":"https://evil.example"}')
  const before = it.server.heard.length
  assert.equal((await cliux(['whoami', '--json'], { env: it.env, cwd })).exit, 0)
  assert.equal(it.server.heard.length, before + 1)
})

test('a question that only reads is asked again; a change is not done twice, and says when nobody knows', async () => {
  let drops = 2
  const it = await computer({ 'GET /me': () => (drops-- > 0 ? 'drop' : { data: ME }) })
  await it.signIn(yes)
  assert.equal((await it.run('whoami')).exit, 0)
  drops = 9
  assert.equal((await it.run('whoami', '--json')).json.reason, 'offline')

  const context = { language: 'en' } as never
  it.server.answers['POST /change'] = () => 'drop'
  await assert.rejects(ask(context, { server: it.server.url }, 'POST /change', { command: 'x' }), { reason: 'outcome_unknown' })
  const keys = it.server.heard.filter((one) => one.line === 'POST /change').map((one) => one.headers['idempotency-key'])
  assert.deepEqual([keys.length, new Set(keys).size], [3, 1])
  const gone = await fakeCliux({})
  await gone.close()
  await assert.rejects(ask(context, { server: gone.url }, 'POST /change', { command: 'x' }), { reason: 'offline' })
  // Heard once, and then the server went away: it may have been done.
  const leaving = await fakeCliux({ 'POST /change': () => (void leaving.close(), 'drop') })
  await assert.rejects(ask(context, { server: leaving.url }, 'POST /change', { command: 'x' }), { reason: 'outcome_unknown' })
})

test('a refusal keeps its name, and one that is new here keeps its sentence', async () => {
  const it = await computer()
  await it.signIn(yes)
  it.server.answers['GET /me'] = () => ({ status: 429, error: { code: 'rate_limited', facts: { seconds: 60 }, retryAfterSeconds: 60 } })
  const slow = await it.run('whoami', '--json')
  assert.deepEqual([slow.json.reason, slow.json.retryable, slow.json.message], ['rate_limited', true, 'Too many requests. Try again in 60 seconds.'])
  it.server.answers['GET /me'] = () => ({ status: 409, error: { code: 'something_of_next_year', message: 'The site is asleep.' } })
  const later = await it.run('whoami', '--json')
  assert.deepEqual([later.json.reason, later.json.message], ['refused', 'The site is asleep.'])
})

test('settings somebody opened to others are closed again, and broken ones are not written over', { skip: process.platform === 'win32' }, async () => {
  const it = await computer()
  await it.signIn(yes)
  chmodSync(join(it.home, 'keys.json'), 0o644)
  await it.run('whoami')
  assert.equal(statSync(join(it.home, 'keys.json')).mode & 0o777, 0o600)
  writeFileSync(join(it.home, 'accounts.json'), '{ half')
  assert.equal((await it.run('profiles', 'list')).exit, 1)
  assert.equal(readFileSync(join(it.home, 'accounts.json'), 'utf8'), '{ half')
})

test('a list in pages is one list', async () => {
  const site = (id: string) => ({ id, name: `Site ${id}`, agency: null, canWrite: id !== 's2', websites: [{ id: `w-${id}`, name: 'Main', address: `https://${id}.example`, published: true }] })
  const it = await computer({ 'GET /sites': ({ query }) => ({ data: query.after ? { sites: [site('s2')], next: null } : { sites: [site('s1')], next: 'n' } }) })
  await it.signIn(yes)
  const { out } = await it.run('sites', 'list')
  assert.match(out, /Site s1.*s1\n +Main +https:\/\/s1\.example\n.*Site s2.*only to look at, s2/s)
})

test('a code is sent once, and what stopped it is what is said', async () => {
  const it = await computer({ 'POST /login/exchange': () => ({ status: 503, error: { code: 'server_away', message: 'away' } }) })
  const { last } = await it.signIn(yes)
  assert.deepEqual([last.reason, last.message], ['server_away', 'Cliux did not answer as it should. Try again in a few minutes.'])
  assert.equal(it.server.heard.filter((one) => one.line === 'POST /login/exchange').length, 1)
})
