// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { test } from 'node:test'
import asked from '../contract/bridge.json' with { type: 'json' }
import { Bridge, type Surface } from '../src/dev/bridge.ts'

/*
  Each question here was put to the bridge of Cliux itself, and its answer was
  written down. A plugin that works in `plugins dev` meets the same refusals,
  in the same words, on a site.
*/
type Asked = { surface: Surface; permissions: string[]; method: string; params?: unknown; value?: { nested?: number; letters?: number }; result?: unknown; error?: unknown; reached: unknown[] }

const made = ({ nested, letters }: NonNullable<Asked['value']>): unknown => {
  if (letters) return 'x'.repeat(letters)
  let deep: unknown = 1
  for (let i = 0; i < nested!; i += 1) deep = [deep]
  return deep
}

for (const { surface, permissions, method, params, value, ...expected } of asked as Asked[]) {
  test(`${surface}: ${method} ${JSON.stringify(value ?? params ?? null).slice(0, 70)}`, async () => {
    const reached: unknown[] = []
    const heard = (name: string, answer?: unknown) => (...given: unknown[]) => {
      reached.push([name, ...given])
      return answer as never
    }
    const answer = await new Promise<{ ok: boolean; result?: unknown; error?: unknown }>((done) =>
      new Bridge({
        surface,
        permissions,
        handshake: 'h',
        post: (message) => done(message as never),
        behind: { context: () => ({ surface }), settings: () => ({ text: 'Hello' }), resize: heard('resize'), offerLink: heard('offerLink'), token: async () => 'a-token', storage: { get: heard('get', Promise.resolve(1)), set: heard('set', Promise.resolve()), delete: heard('delete', Promise.resolve()), list: heard('list', Promise.resolve({ a: 1 })) } },
      }).receive({ cliux: 1, type: 'request', id: 'r', hs: 'h', method, params: value ? { ...(params as object), value: made(value) } : (params ?? null) })
    )
    const got = { ...(answer.ok ? { result: answer.result } : { error: answer.error }), reached: reached.map((one) => ((one as unknown[])[0] === 'set' ? (one as unknown[]).slice(0, 3) : one)) }
    assert.deepEqual(got, expected)
  })
}
