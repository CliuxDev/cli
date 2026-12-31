// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { linked, website } from './code-site.ts'
import { computer, yes } from './computer.ts'
import { emptyFolder } from './helper.ts'
import { folderAt } from './code-site.ts'

const HOME = { id: 'page:p1', kind: 'page', name: 'Home', address: '' } as const
const ABOUT = { id: 'page:p2', kind: 'page', name: 'About us', address: 'about' } as const
const SITE = { id: 'site', kind: 'site', name: 'masterPage.js' } as const
const PRICES = { id: 'module:m1', kind: 'public', name: 'prices.js' } as const
const full = () => website('w1', [{ ...SITE, code: '// every page\n' }, { ...HOME, code: "import { p } from 'public/prices'\n" }, ABOUT, { ...PRICES, code: 'export const p = 1\n' }])
const did = (json: any) => Object.fromEntries(json.data.files.map((one: any) => [one.file, one.did]))
const blocked = (json: any) => json.data.websites[0].blocked.map((one: any) => [one.file, one.why])

test('what is brought here and sent back unchanged is no change at all', async () => {
  const site = full()
  const it = await linked(site)
  const { status, data } = await it.ask('code', 'pull')
  assert.equal(status, 'ok')
  assert.deepEqual(did({ data }), { 'code/masterPage.js': 'written', 'code/pages/home.js': 'written', 'code/public/prices.js': 'written' })
  assert.deepEqual(data.empty, [{ file: 'code/pages/about.js', page: 'About us' }])
  assert.equal(it.read('code/public/prices.js'), 'export const p = 1\n')
  assert.match(it.read('cliux.json')!, /"code\/pages\/home\.js": "page:p1@[0-9a-f]{16}"/)
  assert.equal(it.read('.cliux/.gitignore'), '*\n')
  const project = it.read('cliux.json')
  assert.deepEqual((await it.ask('code', 'diff')).data.files, [])
  const pushed = await it.ask('code', 'push')
  assert.deepEqual([pushed.status, pushed.data.websites[0].files, pushed.data.websites[0].same, site.pushes.length], ['ok', [], 3, 0])
  assert.equal(it.read('cliux.json'), project)
  assert.deepEqual(Object.values(did(await it.ask('code', 'pull'))), ['same', 'same', 'same'])
})

test('a change, a page’s first code and a new module go together, and the folder knows them afterwards', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  it.write('code/pages/home.js', "import { q } from 'public/menu'\r\n$w('#title').text = q\r\n")
  it.write('code/pages/about.js', '// about\n')
  it.write('code/public/menu.js', 'export const q = 2\n')
  const dry = await it.ask('code', 'push', '--dry-run')
  assert.deepEqual(dry.data.websites[0].files.map((one: any) => [one.file, one.what, one.added, one.removed]), [['code/pages/about.js', 'new', 1, 0], ['code/pages/home.js', 'changed', 2, 1], ['code/public/menu.js', 'new', 1, 0]])
  assert.equal((await it.ask('code', 'push')).message, '--yes is missing.')
  assert.equal(site.pushes.length, 0)
  const { status } = await it.ask('code', 'push', '--yes')
  assert.equal(status, 'ok')
  assert.equal(site.says('page:p1'), "import { q } from 'public/menu'\n$w('#title').text = q\n")
  assert.equal(site.says('menu.js'), 'export const q = 2\n')
  assert.match(it.read('cliux.json')!, /"code\/public\/menu\.js": "module:new1"/)
  assert.deepEqual((await it.ask('code', 'diff')).data.files, [])
})

test('what somebody changed in the panel is neither written over here nor there', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  site.panel('page:p1', '// by Can\n')
  site.panel('site', '// only there\n')
  it.write('code/pages/home.js', '// mine\n')
  it.write('code/public/prices.js', 'export const p = 3\n')
  const push = await it.ask('code', 'push', '--yes')
  assert.deepEqual([push.reason, push.next, blocked(push), site.pushes.length], ['changed_online', 'cliux code diff', [['code/pages/home.js', 'changed']], 0])
  assert.equal(push.data.websites[0].blocked[0].changed.by, 'Can')
  const pull = await it.ask('code', 'pull')
  assert.equal(pull.reason, 'local_changes')
  assert.deepEqual(did(pull), { 'code/masterPage.js': 'written', 'code/pages/home.js': 'conflict', 'code/public/prices.js': 'kept' })
  assert.deepEqual([it.read('code/pages/home.js'), it.read('code/masterPage.js')], ['// mine\n', '// every page\n'])
  const diff = await it.ask('code', 'diff')
  assert.deepEqual(diff.data.files.map((one: any) => [one.file, one.state]), [['code/masterPage.js', 'online'], ['code/pages/home.js', 'both'], ['code/public/prices.js', 'here']])
  assert.equal(diff.data.files[1].patch, '--- online/code/pages/home.js\n+++ here/code/pages/home.js\n@@ -1,1 +1,1 @@\n-// by Can\n+// mine\n')
  // The word is that of what was seen: when it changes again, it is no yes any more.
  const word = diff.data.replace
  site.panel('page:p1', '// Can again\n')
  assert.equal((await it.ask('code', 'push', '--yes', '--replace-online', word)).reason, 'changed_online')
  const { replace } = (await it.ask('code', 'diff')).data
  assert.notEqual(replace, word)
  assert.equal((await it.ask('code', 'push', '--yes', '--replace-online', replace)).status, 'ok')
  assert.deepEqual([site.says('page:p1'), site.says('site')], ['// mine\n', '// only there\n'])
})

