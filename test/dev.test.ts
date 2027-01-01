// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { test } from 'node:test'
import type { Terminal } from '../src/cli/terminal.ts'
import { plainOn } from '../src/cli/plain.ts'
import { shown } from '../src/cli/text.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { run } from '../src/run.ts'
import { linked, website } from './code-site.ts'
import { closing } from './computer.ts'
import type { Answers } from './fake-cliux.ts'

const HOME = { id: 'page:p1', kind: 'page', name: 'Home', address: '' } as const
const TEAM = { id: 'page:p2', kind: 'page', name: 'Team <b>', address: 'team' } as const
const SITE = { id: 'site', kind: 'site', name: 'masterPage.js' } as const
const PRICES = { id: 'module:m1', kind: 'public', name: 'prices.js' } as const
const MENU = { id: 'module:m2', kind: 'public', name: 'menu.js' } as const
const GRID = { id: 'module:m3', kind: 'canvas', name: 'grid.canvas.js' } as const
const full = () => website('w1', [{ ...SITE, code: '// every page\n' }, { ...HOME, code: "import { p } from 'public/prices'\n" }, TEAM, { ...PRICES, code: 'export const p = 1\n' }, { ...MENU, code: 'export const m = 1\n' }, { ...GRID, code: '// grid\n' }])

const DRAW = 'POST /sites/s1/websites/w1/code/draw'
/** A linked folder with the code in it, and `cliux dev` running there until the test is over. */
async function opened(site = full(), more: Answers = {}, typed: string[] = []) {
  const draws: any[] = []
  const it = await linked(site, {
    [DRAW]: ({ body }) => (draws.push(body), { data: { page: { id: body.page, name: 'x' }, html: `<html><body><p>${body.page} ${body.item ?? ''}</p></body></html>` } }),
    'GET /api/ws-rt/runtime.js': () => ({ file: 'runtime', type: 'text/javascript', cache: 'public, max-age=60' }),
    'GET /_next/image': () => ({ file: 'picture', type: 'image/webp' }),
    'POST /api/ws-rt/cms/w1/find': () => ({ data: [{ name: 'Ada' }] }),
    ...more,
  })
  await it.run('code', 'pull')
  return { ...it, draws, start: () => started(it, typed) }
}

async function started({ cwd, env }: { cwd: string; env: Record<string, string> }, typed: string[]) {
  const said: any[] = []
  let ready!: (url: string) => void
  const url = new Promise<string>((done) => (ready = done))
  const terminal: Terminal = {
    result(text) {
      const one = JSON.parse(shown(text, false))
      said.push(one)
      if (one.event === 'ready') ready(one.url)
    },
    say: () => {},
    piped: async () => null,
    asks: false,
    window: null,
    paper: (words) => plainOn(terminal, words),
    env,
    cwd,
  }
  const ended = run(['dev', '--port', '0', '--json', ...typed], terminal, { commands: COMMANDS, typedAs: 'cliux' })
  // One that fails half way leaves no server behind that keeps the tests from ending.
  let over = false
  void ended.then(() => (over = true))
  closing.push(async () => {
    if (!over) process.emit('SIGINT', 'SIGINT')
    await ended
  })
  const at = await Promise.race([url, ended.then(() => Promise.reject(new Error(JSON.stringify(said))))])
  return {
    url: at,
    said,
    get: async (path: string, init?: RequestInit) => {
      const answer = await fetch(at + path, init)
      return { status: answer.status, headers: answer.headers, text: await answer.text() }
    },
    async stop() {
      process.emit('SIGINT', 'SIGINT')
      return { exit: await ended, last: said.at(-1) }
    },
  }
}
const until = async (what: () => boolean) => {
  for (let i = 0; i < 80 && !what(); i += 1) await new Promise((done) => setTimeout(done, 25))
  assert.ok(what())
}

