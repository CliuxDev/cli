// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const at = (file: string) => JSON.stringify(new URL(`../src/cli/${file}`, import.meta.url).href)
/** Whether it stands still. A small Linux has no `ps`. */
const stands = (pid: number) => (process.platform === 'linux' ? /\) T/.test(readFileSync(`/proc/${pid}/stat`, 'utf8')) : execFileSync('ps', ['-o', 'state=', '-p', String(pid)], { encoding: 'utf8' }).startsWith('T'))
/** A program of its own, because a signal is for a whole program. It says `ready`, is sent what it is sent, and what it said and how it ended come back. */
async function told(code: string, signals: readonly NodeJS.Signals[]) {
  const child = spawn(process.execPath, ['--input-type=module', '--disable-warning=ExperimentalWarning', '-e', `import { onLeaving } from ${at('leave.ts')}; import { orStopped } from ${at('stop.ts')}; const say = (text) => process.stdout.write(text + ' '); ${code}; setInterval(() => {}, 1000); say('ready')`], { stdio: ['ignore', 'pipe', 'inherit'] })
  let said = ''
  const heard = (what: string) => new Promise<void>((done) => {
    const look = () => said.includes(what) && done()
    child.stdout.on('data', look)
    look()
  })
  child.stdout.setEncoding('utf8').on('data', (text) => (said += text))
  const ended = new Promise<{ code: number | null; signal: string | null }>((done) => child.on('exit', (code, signal) => done({ code, signal })))
  try {
    await heard('ready')
    for (const signal of signals) {
      child.kill(signal)
      // To go on is heard only by a program that has stopped.
      if (signal === 'SIGTSTP') while (!stands(child.pid!)) await new Promise((done) => setTimeout(done, 10))
      if (signal === 'SIGCONT') await heard('back')
    }
    const how = await ended
    return { said: said.trim(), ...how }
  } finally {
    child.kill('SIGKILL')
  }
}
const posix = { timeout: 10_000, skip: process.platform === 'win32' && 'there are no such signals' }

test('whoever took something gives it back before the program is stopped, the last one first', posix, async () => {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) assert.deepEqual(await told(`onLeaving(() => say('first'), () => {}); onLeaving(() => say('second'), () => {})`, [signal]), { said: 'ready second first', code: null, signal })
})

test('with Ctrl+Z all of it is given back, and taken again afterwards', posix, async () => {
  assert.deepEqual(await told(`onLeaving(() => say('left'), () => say('back')); onLeaving(() => say('keys'), () => say('again'))`, ['SIGTSTP', 'SIGCONT', 'SIGTERM']), { said: 'ready keys left back again keys left', code: null, signal: 'SIGTERM' })
})

test('who waits for somebody is told that it was stopped, also when something has to be given back', posix, async () => {
  for (const before of [true, false]) {
    const take = `onLeaving(() => say('left'), () => {})`
    const wait = `orStopped({}, () => new Promise(() => {})).catch(async (why) => (await new Promise((done) => setTimeout(done, 50)), say(why.reason), process.exit(130)))`
    assert.deepEqual(await told(before ? `${take}; ${wait}` : `${wait}; ${take}`, ['SIGINT']), { said: 'ready left cancelled', code: 130, signal: null })
  }
})

test('what was given back already is not given back twice', posix, async () => {
  assert.deepEqual(await told(`onLeaving(() => say('left'), () => {})()`, ['SIGTERM']), { said: 'ready', code: null, signal: 'SIGTERM' })
})

test('a keyboard that is read key by key is given back when the program is stopped', posix, async () => {
  const keyboard = `Object.assign(new EventEmitter(), { setRawMode: (on) => say(on ? 'raw' : 'usual'), resume() {}, pause() {}, ref() {}, unref() {} })`
  const { said, signal } = await told(`const { keysOf } = await import(${at('keys.ts')}); const { EventEmitter } = await import('node:events'); keysOf(${keyboard}, () => {})`, ['SIGTERM'])
  assert.deepEqual({ said, signal }, { said: 'raw ready usual', signal: 'SIGTERM' })
})

test('whoever listens for the end themselves hears it once', posix, async () => {
  assert.deepEqual(await told(`onLeaving(() => say('left'), () => {}); process.on('SIGINT', () => (say('heard'), setTimeout(() => process.exit(0), 100)))`, ['SIGINT']), { said: 'ready left heard', code: 0, signal: null })
})
