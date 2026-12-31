// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { test } from 'node:test'
import platform from '../contract/plugin-platform.json' with { type: 'json' }
import { Bridge, offerable, Refused, type Behind, type Heard } from '../src/dev/bridge.ts'
import { valuesOf, type Field } from '../src/dev/fields.ts'
import { DevStore } from '../src/dev/store.ts'
import { emptyFolder } from './helper.ts'

const HS = 'abcdefghijklmnop'
const behind: Behind = {
  context: () => ({ surface: 'widget' }),
  settings: () => ({ a: 1 }),
  resize: () => {},
  offerLink: () => {},
  storage: { get: async (scope, key) => `${scope}/${key}`, set: async () => {}, delete: async () => {}, list: async () => ({}) },
  token: async () => 'signed',
}

/** Asks one question and gives the answer: the result, or 'code: message'. */
function asked(surface: 'widget' | 'console', permissions: string[] = ['storage'], over: Partial<Behind> = {}) {
  const answers = new Map<string, (answer: any) => void>()
  const heard: Heard[] = []
  let now = 0
  let last = 0
  const bridge = new Bridge({ surface, permissions, handshake: HS, behind: { ...behind, ...over }, now: () => now, heard: (one) => heard.push(one), post: (message) => answers.get((message as { id: string }).id)?.(message) })
  const ask = (method: string, params?: unknown) =>
    new Promise<unknown>((done) => {
      const id = `r${(last += 1)}`
      answers.set(id, ({ ok, result, error }) => done(ok ? result : `${error.code}: ${error.message}`))
      bridge.receive({ cliux: 1, type: 'request', id, method, params: params ?? null, hs: HS })
    })
  return { bridge, ask, heard, later: (milliseconds: number) => (now += milliseconds) }
}

test('each surface is answered what it may ask, and refused the rest by the names of the contract', async () => {
  for (const surface of ['widget', 'console'] as const) {
    const { ask } = asked(surface)
    for (const { name, ...may } of platform.sdk.methods) {
      const params = { key: 'a', value: 1, height: 100, url: 'https://example.com' }
      const answer = String(await ask(name, params))
      assert.equal(answer.startsWith('not-allowed'), !may[surface], `${name} for a ${surface}: ${answer}`)
    }
  }
  assert.match(String(await asked('console').ask('storage.drop')), /^unknown-method/)
  assert.equal(await asked('widget', []).ask('storage.get', { key: 'a' }), 'needs-permission: storage.get needs the "storage" permission in the manifest.')
})

test('a key, a value, a scope and a height are held to the limits', async () => {
  const { ask } = asked('console')
  let deep: unknown = 1
  for (let i = 0; i < 65; i += 1) deep = [deep]
  for (const [method, params] of [
    ['storage.get', { key: '-a' }],
    ['storage.get', { key: 'a'.repeat(101) }],
    ['storage.get', { key: 'a', scope: 'private' }],
    ['storage.set', { key: 'a' }],
    ['storage.set', { key: 'a', value: 'x'.repeat(32 * 1024) }],
    ['storage.set', { key: 'a', value: deep }],
    ['ui.resize', { height: 0 }],
    ['ui.resize', { height: '100' }],
    ['ui.openLink', { url: 'http://example.com' }],
  ] as const) assert.match(String(await ask(method, params)), /^bad-params/, JSON.stringify([method, params]).slice(0, 80))
  assert.equal(await ask('storage.get', { key: 'a' }), 'console/a')
  assert.equal(await asked('widget').ask('storage.get', { key: 'a' }), 'public/a')
  assert.match(String(await asked('widget').ask('storage.get', { key: 'a', scope: 'console' })), /^bad-params/)
})