test('a page is drawn with what is changed in the files, and with nothing that is the same', async () => {
  const it = await opened()
  const dev = await it.start()
  assert.match((await dev.get('')).text, /page:p1/)
  assert.deepEqual(it.draws.at(-1), { page: 'page:p1', modules: [] })
  it.write('code/masterPage.js', '// mine\r\n')
  it.write('code/pages/team.js', '// team\n')
  it.write('code/public/prices.js', 'export const p = 2\n')
  it.write('code/public/fresh.js', 'export const f = 1\n')
  it.write('code/canvas/grid.canvas.js', '// mine\n')
  it.write('code/pages/nobody.js', '// of no page\n')
  await dev.get('team')
  assert.deepEqual(it.draws.at(-1), { page: 'page:p2', site: '// mine\n', code: '// team\n', modules: [{ name: 'fresh.js', code: 'export const f = 1\n' }, { name: 'prices.js', code: 'export const p = 2\n' }] })
  await dev.get('')
  assert.equal('code' in it.draws.at(-1), false)
  const { exit, last } = await dev.stop()
  assert.deepEqual([exit, last.status, last.data.website.name], [0, 'ok', 'Main'])
})

test('what is newer on Cliux is shown as it is there, and mine where both changed', async () => {
  const site = full()
  const it = await opened(site)
  site.panel('prices.js', 'export const p = 9\n')
  site.panel('menu.js', 'export const m = 9\n')
  it.write('code/public/menu.js', 'export const m = 2\n')
  const dev = await it.start()
  await dev.get('')
  assert.deepEqual(it.draws.at(-1).modules, [{ name: 'menu.js', code: 'export const m = 2\n' }])
  await dev.stop()
})

test('an address opens its page, the record of a template, or says there is none', async () => {
  const site = full()
  const it = await opened(site)
  const dev = await it.start()
  await dev.get('team/ada')
  assert.deepEqual([it.draws.at(-1).page, it.draws.at(-1).item], ['page:p2', 'ada'])
  const none = await dev.get('nowhere')
  assert.equal(none.status, 404)
  assert.match(none.text, /<a href="\/team">Team &lt;b><\/a>/)
  assert.match(none.text, /_cliux\/changed/)
  // A page that was made since is found.
  site.held.push({ id: 'page:p3', kind: 'page', name: 'New', address: 'new', code: null, by: null, from: null, sent: null })
  assert.match((await dev.get('new')).text, /page:p3/)
  await dev.stop()
})

test('an open page is told of a change, with what is wrong with it', async () => {
  const it = await opened()
  const dev = await it.start()
  const { body } = await fetch(`${dev.url}_cliux/changed`)
  const reader = body!.getReader()
  let heard = ''
  void (async () => {
    for (let part = await reader.read(); !part.done; part = await reader.read()) heard += new TextDecoder().decode(part.value)
  })().catch(() => {})
  await until(() => heard.includes('open'))
  it.write('code/pages/home.js', "import { x } from 'public/none'\n")
  await until(() => heard.includes('event: changed'))
  const [{ errors }] = dev.said.filter(({ event }) => event === 'changed')
  assert.deepEqual(errors.map((one: any) => [one.file, one.rule]), [['code/pages/home.js', 'import_missing']])
  // Saved again as it was: nothing to show.
  const told = dev.said.length
  it.write('code/pages/home.js', "import { x } from 'public/none'\n")
  await new Promise((done) => setTimeout(done, 300))
  assert.equal(dev.said.length, told)
  await dev.stop()
})

