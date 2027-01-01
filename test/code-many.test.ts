// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { folderAt, git, website } from './code-site.ts'
import { computer, yes } from './computer.ts'
import type { Answers } from './fake-cliux.ts'
import { emptyFolder } from './helper.ts'

/** Three sites and a folder of modules that is none of theirs. */
async function agency(more: Answers = {}) {
  const at = ['s1', 's2', 's3'].map((id, count) => website(`w${count + 1}`, [{ id: 'site', kind: 'site', name: 'masterPage.js' }], { id, name: ['Bakery', 'Clinic', 'Garage'][count]! }))
  const sites = ['Bakery', 'Clinic', 'Garage'].map((name, count) => ({ id: `s${count + 1}`, name, agency: 'North', canWrite: true, websites: [{ id: `w${count + 1}`, name: 'Main', address: null, published: true }] }))
  const it = await computer({ ...Object.assign({}, ...at.map(({ answers }) => answers)), 'GET /sites': () => ({ data: { sites, next: null } }), ...more })
  await it.signIn(yes)
  const cwd = join(emptyFolder(), 'shared')
  mkdirSync(cwd)
  git(cwd, 'init', '-q')
  const folder = folderAt(cwd, it.env)
  folder.write('public/prices.js', 'export const p = 1\n')
  folder.commit()
  return { ...folder, server: it.server, at }
}

test('one module goes to the sites that are named, each on its own', async () => {
  const it = await agency()
  const push = (...more: string[]) => it.ask('code', 'push', 'public/prices.js', '--sites', 'Bakery, clinic', '--sites', 'w3', ...more)
  assert.equal((await push()).message, '--yes is missing.')
  const { status, data } = await push('--yes')
  assert.equal(status, 'ok')
  assert.deepEqual(data.websites.map((one: any) => [one.site.name, one.files.map((each: any) => each.what)]), [['Bakery', ['new']], ['Clinic', ['new']], ['Garage', ['new']]])
  assert.deepEqual(it.at.map((site) => site.says('prices.js')), Array(3).fill('export const p = 1\n'))
  // The next text for it is known to come after this one.
  it.write('public/prices.js', 'export const p = 2\n')
  it.commit()
  // What is to be typed next ends its line, so that the line from there on can be copied.
  const lines = (await it.run('code', 'push', 'public/prices.js', '--sites', 'Bakery,Clinic,w3', '--yes')).err.split('\n').filter((line) => line.includes('cliux publish'))
  assert.deepEqual(lines.map((line) => /cliux publish --site s\d --website w\d$/.test(line)), [true, true, true])
  assert.deepEqual(it.at.map((site) => site.says('prices.js')), Array(3).fill('export const p = 2\n'))
  assert.equal((await push('--yes')).data.websites.every((one: any) => one.files.length === 0), true)
})

test('what is in the way on one site stops all of them before the first', async () => {
  const it = await agency()
  it.at[2]!.held.push({ id: 'module:own', kind: 'public', name: 'prices.js', address: null, code: '// its own\n', by: 'Can', from: 'panel', sent: null })
  const push = (...more: string[]) => it.ask('code', 'push', 'public/prices.js', '--sites', 'Bakery,Clinic,Garage', '--yes', ...more)
  const { reason, data } = await push()
  assert.equal(reason, 'changed_online')
  assert.deepEqual(data.websites.map((one: any) => one.blocked.length), [0, 0, 1])
  assert.deepEqual(it.at.map((site) => site.pushes.length), [0, 0, 0])
  assert.equal((await push('--replace-online', data.replace)).status, 'ok')
  assert.equal(it.at[2]!.says('prices.js'), 'export const p = 1\n')
})

test('it stops where it fails, and the command that goes on is ready', async () => {
  let down = true
  const it = await agency()
  const sends = it.server.answers['POST /sites/s2/websites/w2/code']!
  it.server.answers['POST /sites/s2/websites/w2/code'] = (heard) => (down ? { status: 403, error: { code: 'place_closed' } } : sends(heard))
  const { reason, next, data } = await it.ask('code', 'push', 'public/prices.js', '--sites', 'Bakery,Clinic,Garage', '--yes')
  assert.deepEqual([reason, next, data.left, data.websites.length], ['stopped_at', 'cliux code push public/prices.js --sites w2,w3 --yes', ['w2', 'w3'], 1])
  assert.deepEqual(it.at.map((site) => site.says('prices.js') !== null), [true, false, false])
  down = false
  assert.equal((await it.ask(...next!.split(' ').slice(1))).status, 'ok')
  assert.deepEqual(it.at.map((site) => site.says('prices.js') !== null), [true, true, true])
})

test('only a module goes to many, and a site that is not known is said', async () => {
  const it = await agency()
  it.write('pages/home.js', '// x\n')
  assert.match((await it.ask('code', 'push', 'pages/home.js', '--sites', 'Bakery')).message!, /only a module/)
  assert.match((await it.ask('code', 'push', 'public/none.js', '--sites', 'Bakery')).message!, /no file public\/none\.js/)
  assert.match((await it.ask('code', 'push', 'public/prices.js', '--sites', 'Bakery,Nobody')).message!, /called "Nobody"/)
  assert.match((await it.ask('code', 'push', '--sites', 'Bakery')).message!, /<files> is missing/)
})