test('the fifty-first call of a second and the thirty-third open one are refused', async () => {
  const quick = asked('console')
  const answers = await Promise.all(Array.from({ length: 25 }, () => quick.ask('settings.get')))
  assert.equal(answers.filter((one) => typeof one === 'string').length, 0)
  await Promise.all(Array.from({ length: 25 }, () => quick.ask('settings.get')))
  assert.match(String(await quick.ask('settings.get')), /^rate-limited/)
  quick.later(1000)
  assert.deepEqual(await quick.ask('settings.get'), { a: 1 })
  const slow = asked('console', ['storage'], { storage: { ...behind.storage, get: () => new Promise(() => {}) } })
  for (let i = 0; i < 32; i += 1) void slow.ask('storage.get', { key: 'a' })
  assert.match(String(await slow.ask('settings.get')), /^too-many-pending/)
})

test('a message without the secret of the frame is nobody’s, and a fault of ours tells nothing', async () => {
  const { bridge, heard, ask } = asked('console', ['storage'], { storage: { ...behind.storage, list: async () => { throw new Error('/Users/someone/private') } } })
  bridge.receive({ cliux: 1, type: 'request', id: 'x', method: 'settings.get', hs: 'another-one-entirely' })
  bridge.receive('hello')
  bridge.receive(null)
  assert.equal(heard.length, 0)
  assert.equal(await ask('storage.list'), 'failed: The request failed.')
  bridge.close()
  bridge.receive({ cliux: 1, type: 'request', id: 'x', method: 'settings.get', hs: HS })
  assert.equal(heard.length, 1)
})

test('only a link that opens nothing by itself is offered', () => {
  assert.equal(offerable(' https://example.com/a b '), 'https://example.com/a%20b')
  assert.equal(offerable('mailto:a@example.com?subject=Hi there&body=x'), 'mailto:a@example.com?subject=Hi%20there&body=x')
  assert.equal(offerable('tel:+90 (212) 000-00'), 'tel:+9021200000')
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'https://a:b@example.com', 'mailto:a@example.com,b@example.com', 'mailto:a@example.com?bcc=b@example.com', 'mailto:a@example.com%2Cb@example.com', 'https://exam\u0000ple.com', 'data:text/html,x', '']) assert.equal(offerable(bad), null, bad)
})

test('a setting always has a value its type allows', () => {
  const fields: Field[] = [
    { key: 'n', label: 'N', type: 'number', min: 2, max: 5 },
    { key: 'b', label: 'B', type: 'boolean' },
    { key: 's', label: 'S', type: 'select', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] },
    { key: 'c', label: 'C', type: 'color' },
    { key: 'u', label: 'U', type: 'url', default: 'https://example.com' },
    { key: 't', label: 'T', type: 'text', maxLength: 3 },
  ]
  assert.deepEqual(valuesOf(fields, {}), { n: 2, b: false, s: 'x', c: '#000000', u: 'https://example.com', t: '' })
  assert.deepEqual(valuesOf(fields, { n: 9, b: true, s: 'z', c: 'red', u: 'http://a.b', t: 'long' }), { n: 5, b: true, s: 'x', c: '#000000', u: 'https://example.com', t: 'lon' })
})

test('the storage has the room of the real one, and is there again after a restart', () => {
  const folder = emptyFolder()
  const store = new DevStore(folder)
  store.set('public', 'hours', { open: true })
  assert.deepEqual(new DevStore(folder).storage.public, { hours: { open: true } })
  const code = (work: () => void) => {
    try {
      work()
    } catch (error) {
      return (error as Refused).code
    }
    return 'ok'
  }
  for (let i = 1; i < platform.storage.public.maxKeys; i += 1) store.set('public', `k${i}`, i)
  assert.equal(code(() => store.set('public', 'one-more', 1)), 'quota-exceeded')
  assert.equal(code(() => store.set('public', 'hours', 2)), 'ok')
  assert.equal(code(() => store.set('console', 'a', 'x\0')), 'bad-params')
  const large = new DevStore(emptyFolder())
  const value = 'x'.repeat(30_000)
  assert.deepEqual(Array.from({ length: 9 }, (_, i) => code(() => large.set('public', `k${i}`, value))).at(-1), 'quota-exceeded')
})