test('what a page is made of comes from Cliux as any visitor would ask for it', async () => {
  const it = await opened()
  const dev = await it.start()
  const runtime = await dev.get('api/ws-rt/runtime.js?v=1', { headers: { Cookie: 'mine=1', Authorization: 'Bearer x' } })
  assert.deepEqual([runtime.text, runtime.headers.get('cache-control'), runtime.headers.get('set-cookie')], ['runtime', 'public, max-age=60', null])
  assert.equal((await dev.get('_next/image?url=%2Fa.png&w=64&q=75')).text, 'picture')
  const read = await dev.get('api/ws-rt/cms/w1/find', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Ws-Site-Token': 't' }, body: '{"collection":"team"}' })
  assert.match(read.text, /Ada/)
  const asked = it.server.heard.filter(({ line }) => /_next|ws-rt/.test(line))
  assert.deepEqual(asked.map(({ line }) => line), ['GET /api/ws-rt/runtime.js', 'GET /_next/image', 'POST /api/ws-rt/cms/w1/find'])
  assert.deepEqual(asked[1]!.query, { url: '/a.png', w: '64', q: '75' })
  assert.deepEqual([asked[2]!.headers['x-ws-site-token'], asked[2]!.body], ['t', { collection: 'team' }])
  for (const { headers } of asked) assert.deepEqual([headers.authorization, headers.cookie], [undefined, undefined])
  await dev.stop()
})

test('nothing else goes on from here, and it is said once', async () => {
  const it = await opened()
  const dev = await it.start()
  const before = it.server.heard.length
  for (const [method, path] of [['POST', 'api/forms/submit'], ['POST', 'api/forms/submit'], ['POST', 'team'], ['GET', 'api/member/me?subAccountId=1'], ['GET', 'api/cli/v1/me'], ['POST', 'api/ws-rt/cms/w1/insert'], ['POST', 'api/ws-exec/w1/pay'], ['GET', 'api/picture.png'], ['GET', '_next/data/x'], ['PUT', 'api/ws-rt/runtime.js'], ['GET', 'api/ws-rt/runtime.js%2F..%2F..%2Fcli/v1/me']] as const) {
    assert.equal((await dev.get(path, { method })).status, 403, `${method} ${path}`)
  }
  assert.equal(it.server.heard.length, before)
  const kept = dev.said.filter(({ event }) => event === 'kept').map(({ what }) => what)
  assert.deepEqual([kept.length, kept[0]], [10, 'POST /api/forms/submit'])
  await dev.stop()
})

test('a site that points its own name at this computer is not answered, and none can frame it', async () => {
  const it = await opened()
  const dev = await it.start()
  const { port } = new URL(dev.url)
  const as = (Host: string) => new Promise<number>((done) => request(dev.url, { headers: { Host } }, (response) => done(response.resume().statusCode!)).end())
  assert.deepEqual([await as(`evil.example:${port}`), await as(`localhost:${port}`)], [404, 200])
  const { headers } = await dev.get('')
  assert.deepEqual([headers.get('content-security-policy'), headers.get('access-control-allow-origin')], ["frame-ancestors 'self'", null])
  await dev.stop()
})

test('a page Cliux refuses is said on the page, and drawn once that is put right', async () => {
  let away = true
  const it = await opened(full(), { [DRAW]: ({ body }) => (away ? { status: 413, error: { code: 'too_large', facts: { what: 'file', file: '<Home>', kb: 300, most: 256 } } } : { data: { page: { id: body.page, name: 'x' }, html: '<body>drawn</body>' } }) })
  const dev = await it.start()
  const refused = await dev.get('')
  assert.deepEqual([refused.status, /&lt;Home>/.test(refused.text), dev.said.at(-1).event, dev.said.at(-1).reason], [502, true, 'not_shown', 'too_large'])
  away = false
  assert.match((await dev.get('')).text, /drawn<script>/)
  await dev.stop()
})

test('a line that breaks while a page is drawn is no doubt about what was done', async () => {
  const it = await opened(full(), { [DRAW]: () => 'drop' })
  const dev = await it.start()
  assert.equal((await dev.get('')).status, 502)
  assert.equal(dev.said.at(-1).reason, 'offline')
  await dev.stop()
})

test('two pages that open at once are drawn one after the other', async () => {
  let now = 0
  const together: number[] = []
  const it = await opened(full(), {
    [DRAW]: async ({ body }) => {
      together.push((now += 1))
      await new Promise((done) => setTimeout(done, 30))
      now -= 1
      return body.page === 'page:p2' ? { status: 409, error: { code: 'cannot', message: 'no' } } : { data: { page: { id: body.page, name: 'x' }, html: '<body></body>' } }
    },
  })
  const dev = await it.start()
  const all = await Promise.all([dev.get(''), dev.get('team'), dev.get('')])
  // One that is refused does not hold up the next, and says where else to go.
  assert.deepEqual([all.map(({ status }) => status), together], [[200, 404, 200], [1, 1, 1]])
  assert.match(all[1]!.text, /<a href="\/">Home<\/a>/)
  await dev.stop()
})

test('without the code in the folder, or without a website, it says what to do first', async () => {
  const it = await linked(full())
  const missing = await it.ask('dev')
  assert.deepEqual([missing.reason, missing.next], ['folder_missing', 'cliux code pull'])
  it.remove('cliux.json')
  assert.equal((await it.ask('dev')).reason, 'not_linked')
})
