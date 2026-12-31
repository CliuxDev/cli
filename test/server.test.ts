// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { createPublicKey, verify, type JsonWebKey } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { frameRules, serve } from '../src/dev/server.ts'
import type { DevManifest, DevState } from '../src/dev/state.ts'
import { wordsOf } from '../src/words/index.ts'
import { starter } from './helper.ts'

const folder = starter('both')
writeFileSync(join(folder, '.env'), 'KEY=1')
const changes: DevState['checked'][] = []
const server = await serve({ folder, port: 0, words: wordsOf('en'), language: 'en', changed: (checked) => void changes.push(checked) })
after(() => server.close())
const page = await (await fetch(server.url)).text()
const secret = /"secret":"([^"]+)"/.exec(page)![1]!
const state = async () => (await (await fetch(`${server.url}state`, { headers: { 'X-Cliux-Dev': secret } })).json()) as DevState

/** A request with a name in `Host` of our choosing, which `fetch` does not allow. */
const answered = (url: string, headers: Record<string, string>) => new Promise<number>((done) => request(url, { headers }, (response) => done(response.resume().statusCode!)).end())

test('a site that points its own name at this computer is not answered', async () => {
  const { files } = await state()
  const { port } = new URL(server.url)
  assert.equal(await answered(server.url, { Host: `127.0.0.1:${port}` }), 200)
  assert.equal(await answered(server.url, { Host: `localhost:${port}` }), 200)
  assert.equal(await answered(server.url, { Host: `evil.example:${port}` }), 404)
  assert.equal(await answered(`${files}widget.html`, { Host: `evil.example:${new URL(files).port}` }), 404)
})

test('what changes something wants the secret of the page', async () => {
  for (const [path, body] of [['state', undefined], ['settings', '{}'], ['storage', '{"do":"clear"}'], ['token', '{}']] as const) {
    assert.equal((await fetch(`${server.url}${path}`, body ? { method: 'POST', body } : {})).status, 403, path)
  }
})

test('the files are served as Cliux serves them, and only the ones of the zip', async () => {
  const { files, manifest } = await state()
  const widget = await fetch(`${files}widget.html`)
  assert.equal(widget.status, 200)
  assert.equal(widget.headers.get('content-security-policy'), frameRules(new URL(files).origin, files.split('/').at(-2)!, manifest, [new URL(server.url).origin, new URL(server.url).origin.replace('127.0.0.1', 'localhost')]))
  assert.match(widget.headers.get('content-security-policy')!, /^sandbox allow-scripts allow-forms; default-src 'none'; /)
  assert.equal(widget.headers.get('x-content-type-options'), 'nosniff')
  for (const path of ['.env', '../.env', '%2e%2e/.env', '..%2f..%2fetc/hosts', 'nothing.js']) assert.equal((await fetch(files + path)).status, 404, path)
  assert.equal((await fetch(`${new URL(files).origin}/api/plugin-assets/another-key/widget.html`)).status, 404)
  assert.equal(await answered(`${files}widget.html`, { 'Sec-Fetch-Dest': 'document' }), 403)
  assert.equal(await (await fetch(`${new URL(files).origin}/api/plugin-sdk/v1.js`)).text(), readFileSync(new URL('../assets/sdk/v1.js', import.meta.url), 'utf8'))
})

test('a host of the manifest is let through, and no other', () => {
  const manifest = { surfaces: {}, network: { connect: ['api.example.org'] } } as unknown as DevManifest
  const rules = frameRules('http://127.0.0.1:1', 'k', manifest, [])
  assert.match(rules, /connect-src http:\/\/127\.0\.0\.1:1\/api\/plugin-assets\/k\/ https:\/\/api\.example\.org;/)
  assert.match(rules, /form-action https:\/\/api\.example\.org;/)
  assert.match(frameRules('http://127.0.0.1:1', 'k', null, []), /form-action 'none';/)
})

test('a token holds with the keys of this run, and names the plugin', async () => {
  const { token } = (await (await fetch(`${server.url}token`, { method: 'POST', headers: { 'X-Cliux-Dev': secret }, body: '{"role":"viewer"}' })).json()) as { token: string }
  const { keys } = (await (await fetch(`${server.url}keys`)).json()) as { keys: Array<JsonWebKey & { kid: string }> }
  const [head, claims, signature] = token.split('.') as [string, string, string]
  const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
  const key = keys.find((one) => one.kid === read(head).kid)!
  assert.equal(verify(null, Buffer.from(`${head}.${claims}`), createPublicKey({ key: key as never, format: 'jwk' }), Buffer.from(signature, 'base64url')), true)
  assert.deepEqual([read(claims).aud, read(claims).role, read(claims).exp - read(claims).iat], ['cliux:plugin-console:opening-hours', 'viewer', 300])
})

test('a saved file is told, and one that is left out is not', async () => {
  const told = async (work: () => void) => {
    const before = changes.length
    work()
    for (let i = 0; i < 40 && changes.length === before; i += 1) await new Promise((done) => setTimeout(done, 25))
    return changes.length - before
  }
  mkdirSync(join(folder, '.cliux'), { recursive: true })
  assert.equal(await told(() => writeFileSync(join(folder, 'widget.css'), 'body { color: red }')), 1)
  assert.equal(await told(() => writeFileSync(join(folder, '.cliux/dev.json'), '{}')), 0)
  assert.equal(await told(() => writeFileSync(join(folder, 'manifest.json'), '{ broken')), 1)
  assert.equal(changes.at(-1)!.errors[0]!.code, 'manifest')
  assert.equal((await state()).manifest, null)
})
