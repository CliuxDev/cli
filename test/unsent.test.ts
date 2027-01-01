// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { revOf } from '../src/code/copy.ts'
import { linked, website } from './code-site.ts'
import { contentSite, LINE, post, product } from './content-site.ts'

const W1 = '/sites/s1/websites/w1'
const until = '2027-01-03T10:00:00.000Z'
const ALL_LIVE = { draft: 'd'.repeat(64), first: false, pages: [] as object[], parts: [] as string[] }
const online = (code: string) => website('w1', [{ id: 'page:p1', kind: 'page', name: 'Home', address: '', code }])

/** A folder that holds the site as it is on Cliux, where everything that is saved is live. */
async function pulled(site = online('const a = 1\n'), content = contentSite({ posts: [post('rye', {})], products: [product('loaf', { name: 'Loaf', lines: [LINE] })] })) {
  const changes = { ...ALL_LIVE }
  const it = await linked(site, {
    ...content.answers,
    [`GET ${W1}`]: () => ({ data: { site: { id: 's1', name: 'Bakery' }, website: { id: 'w1', name: 'Main', published: true, address: 'https://bakery.example' }, lastPublishedAt: until, publishingNow: false, changes, brokenCode: [], domains: [], waiting: [], links: { console: 'https://cliux.com/dashboard/s1', editor: null } } }),
    [`POST ${W1}/publish`]: () => ({ data: { approval: { id: 'a1', what: 'site.publish', url: 'https://cliux.com/connect/approvals/a1', until }, run: null } }),
  })
  assert.equal((await it.ask('code', 'pull')).status, 'ok')
  assert.equal((await it.ask('content', 'pull')).status, 'ok')
  const reads = () => it.server.heard.filter(({ line }) => /^GET .*\/(code|content)(\?|$)/.test(line)).length
  return { ...it, site, content, changes, reads }
}

test('what was changed here and never sent is said where everything is said to be live', async () => {
  const it = await pulled()
  it.write('code/pages/home.js', 'const a = 2\n')
  assert.deepEqual((await it.ask('status')).data.unsent, ['code/pages/home.js'])
  const status = await it.run('status')
  assert.match(status.out, /Not live yet +nothing, all of it is live\n +This folder +not sent yet: code\/pages\/home\.js\n/)
  assert.match(status.err, /Next: cliux code push/)
  const tried = await it.ask('publish')
  assert.deepEqual([tried.data.state, tried.data.unsent], ['unchanged', ['code/pages/home.js']])
  const publish = await it.run('publish', '--lang', 'tr')
  assert.match(publish.out, /kaydedilen her şey zaten yayında/)
  assert.match(publish.err, /Bu klasörde değişti, ama Cliux'a gönderilmedi:\n +code\/pages\/home\.js\n[^]*cliux code push/)
  // Once it is sent there is nothing more to say about it.
  assert.equal((await it.ask('code', 'push', '--yes')).status, 'ok')
  assert.deepEqual((await it.ask('status')).data.unsent, [])
  assert.doesNotMatch((await it.run('publish')).err, /not sent/)
})

test('it is said as well before somebody approves a publish it is no part of', async () => {
  const it = await pulled()
  it.changes.pages = [{ id: 'p2', name: 'About', what: 'changed' }]
  it.write('code/pages/home.js', 'const a = 2\n')
  for (const more of [[], ['--dry-run']]) assert.match((await it.run('publish', ...more)).err, /Changed in this folder, but not sent to Cliux:\n +code\/pages\/home\.js\n/)
  // What is waiting is the publish, and the person is not sent elsewhere before it.
  assert.doesNotMatch((await it.run('publish')).err, /Next: cliux code push/)
})

test('a folder nobody changed asks for nothing more, and it is not spoken of beside another website', async () => {
  const it = await pulled()
  const before = it.reads()
  assert.deepEqual([(await it.ask('status')).data.unsent, (await it.ask('publish')).data.unsent, it.reads()], [[], [], before])
  // The folder is for another website than the one that is asked about.
  it.write('code/pages/home.js', 'const a = 2\n')
  const one = (id: string, name: string) => ({ id, name, address: null, published: true })
  it.server.answers['GET /sites'] = () => ({ data: { sites: [{ id: 's1', name: 'Bakery', agency: null, canWrite: true, websites: [one('w1', 'Main'), one('w2', 'Shop')] }], next: null } })
  it.server.answers['GET /sites/s1/websites/w2'] = it.server.answers[`GET ${W1}`]!
  const other = await it.ask('status', '--site', 'Bakery', '--website', 'Shop')
  assert.deepEqual([other.data.unsent, it.reads()], [[], before])
})

test('a file that a build has sent since is not said to be unsent', async () => {
  const it = await pulled()
  it.write('code/pages/home.js', 'const a = 2\n')
  Object.assign(it.site.held[0]!, { code: 'const a = 2\n', sent: { rev: revOf('const a = 2\n'), commit: null, at: new Date().toISOString() } })
  assert.deepEqual((await it.ask('status')).data.unsent, [])
})

test('content counts too, new files as well, and the code goes first', async () => {
  const it = await pulled()
  it.write('content/posts/oat.md', '---\ntitle: Oat\n---\nNew.\n')
  it.write('content/products/loaf.json', it.read('content/products/loaf.json')!.replace('"Loaf"', '"Big loaf"'))
  assert.deepEqual((await it.ask('status')).data.unsent.sort(), ['content/posts/oat.md', 'content/products/loaf.json'])
  assert.match((await it.run('status')).err, /Next: cliux content push/)
  it.write('code/public/prices.js', 'export const p = 1\n')
  const { out, err } = await it.run('status')
  assert.match(out, /not sent yet: code\/public\/prices\.js and 2 more files/)
  assert.match(err, /Next: cliux code push/)
})

test('when it cannot be found out, the command says what it was asked for', async () => {
  const it = await pulled()
  it.write('code/pages/home.js', 'const a = 2\n')
  it.server.answers[`GET ${W1}/code`] = () => ({ status: 403, error: { code: 'cannot' } })
  const { status, data } = await it.ask('status')
  assert.deepEqual([status, data.unsent], ['ok', []])
})
