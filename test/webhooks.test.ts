// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import contract from '../contract/webhook.json' with { type: 'json' }
import { signed, verdictOn } from '../src/webhook/signature.ts'
import { cliux, emptyFolder } from './helper.ts'

const { example } = contract
const env = { CLIUX_WEBHOOK_SECRET: example.secret }

test('a delivery the product signed is signed the same here', () => {
  assert.equal(signed(example.secret, example.body, example.at), example.signature)
  const on = (now: number, body = example.body, header = example.signature, secret = example.secret) => verdictOn(secret, body, header, now, contract.toleranceSeconds).why
  assert.equal(on(example.at + 300), 'valid')
  assert.equal(on(example.at + 301), 'too_old')
  assert.equal(on(example.at - 301), 'from_the_future')
  assert.equal(on(example.at, `${example.body} `), 'other_secret_or_body')
  assert.equal(on(example.at, example.body, example.signature, 'cxwh_another'), 'other_secret_or_body')
  assert.equal(on(example.at, example.body, 'v1=abc'), 'not_a_signature')
})

let got: { headers: IncomingHttpHeaders; body: string }[] = []
let status = 200
const receiver = createServer(async (request, response) => {
  let body = ''
  for await (const part of request) body += part
  got.push({ headers: request.headers, body })
  response.writeHead(status).end()
})
await new Promise<void>((done) => receiver.listen(0, '127.0.0.1', done))
after(() => receiver.close())
const url = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/hook`

test('a test delivery arrives as Cliux sends one, and its signature holds', async () => {
  got = []
  const { exit, json } = await cliux(['webhooks', 'send', url, '--json'], { env })
  assert.equal(exit, 0)
  assert.equal(json.data.status, 200)
  const [one] = got
  assert.equal(one!.headers['x-cliux-event'], 'form.submitted')
  assert.equal(JSON.parse(one!.body).submission.answers[0].name, 'name')
  const verified = await cliux(['webhooks', 'verify', '--signature', String(one!.headers['x-cliux-signature']), '--json'], { env, piped: Buffer.from(one!.body) })
  assert.equal(verified.exit, 0)
  assert.equal(verified.json.data.valid, true)
})

test('an own body is sent to the byte', async () => {
  got = []
  const cwd = emptyFolder()
  writeFileSync(join(cwd, 'body.json'), '{ "a" : 1 }\n')
  await cliux(['webhooks', 'send', url, '--body', 'body.json'], { env, cwd })
  assert.equal(got[0]!.body, '{ "a" : 1 }\n')
})

test('a dry run sends nothing and shows all of it', async () => {
  got = []
  const { exit, json } = await cliux(['webhooks', 'send', url, '--dry-run', '--json'], { env })
  assert.deepEqual([exit, got.length, json.data.sent], [0, 0, false])
  assert.match(json.data.headers['X-Cliux-Signature'], /^t=\d+,v1=[0-9a-f]{64}$/)
})

test('a receiver that says no is a refusal with its answer', async () => {
  status = 500
  const { exit, json } = await cliux(['webhooks', 'send', url, '--json'], { env })
  status = 200
  assert.deepEqual([exit, json.reason, json.retryable, json.data.status], [1, 'receiver_refused', true, 500])
})

test('nothing is sent off this computer', async () => {
  for (const address of ['https://example.com/hook', 'http://127.0.0.1.example.com/', 'http://10.0.0.1/', 'ftp://localhost/', 'http://user:pw@localhost/', 'localhost:3000']) {
    assert.equal((await cliux(['webhooks', 'send', address, '--json'], { env })).json.reason, 'not_local', address)
  }
  assert.equal((await cliux(['webhooks', 'send', 'http://localhost:1/', '--json'], { env })).json.reason, 'no_answer')
})

test('the secret is asked for by its name and never shown', async () => {
  const missing = await cliux(['webhooks', 'send', url, '--json'])
  assert.deepEqual([missing.exit, missing.json.reason], [2, 'usage'])
  assert.match(missing.json.message!, /CLIUX_WEBHOOK_SECRET/)
  const cwd = emptyFolder()
  writeFileSync(join(cwd, 'body.json'), JSON.stringify({ leak: example.secret }))
  const { out, err } = await cliux(['webhooks', 'send', url, '--body', 'body.json', '--dry-run'], { env, cwd })
  assert.equal((out + err).includes(example.secret), false)
  assert.match(out, /\[hidden\]/)
})

test('a wrong signature ends with 1 and says which kind of wrong', async () => {
  const verify = async (...more: string[]) => (await cliux(['webhooks', 'verify', '--signature', `X-Cliux-Signature: ${signed(example.secret, example.body, Math.floor(Date.now() / 1000) - 1000)}`, '--json', ...more], { env, piped: Buffer.from(example.body) }))
  const { exit, json } = await verify()
  assert.deepEqual([exit, json.reason, json.data.why], [1, 'signature_mismatch', 'too_old'])
  assert.equal((await verify('--tolerance', '2000')).exit, 0)
})
