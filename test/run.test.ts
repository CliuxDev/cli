// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import * as z from 'zod'
import { flagsOf } from '../src/cli/input.ts'
import { Refusal } from '../src/cli/refusal.ts'
import { plainOn } from '../src/cli/plain.ts'
import { bold, hide, shown } from '../src/cli/text.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { command, type AnyCommand } from '../src/registry.ts'
import { run } from '../src/run.ts'
import { cliux, emptyFolder } from './helper.ts'

test('what is typed wrong ends with 2, names the word and offers the nearest one', async () => {
  for (const [typed, says, next] of [
    [['plugins', 'chek'], '"plugins chek"', 'cliux plugins check --help'],
    [['zzz'], '"zzz"', 'cliux --help'],
    [['plugins', 'check', '--aftr', '1.0.0'], '--after', 'cliux plugins check --help'],
    [['plugins', 'check', '--after'], '--after', 'cliux plugins check --help'],
    [['plugins', 'check', '--after', 'soon'], '"soon" does not fit --after', 'cliux plugins check --help'],
    [['plugins', 'check', 'a', 'b'], '"b"', 'cliux plugins check --help'],
    [['plugins', 'init', '--kind', 'page'], 'widget, console, both', 'cliux plugins init --help'],
    [['completion'], '<shell> is missing', 'cliux completion --help'],
    [['plugins', 'check', '--lang', 'de'], 'en, tr', null],
  ] as Array<[string[], string, string | null]>) {
    const { exit, json } = await cliux([...typed, '--json'])
    assert.equal(exit, 2, typed.join(' '))
    assert.equal(json.reason, 'usage')
    assert.ok(json.message!.includes(says), `${typed.join(' ')}: ${json.message}`)
    assert.equal(json.next, next)
  }
})

test('a group alone shows its commands and ends with 2, and its help ends with 0', async () => {
  const alone = await cliux(['plugins'])
  assert.equal(alone.exit, 2)
  assert.match(alone.err, /plugins pack/)
  assert.equal((await cliux(['plugins', '--help'])).exit, 0)
  assert.match((await cliux([])).out, /Usage: cliux <command>/)
})

test('the shared flags are taken anywhere on the line', async () => {
  assert.match((await cliux(['--lang', 'tr', 'commands'])).out, /Eklentiyi denetler ve/)
  assert.match((await cliux(['commands', '--lang=tr'])).out, /Eklentiyi denetler ve/)
  assert.equal((await cliux(['--json', 'commands'])).json.status, 'ok')
})

test('where nobody can answer, a question is a missing flag', async () => {
  const { exit, json } = await cliux(['plugins', 'init', '--json'])
  assert.equal(exit, 2)
  assert.match(json.message!, /--name is missing/)
})

test('every command has its help, every flag its meaning, in both languages', async () => {
  for (const language of ['en', 'tr']) {
    for (const one of COMMANDS) {
      const { exit, out } = await cliux([...one.name.split(' '), '--help', '--lang', language])
      assert.equal(exit, 0)
      for (const flag of flagsOf(one)) {
        const line = out.split('\n').find((text) => text.startsWith('  ') && (flag.place ? new RegExp(`^  [[<]${flag.name}\\b`).test(text) : text.includes(`--${flag.name}`)))
        assert.ok(line && /\S {2,}\S/.test(line.trim()), `${one.name} --${flag.name} (${language}): ${line}`)
      }
    }
  }
})

test('commands --json describes every command by its own schemas', async () => {
  const { data } = (await cliux(['commands', '--json', '--full', '--lang', 'tr'])).json
  assert.deepEqual(data.commands.map((one: { name: string }) => one.name), COMMANDS.map((one) => one.name))
  const pack = data.commands.find((one: { name: string }) => one.name === 'plugins pack')
  assert.match(pack.input.properties.out.description, /^--out: The zip to write/)
  assert.ok(pack.output.properties.zip)
  assert.deepEqual(pack.refusals.find((one: { reason: string }) => one.reason === 'usage'), { reason: 'usage', exit: 2, retryable: false })
})