test('a file that is only newer there stops nothing, and is named', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  site.panel('site', '// only there\n')
  it.write('code/pages/home.js', '// mine\n')
  const { status, data } = await it.ask('code', 'push', '--yes')
  assert.deepEqual([status, data.websites[0].behind], ['ok', ['code/masterPage.js']])
  assert.equal(site.says('site'), '// only there\n')
})

test('--overwrite takes what is there, and leaves what only this folder has', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  site.panel('page:p1', '// by Can\n')
  it.write('code/pages/home.js', '// mine\n')
  it.write('code/public/menu.js', '// new\n')
  assert.equal((await it.ask('code', 'pull', '--overwrite')).status, 'ok')
  assert.deepEqual([it.read('code/pages/home.js'), it.read('code/public/menu.js')], ['// by Can\n', '// new\n'])
})

test('a module that was renamed or deleted there takes its file along, unless it was changed here', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  site.held.find(({ id }) => id === 'module:m1')!.name = 'costs.js'
  assert.equal((await it.ask('code', 'pull')).data.files.find((one: any) => one.file === 'code/public/costs.js').was, 'code/public/prices.js')
  assert.deepEqual([it.read('code/public/prices.js'), it.read('code/public/costs.js')], [null, 'export const p = 1\n'])
  it.write('code/public/costs.js', '// mine\n')
  site.remove('module:m1')
  const push = await it.ask('code', 'push', '--yes', '--unchecked')
  assert.deepEqual([push.reason, blocked(push), push.next], ['changed_online', [['code/public/costs.js', 'gone']], 'cliux code pull'])
  assert.equal((await it.ask('code', 'pull')).reason, 'local_changes')
  it.write('code/public/costs.js', 'export const p = 1\n')
  assert.equal(did(await it.ask('code', 'pull'))['code/public/costs.js'], 'removed')
  assert.equal(it.read('code/public/costs.js'), null)
  assert.equal(it.read('cliux.json')!.includes('m1'), false)
})

test('a name in other capitals is one file, and is not lost on the way', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  site.held.find(({ id }) => id === 'module:m1')!.name = 'Prices.js'
  assert.equal((await it.ask('code', 'pull')).status, 'ok')
  assert.equal(it.read('code/public/Prices.js'), 'export const p = 1\n')
})

test('a file that is missing here is not deleted there, until it is said', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  assert.match((await it.ask('code', 'push', '--yes', '--delete-module', 'public/prices.js')).message!, /still here/)
  it.remove('code/public/prices.js')
  it.write('code/pages/home.js', '// no import\n')
  assert.equal((await it.ask('code', 'push', '--yes')).status, 'ok')
  assert.notEqual(site.says('module:m1'), null)
  assert.match((await it.ask('code', 'push', '--yes', '--delete-module', 'pages/home.js')).message!, /only a module/)
  const { status, data } = await it.ask('code', 'push', '--yes', '--delete-module', 'public/prices.js')
  assert.deepEqual([status, data.websites[0].files.map((one: any) => one.what)], ['ok', ['deleted']])
  assert.equal(site.held.length, 3)
  assert.equal(it.read('cliux.json')!.includes('prices'), false)
})

test('a module that was changed there since is not deleted either', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  it.remove('code/public/prices.js')
  it.write('code/pages/home.js', '// no import\n')
  site.panel('module:m1', 'export const p = 9\n')
  assert.deepEqual(blocked(await it.ask('code', 'push', '--yes', '--delete-module', 'public/prices.js')), [['code/public/prices.js', 'changed']])
  assert.equal(site.held.length, 4)
})

test('code that does not run is not sent, and neither is an import of a file that stays behind', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  it.write('code/pages/home.js', "import { q } from 'public/menu'\n")
  it.write('code/public/menu.js', 'export const q = ;\n')
  const both = await it.ask('code', 'push', '--yes')
  assert.deepEqual([both.reason, both.data.problems.map((one: any) => [one.file, one.rule])], ['check_failed', [['code/public/menu.js', 'syntax']]])
  const one = await it.ask('code', 'push', 'pages/home.js', '--yes')
  assert.deepEqual(one.data.problems.map((each: any) => [each.file, each.rule]), [['code/pages/home.js', 'import_unsent']])
  assert.equal(site.pushes.length, 0)
  assert.equal((await it.ask('code', 'push', 'code/public', '--yes', '--unchecked')).status, 'ok')
  assert.deepEqual([site.says('menu.js'), site.says('page:p1')], ['export const q = ;\n', "import { p } from 'public/prices'\n"])
})

