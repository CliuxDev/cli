// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, win32 } from 'node:path'
import { test } from 'node:test'
import { ELSEWHERE, openerOn, ofWindows } from '../src/cli/programs.ts'
import { DevStore } from '../src/dev/store.ts'
import { writeProject } from '../src/project/file.ts'
import { own, writeInside } from '../src/project/inside.ts'
import { cliux, emptyFolder, starter } from './helper.ts'

const links = { skip: process.platform === 'win32' }
/** A file of the person's that has nothing to do with the folder they were sent. */
function theirs(text = 'mine\n') {
  const file = join(emptyFolder(), 'profile')
  writeFileSync(file, text)
  return { file, says: () => readFileSync(file, 'utf8') }
}
const refused = { reason: 'cannot_write' }

test('nothing is written through a link in a folder somebody sent', links, () => {
  const { file, says } = theirs()
  const folder = emptyFolder()
  symlinkSync(file, join(folder, 'cliux.json'))
  symlinkSync(join(file, '..'), join(folder, '.cliux'))
  mkdirSync(join(folder, 'content'))
  symlinkSync(join(file, '..'), join(folder, 'content/posts'))
  assert.throws(() => writeProject({ folder, file: { version: 1, site: 's1', website: 'w1' } }), refused)
  assert.throws(() => own(folder, 'profile', 'x'), refused)
  assert.throws(() => writeInside(folder, 'content/posts/profile', 'x'), refused)
  assert.equal(says(), 'mine\n')
  assert.deepEqual(readdirSync(join(file, '..')), ['profile'])
})

test('what a plugin saves does not go through a link, and what lies behind one is not told to it', links, () => {
  const { file, says } = theirs('{"storage":{"public":{"key":"of somebody"}}}')
  const folder = starter('widget')
  mkdirSync(join(folder, '.cliux'))
  symlinkSync(file, join(folder, '.cliux/dev.json'))
  assert.throws(() => new DevStore(folder), refused)
  assert.match(says(), /of somebody/)
})

test('a zip is written over no file a link leads to', links, async () => {
  const folder = starter('widget')
  const beside = emptyFolder()
  const { file, says } = theirs('PK of theirs')
  symlinkSync(file, join(beside, 'mine.zip'))
  const no = await cliux(['plugins', 'pack', folder, '--out', 'mine.zip', '--json'], { cwd: beside })
  assert.deepEqual([no.exit, no.json.reason, says()], [1, 'cannot_write', 'PK of theirs'])
  assert.ok(lstatSync(join(beside, 'mine.zip')).isSymbolicLink())
  assert.equal((await cliux(['plugins', 'pack', folder, '--out', 'other.zip', '--json'], { cwd: beside })).exit, 0)
  assert.ok(existsSync(join(beside, 'other.zip')))
})

test('what the program keeps in a folder keeps itself out of Git', () => {
  const folder = emptyFolder()
  new DevStore(folder).set('public', 'hours', 1)
  assert.equal(readFileSync(join(folder, '.cliux/.gitignore'), 'utf8'), '*\n')
})

test('a program of the system is started by its whole path, and never in a folder of a project', () => {
  assert.equal(ofWindows('rundll32.exe', { SystemRoot: 'D:\\Windows' }), 'D:\\Windows\\System32\\rundll32.exe')
  assert.equal(ofWindows('rundll32.exe', {}), 'C:\\Windows\\System32\\rundll32.exe')
  assert.ok(win32.isAbsolute(openerOn('win32', {})[0]) && isAbsolute(openerOn('darwin')[0]) && isAbsolute(ELSEWHERE))
  // Every place that starts one says where: a new one is seen here.
  const starts = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => readFileSync(join('src', name), 'utf8'))
    .filter((text) => text.includes('node:child_process'))
    .map((text) => {
      assert.match(text, /import \{ spawn \} from 'node:child_process'/)
      return text.split('\n').filter((line) => line.includes('spawn('))
    })
    .flat()
  assert.equal(starts.length, 3)
  for (const line of starts) assert.match(line, /cwd: ELSEWHERE/)
})
