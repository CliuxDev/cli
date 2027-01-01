// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import api from '../contract/api.json' with { type: 'json' }
import { REASONS } from '../src/cli/refusal.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { refusalsOf } from '../src/registry.ts'

/*
  contract/api.json is written from the server: every request it takes, and the
  name of every "no" it says. What this program asks for is held to it here,
  so a name one side changed is noticed before anybody runs it.
*/
/** Asked with POST for the size of what is sent; it changes nothing. */
const READS = ['POST /sites/[siteId]/websites/[websiteId]/code/draw']
const SRC = new URL('../src/', import.meta.url)
const asked = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts'))
  .map((file) => file.replaceAll('\\', '/'))
  .flatMap((file) => [...readFileSync(new URL(file, SRC), 'utf8').matchAll(/\bask(?:<[^>]*>)?\([^)]*?'((?:GET|POST) \/[^']*)'/g)].map(([, line]) => ({ file, line: line! })))

test('every request this program makes is one the server takes', () => {
  assert.ok(asked.length > 4)
  assert.deepEqual(asked.filter(({ line }) => !(line in api.endpoints)), [])
})

test('every "no" of the server has a name and a sentence here', () => {
  assert.deepEqual(Object.keys(api.refusals).filter((name) => !(name in REASONS)), [])
})

test('the headers are the ones the server reads', () => {
  const client = readFileSync(new URL('../src/api/client.ts', import.meta.url), 'utf8').toLowerCase()
  for (const name of [api.headers.command, api.headers.idempotency, api.headers.latest]) assert.ok(client.includes(`'${name}'`), name)
  assert.match('cliux-cli/1.2.3 (darwin; arm64) node/24.0.0', new RegExp(api.headers.agent))
})

test('a command names only refusals there are', () => {
  for (const { name, refusals } of COMMANDS) assert.deepEqual(refusals.filter((one) => !(one in REASONS)), [], name)
})

test('a command that changes something says it may be refused to a computer that only looks', () => {
  const writes = COMMANDS.filter((one) => one.needs !== 'nothing' && one.name !== 'logout' && asked.some(({ file, line }) => file === `work/${one.name.replaceAll(' ', '-')}.ts` && !READS.includes(line) && line.startsWith('POST ')))
  assert.ok(writes.length > 8)
  assert.deepEqual(writes.filter((one) => !refusalsOf(one).includes('read_only')).map(({ name }) => name), [])
})

test('a command that changes something on Cliux can be asked what it would do', () => {
  const writes = COMMANDS.filter((one) => one.needs === 'write' || (one.needs === 'plugins' && asked.some(({ file, line }) => file === `work/${one.name.replaceAll(' ', '-')}.ts` && !READS.includes(line) && line.startsWith('POST '))))
  assert.ok(writes.length > 11)
  assert.deepEqual(writes.filter((one) => !('dryRun' in one.input.shape)).map(({ name }) => name), [])
})