test('what a program reads first is a list it can hold, and one command by its name is all about it', async () => {
  const all = (await cliux(['commands', '--json'])).json.data
  assert.deepEqual(new Set(all.commands.flatMap(Object.keys)), new Set(['name', 'summary', 'usage', 'approval', 'needs']))
  assert.deepEqual(Object.keys(all.approvals), ['1', '2', '3', '4'])
  assert.ok(JSON.stringify(all).length < 20_000, `${JSON.stringify(all).length}`)
  const [push, ...others] = (await cliux(['commands', 'content', 'push', '--json'])).json.data.commands
  assert.equal(others.length, 0)
  assert.match(push.usage, /^cliux content push \[what\.\.\.\] .*\[--allow-live\]/)
  assert.ok(push.about && push.input.properties.allowLive && push.refusals.length)
  const group = (await cliux(['commands', 'content', '--json'])).json.data.commands
  assert.deepEqual(group.map((one: { name: string }) => one.name), ['content pull', 'content diff', 'content push'])
  const none = await cliux(['commands', 'contents', '--json'])
  assert.deepEqual([none.exit, none.json.reason], [2, 'usage'])
})

const trial = (work: () => unknown) =>
  command({ name: 'commands', input: z.object({}), output: z.unknown(), approval: 1, needs: 'nothing', refusals: [], examples: [], work: async () => ({ run: async () => work() }) }) as unknown as AnyCommand

function writtenBy(work: () => unknown, typed: string[]) {
  const folder = emptyFolder()
  let out = ''
  const terminal: Terminal = { result: (text) => void (out += `${shown(text, false)}\n`), say: (text) => void (out += `${shown(text, false)}\n`), piped: async () => null, asks: false, window: null, paper: (words) => plainOn(terminal, words), env: { CLIUX_CONFIG_DIR: folder }, cwd: folder }
  return run(['commands', ...typed], terminal, { commands: [trial(work)], typedAs: 'cliux' }).then((exit) => ({ exit, out, folder }))
}

test('a fault of the program becomes a report on this computer, without secrets', async () => {
  hide('my-very-own-token')
  const { exit, out } = await writtenBy(() => {
    throw new TypeError('no such thing: my-very-own-token')
  }, ['--json'])
  assert.equal(exit, 1)
  const { reason, message } = JSON.parse(out)
  assert.equal(reason, 'unexpected')
  const report = readFileSync(/\/\S+\.txt/.exec(message)![0], 'utf8')
  assert.match(report, /TypeError: no such thing: \[hidden\]/)
  assert.match(report, /command: commands/)
})

test('a refusal says how it ends: 130 when a person stopped it', async () => {
  assert.equal((await writtenBy(() => { throw new Refusal('cancelled') }, [])).exit, 130)
})

test('nothing from outside steers the terminal, and no key is printed', () => {
  const evil = 'Shop\u001b[2J\u001b]0;owned\u0007\r\u202egnp.exe\u009b31m'
  assert.equal(shown(evil, true), 'Shop[2J]0;ownedgnp.exe31m')
  assert.equal(shown(bold('yes'), true), '\u001b[1myes\u001b[0m')
  assert.equal(shown(bold('yes'), false), 'yes')
  for (const key of ['cxwh_abcdefghijkl', `sk_${'live'}_abcdefghijklmnop`, 'ghp_abcdefghijklmnopqrstuv', `AKIA${'ABCDEFGHIJKLMNOP'}`, 'eyJhbGciOiJF.eyJzdWIiOiJ1.c2lnbmF0dXJl']) assert.equal(shown(`key ${key}.`, false), 'key [hidden].', key)
})

test('no command writes to the disk outside the folder it was given', async () => {
  const folder = emptyFolder()
  await cliux(['commands'], { cwd: folder, env: { CLIUX_CONFIG_DIR: join(folder, 'config') } })
  assert.deepEqual((await import('node:fs')).readdirSync(folder), [])
})