test('a file for a page that is not there is said to be one', async () => {
  const it = await linked(full())
  await it.run('code', 'pull')
  it.write('code/pages/nowhere.js', '// x\n')
  const { reason, data, next } = await it.ask('code', 'push', '--yes')
  assert.deepEqual([reason, blocked({ data }), data.replace, next], ['not_found', [['code/pages/nowhere.js', 'no_page']], null, 'cliux code pull'])
})

test('nothing is written outside the folder, whatever the names say', async () => {
  for (const name of ['../up.js', 'a/b.js', 'con.js', '.hidden.js', 'two words.js']) {
    const site = website('w1', [{ ...PRICES, name, code: 'x' }])
    const it = await linked(site)
    assert.equal((await it.ask('code', 'pull')).reason, 'unsafe_name', name)
    assert.equal(existsSync(join(it.cwd, 'code')), false)
  }
  const two = await linked(website('w1', [{ ...PRICES, code: 'x' }, { id: 'module:m2', kind: 'public', name: 'PRICES.js', code: 'y' }]))
  assert.equal((await two.ask('code', 'pull')).reason, 'unsafe_name')

  const it = await linked(full())
  const good = it.read('cliux.json')!
  for (const path of ['../../stolen.js', 'code/../../stolen.js', '/etc/hosts.js', 'code/pages/../../../stolen.js', '.git/hooks/post-commit']) {
    it.write('cliux.json', JSON.stringify({ ...JSON.parse(good), code: { [path]: 'page:p1' } }))
    assert.equal((await it.ask('code', 'pull')).reason, 'project_invalid', path)
  }
  it.write('cliux.json', good)
  const outside = emptyFolder()
  mkdirSync(join(it.cwd, 'code'))
  symlinkSync(outside, join(it.cwd, 'code/pages'))
  assert.equal((await it.ask('code', 'pull')).reason, 'cannot_write')
  assert.equal(existsSync(join(outside, 'home.js')), false)
})

test('a link is never sent', async () => {
  const site = full()
  const it = await linked(site)
  await it.run('code', 'pull')
  const secret = join(emptyFolder(), 'secret.js')
  writeFileSync(secret, '// private\n')
  it.remove('code/pages/home.js')
  symlinkSync(secret, join(it.cwd, 'code/pages/home.js'))
  const { json, err } = await it.run('code', 'push', '--yes', '--json')
  assert.equal(json.status, 'ok')
  assert.match(err, /home\.js is a link/)
  assert.equal(JSON.stringify(site.pushes).includes('private'), false)
})

test('a site is not changed from a folder somebody else filled in', async () => {
  const site = full()
  const it = await computer(site.answers)
  await it.signIn(yes)
  const at = folderAt(emptyFolder(), it.env)
  at.write('cliux.json', JSON.stringify({ version: 1, site: 's1', website: 'w1' }))
  at.write('code/pages/about.js', '// theirs\n')
  assert.equal((await at.ask('code', 'push', '--yes')).reason, 'site_unconfirmed')
  assert.equal(site.pushes.length, 0)
})

test('one page is one file, also when two addresses come to the same name', async () => {
  const site = website('w1', [{ ...HOME, code: '1' }, { id: 'page:aa11', kind: 'page', name: 'A', address: 'blog/post', code: '2' }, { id: 'page:bb22', kind: 'page', name: 'B', address: 'blog-post', code: '3' }, { id: 'page:cc33', kind: 'page', name: 'C', address: 'home', code: '4' }, { id: 'page:dd44', kind: 'page', name: 'D', address: 'çalışma', code: '5' }, { id: 'page:ee55', kind: 'page', name: 'E', address: '日本', code: '6' }, { id: 'page:ff66', kind: 'page', name: 'F', address: 'con', code: '7' }])
  const it = await linked(site)
  const { data } = await it.ask('code', 'pull')
  assert.deepEqual(data.files.map((one: any) => one.file), ['blog-post-bb22', 'blog-post', 'calisma', 'con-ff66', 'home-cc33', 'home', 'page-ee55'].map((name) => `code/pages/${name}.js`))
  assert.deepEqual(['home', 'blog-post', 'blog-post-bb22', 'home-cc33'].map((name) => it.read(`code/pages/${name}.js`)), ['1', '2', '3', '4'])
  site.held.find(({ id }) => id === 'page:aa11')!.address = 'moved'
  await it.run('code', 'pull')
  assert.equal(it.read('code/pages/blog-post.js'), '2')
})
