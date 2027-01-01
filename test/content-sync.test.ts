// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { linked, website } from './code-site.ts'
import { confirmed } from './computer.ts'
import { contentSite, item, LINE, MENU, post, product, stampOf, words } from './content-site.ts'

const full = () =>
  contentSite({
    posts: [post('rye', { title: 'Rye: again' }), post('oven', { text: '# Hot\n\nVery.', tags: ['b', 'a'] }, true), post('mill', {})],
    items: [item('i1', { name: 'Ada', age: 30 }, true), item('i2', { name: 'Can', age: null })],
    products: [product('loaf', { name: 'Loaf', options: ['Size'], lines: [{ ...LINE, values: ['L'] }] })],
    translations: [words('home', [{ key: 'b', source: 'Bread', text: 'Brot' }, { key: 'a', source: 'Rye' }])],
    redirects: [{ id: 'redirects', when: 'now', data: { rows: [{ from: '/old', to: '/new', type: 301, on: true }] }, about: {} }],
    menu: [{ id: 'w1', when: 'publish', data: { rows: [MENU] }, about: { pages: [] } }],
  })
type Site = ReturnType<typeof contentSite>
const start = async (site: Site, more = {}) => linked(website('w1', []), { ...site.answers, ...more })
type At = Awaited<ReturnType<typeof start>>
const FILES = ['collections/team/items.json', 'menu.json', 'posts/mill.md', 'posts/oven.md', 'posts/rye.md', 'products/loaf.json', 'redirects.csv', 'seo.json', 'theme.json', 'translations/de.json'].map((file) => `content/${file}`)
const edit = (at: Pick<At, 'read' | 'write'>, file: string, from: string | RegExp, to: string) => {
  const text = at.read(file)!
  assert.notEqual(text.replace(from, to), text, `${file} holds ${from}`)
  at.write(file, text.replace(from, to))
}
const RYE = 'content/posts/rye.md'
const states = (json: any) => json.data.entries.map((one: any) => [one.name, one.state, one.why])
const told = (json: any) => json.data.entries.map((one: any) => [one.name, one.what, one.when, one.did])

test('what a site says is brought here as files, and sent back unchanged it is no change at all', async () => {
  const site = full()
  const it = await start(site)
  const pulled = await it.ask('content', 'pull')
  assert.equal(pulled.status, 'ok', JSON.stringify(pulled))
  assert.deepEqual([...new Set(pulled.data.entries.map((one: any) => one.file))].sort(), FILES)
  assert.deepEqual(new Set(pulled.data.entries.map((one: any) => one.did)), new Set(['written']))
  assert.match(it.read(RYE)!, /^---\nid: rye\ntitle: "Rye: again"\naddress: rye\n[^]*\n_state: draft\n---\n\nAbout rye\.\n$/)
  assert.match(it.read('content/collections/team/fields.json')!, /"_collection": "Our team"/)
  assert.equal(JSON.parse(it.read('content/versions.json')!).format, 1)
  const before = FILES.map((file) => it.read(file))
  assert.deepEqual((await it.ask('content', 'diff')).data.entries, [])
  const { status, data } = await it.ask('content', 'push')
  assert.deepEqual([status, data.state, data.entries, site.pushes], ['ok', 'sent', [], []])
  assert.deepEqual(new Set((await it.ask('content', 'pull')).data.entries.map((one: any) => one.did)), new Set(['same']))
  assert.deepEqual(FILES.map((file) => it.read(file)), before)
})

test('each change says when visitors see it, and nothing they see at once goes without the word for it', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'More about rye.')
  edit(it, 'content/posts/oven.md', 'Very.', 'Very hot.')
  edit(it, 'content/collections/team/items.json', '30', '31')
  edit(it, 'content/products/loaf.json', '4.50', '4.80')
  edit(it, 'content/menu.json', '"visible": true', '"visible": false')
  it.write('content/posts/bran.md', '---\ntitle: "Bran "\n---\n\nNew.\n')
  const dry = await it.ask('content', 'push', '--dry-run')
  assert.deepEqual(Object.fromEntries(told(dry).map(([name, , when]: string[]) => [name, when])), { 'Rye: again': 'draft', oven: 'approval', 'Bran ': 'draft', Ada: 'approval', Loaf: 'now', menu: 'publish' })
  assert.deepEqual(site.pushes, [])

  const no = await it.ask('content', 'push', '--yes')
  assert.deepEqual([no.reason, no.data.state, site.pushes.length], ['live_change', 'stopped', 0])
  assert.equal((await it.ask('content', 'push', '--allow-live')).message, '--yes is missing.')
  const { status, data } = await it.ask('content', 'push', '--yes', '--allow-live')
  assert.equal(status, 'ok')
  assert.deepEqual([data.state, data.approvals.map((one: any) => one.url)], ['waiting', ['https://cliux.com/approve/a1']])
  assert.ok(site.pushes.length && site.pushes.every(({ live }) => live))
  assert.deepEqual(Object.fromEntries(told({ data }).map(([name, , , did]: string[]) => [name, did])), { 'Rye: again': 'sent', oven: 'waits', 'Bran ': 'sent', Ada: 'waits', Loaf: 'sent', menu: 'sent' })
  assert.deepEqual(site.asked[0].posts, [{ id: 'oven', seen: stampOf(site.says('posts', 'oven')) }])
  assert.deepEqual(site.asked[0].items.map((one: any) => one.id), ['i1'])
  // The item was not touched, and nobody was told that it is live.
  assert.equal(site.says('items', 'i1').values[1].value, 30)
  assert.equal(site.says('posts', 'rye').text, 'More about rye.')

  // The new post knows its id and what Cliux made of its title; the other files stayed as they were typed.
  assert.match(it.read('content/posts/bran.md')!, /^---\nid: posts-1\ntitle: Bran\naddress: bran\n[^]*\n_state: draft\n---/)
  // A pull in between forgets nothing of that.
  assert.equal((await it.ask('content', 'pull')).status, 'ok')
  site.yes()
  // And what is changed after the yes goes on from there.
  edit(it, 'content/collections/team/items.json', '31', '32')
  assert.deepEqual(states(await it.ask('content', 'diff')), [['Ada', 'here', null]])
})

test('a live post that waits for its yes is asked for again, and only by whoever sent it', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, 'content/posts/oven.md', 'Very.', 'Very hot.')
  await it.ask('content', 'push', '--yes')
  const again = await it.ask('content', 'push', '--yes')
  assert.deepEqual([again.data.state, told(again), site.pushes.length, site.asked.length], ['waiting', [['oven', 'changed', 'approval', 'waits']], 1, 2])
  // Nobody said that what takes effect at once may go, so Cliux is not told it may.
  assert.deepEqual(site.pushes.map(({ live }) => live), [false])
  site.kinds.posts![0]!.about.waits = true
  site.yes()
  assert.deepEqual((await it.ask('content', 'push', '--yes')).data.state, 'sent')
})

test('with --wait it ends when somebody decided, and says what was left as it is', async () => {
  const site = full()
  let looked = 0
  const it = await start(site, { 'GET /approvals/a1': () => ({ data: { id: 'a1', state: (looked += 1) > 1 ? 'done' : 'waiting', why: null, left: [{ id: 'oven', why: { code: 'changed', message: 'Changed since.' } }], url: null, until: '' } }) })
  await it.run('content', 'pull')
  edit(it, 'content/posts/oven.md', 'Very.', 'Very hot.')
  edit(it, 'content/collections/team/items.json', '30', '31')
  const { out } = await it.run('content', 'push', '--yes', '--wait', '--json')
  assert.match(out, /^\{"event":"approval","id":"a1"/)
  const { data } = JSON.parse(out.trim().split('\n').at(-1)!)
  assert.deepEqual([data.state, data.entries.map((one: any) => [one.id, one.did]), data.refused.map((one: any) => [one.id, one.code])], ['live', [['oven', 'not_sent'], ['i1', 'sent']], [['oven', 'changed']]])
})

test('what somebody changed on Cliux is neither written over here nor there', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  site.online('posts', 'rye', { summary: 'By Can' })
  site.online('posts', 'mill', { summary: 'By Can' })
  edit(it, RYE, 'About rye.', 'Mine.')
  edit(it, 'content/collections/team/items.json', 'Can', 'Deniz')
  const pull = await it.ask('content', 'pull')
  assert.deepEqual([pull.reason, pull.data.entries.filter((one: any) => one.did === 'conflict').map((one: any) => [one.file, one.why])], ['local_changes', [[RYE, 'changed']]])
  assert.match(pull.message!, /^1 entry was changed/)
  assert.doesNotMatch(it.read('content/posts/mill.md')!, /By Can/)
  const push = await it.ask('content', 'push', '--yes')
  assert.deepEqual([push.reason, push.data.blocked.map((one: any) => [one.id, one.why]), push.data.behind, site.pushes.length], ['changed_online', [['rye', 'changed']], ['content/posts/mill.md'], 0])
  assert.match(push.data.replace, /^[0-9a-f]{12}$/)
  assert.deepEqual(states(await it.ask('content', 'diff')), [['Rye: again', 'both', 'changed'], ['mill', 'online', 'changed'], ['Can', 'here', null]])

  // Only the word for exactly this, and only while it is still that.
  site.online('posts', 'rye', { summary: 'By Can, again' })
  assert.equal((await it.ask('content', 'push', '--yes', '--replace-online', push.data.replace)).reason, 'changed_online')
  const { replace } = (await it.ask('content', 'diff')).data
  assert.equal((await it.ask('content', 'push', '--yes', '--replace-online', replace)).status, 'ok')
  assert.deepEqual([site.says('posts', 'rye').text, site.says('posts', 'rye').summary, site.says('posts', 'mill').summary], ['Mine.', null, 'By Can'])
})

test('a pull keeps what was changed here, and takes the rest', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  site.online('items', 'i2', { values: [{ field: 'name', value: 'Can' }, { field: 'age', value: 9 }] })
  site.remove('posts', 'mill')
  edit(it, RYE, 'About rye.', 'Mine.')
  edit(it, 'content/collections/team/items.json', '30', '31')
  const { data } = await it.ask('content', 'pull')
  const did = Object.fromEntries(data.entries.map((one: any) => [one.id, one.did]))
  assert.deepEqual([did.rye, did.i1, did.i2, did.mill, did.loaf], ['kept', 'kept', 'written', 'removed', 'same'])
  assert.match(it.read(RYE)!, /Mine\./)
  assert.match(it.read('content/collections/team/items.json')!, /"age": 31[^]*"age": 9/)
  assert.equal(it.read('content/posts/mill.md'), null)
  await it.run('content', 'pull', '--overwrite')
  assert.match(it.read(RYE)!, /About rye\./)
})

test('one that is gone on Cliux is sent to nobody, and taken away here only when nothing is lost with it', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'Mine.')
  site.remove('posts', 'rye')
  const push = await it.ask('content', 'push', '--yes')
  assert.deepEqual([push.reason, push.next, push.data.blocked[0].why, push.data.replace], ['changed_online', 'cliux content pull', 'gone', null])
  assert.equal((await it.ask('content', 'pull')).reason, 'local_changes')
  assert.match(it.read(RYE)!, /Mine\./)
  it.commit()
  assert.equal((await it.ask('content', 'pull')).status, 'ok')
  assert.equal(it.read(RYE), null)
})

test('a build that is late does not bring back what a newer commit replaced', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'First.')
  const first = it.commit()
  edit(it, RYE, 'First.', 'Second.')
  const second = it.commit()
  const build = it.clone(second)
  assert.equal((await build.ask('content', 'push', '--yes')).status, 'ok')
  assert.equal(site.sent.get('posts:rye')!.commit, second)
  // Nothing of a build is written into its folder.
  assert.equal(existsSync(join(build.cwd, '.cliux')), false)
  const late = await it.clone(first).ask('content', 'push', '--yes')
  assert.deepEqual([late.reason, late.data.blocked.map((one: any) => one.why), site.says('posts', 'rye').text], ['older_commit', ['older'], 'Second.'])
  const part = await it.clone(null, 'build', 1).ask('content', 'push', '--yes')
  assert.equal(part.status, 'ok')
})

test('a commit that takes a change back is written down though nothing is sent, so the change in between stays out', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  const text = it.read(RYE)!
  const first = it.commit()
  edit(it, RYE, 'About rye.', 'A slip.')
  const slip = it.commit()
  it.write(RYE, text)
  const back = it.commit()
  assert.equal((await it.clone(back).ask('content', 'push', '--yes')).data.entries.length, 0)
  assert.equal(site.sent.get('posts:rye')!.commit, back)
  // Nor does an even earlier one that says the same count as the last word.
  assert.equal((await it.clone(first).ask('content', 'push', '--yes')).status, 'ok')
  assert.equal(site.sent.get('posts:rye')!.commit, back)
  assert.equal((await it.clone(slip).ask('content', 'push', '--yes')).reason, 'older_commit')
  assert.equal(site.says('posts', 'rye').text, 'About rye.')
})

test('a build sends what was made from what stands on Cliux, and stops where somebody changed it there', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'First.')
  await it.clone(it.commit()).ask('content', 'push', '--yes')
  site.online('posts', 'rye', { text: 'By Can.' })
  edit(it, RYE, 'First.', 'Second.')
  const no = await it.clone(it.commit()).ask('content', 'push', '--yes')
  assert.deepEqual([no.reason, no.data.blocked[0].why], ['changed_online', 'changed'])
  // Somebody brings it into the repository and goes on from there.
  await it.run('content', 'pull', '--overwrite')
  edit(it, RYE, 'By Can.', 'By Can and me.')
  const ok = await it.clone(it.commit()).ask('content', 'push', '--yes')
  assert.deepEqual([ok.status, site.says('posts', 'rye').text], ['ok', 'By Can and me.'])
})

test('what was sent before it was in a commit is said to be of none, until it is in one', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  it.commit()
  edit(it, RYE, 'About rye.', 'Mine.')
  await it.ask('content', 'push', '--yes')
  assert.equal(site.sent.get('posts:rye')!.commit, null)
  const commit = it.commit()
  await it.ask('content', 'push', '--yes')
  assert.equal(site.sent.get('posts:rye')!.commit, commit)
})

test('a change on Cliux over what was sent from no commit is brought here, and builds go on from it', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  it.commit()
  edit(it, RYE, 'About rye.', 'Tried out.')
  await it.ask('content', 'push', '--yes')
  assert.equal(site.sent.get('posts:rye')!.commit, null)
  site.online('posts', 'rye', { text: 'By Can.' })
  // One who never brought it here is stopped.
  edit(it, RYE, 'Tried out.', 'Tried out, and more.')
  const no = await it.clone(it.commit()).ask('content', 'push', '--yes')
  assert.deepEqual([no.reason, no.data.blocked[0].why], ['changed_online', 'changed'])
  await it.run('content', 'pull', '--overwrite')
  edit(it, RYE, 'By Can.', 'By Can and me.')
  const ok = await it.clone(it.commit()).ask('content', 'push', '--yes')
  assert.deepEqual([ok.status, site.says('posts', 'rye').text], ['ok', 'By Can and me.'])
})

test('a new entry is made once, also when the answer was lost or a build sends it each time', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  it.write('content/posts/bran.md', '---\ntitle: Bran\n---\nNew.\n')
  edit(it, 'content/collections/team/items.json', '"items": [', '"items": [\n    { "values": { "name": "Efe" } },\n    { "values": { "name": "Efe" } },')
  const commit = it.commit()
  for (let round = 0; round < 2; round += 1) assert.equal((await it.clone(commit).ask('content', 'push', '--yes')).status, 'ok')
  assert.deepEqual([site.kinds.posts!.length, site.kinds.items!.length], [4, 4])
  // This computer never heard of it, and finds its own by the name it was sent with.
  assert.equal((await it.ask('content', 'push', '--yes')).data.entries.length, 0)
  assert.match(it.read('content/posts/bran.md')!, /^---\nid: posts-3\ntitle: Bran\naddress: bran\n_state: draft\n---\n\nNew\.\n$/)
  assert.deepEqual(JSON.parse(it.read('content/collections/team/items.json')!).items.map((one: any) => one.id), ['items-1', 'items-2', 'i1', 'i2'])
})

test('a trial run of a folder somebody else filled in promises nothing the push would refuse', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  assert.equal((await it.ask('content', 'push', '--dry-run')).status, 'ok')
  edit(it, RYE, 'About rye.', 'Mine.')
  confirmed(it.env)
  // With nothing to send there is nothing to ask for.
  assert.equal((await it.ask('content', 'push', 'content/menu.json', '--dry-run')).status, 'ok')
  assert.deepEqual([(await it.ask('content', 'push', '--dry-run')).reason, (await it.ask('content', 'push', '--yes')).reason, site.pushes.length], ['site_unconfirmed', 'site_unconfirmed', 0])
})

test('a mistake in one file stops all of them, before and on Cliux', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'Mine.')
  edit(it, 'content/products/loaf.json', '"4.50"', '4.5')
  const here = await it.ask('content', 'push', '--yes', '--allow-live')
  assert.deepEqual([here.reason, here.data.problems], ['check_failed', [{ file: 'content/products/loaf.json', line: null, rule: 'wrong_type', facts: { where: 'lines[1].price' } }]])
  assert.match((await it.run('content', 'push', '--yes', '--allow-live')).out, /content\/products\/loaf\.json +lines\[1\]\.price is of the wrong type/)
  assert.equal((await it.ask('content', 'pull')).reason, 'check_failed')
  // One that was not named does not stand in the way of the one that was.
  assert.equal((await it.ask('content', 'push', RYE, '--dry-run')).status, 'ok')
  edit(it, 'content/products/loaf.json', '4.5', '"4.80"')
  site.refuses = '4.80'
  const there = await it.ask('content', 'push', '--yes', '--allow-live')
  assert.deepEqual([there.reason, there.data.refused.map((one: any) => [one.file, one.code, one.message]), site.pushes], ['check_failed', [['content/products/loaf.json', 'not_right', 'Not that: not_right.']], []])
})

test('when it stops part of the way it says what went and what did not, and the next push sends the rest', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, 'content/menu.json', '"visible": true', '"visible": false')
  edit(it, RYE, 'About rye.', 'Mine.')
  // Right after the menu went, somebody changes the post.
  const original = site.answers['POST /sites/s1/websites/w1/content']!
  it.server.answers['POST /sites/s1/websites/w1/content'] = (heard) => {
    const answer = original(heard)
    if (heard.body.kind === 'menu' && !heard.body.dry) site.before = () => site.online('posts', 'rye', { summary: 'By Can' })
    return answer
  }
  const { reason, data, message } = await it.ask('content', 'push', '--yes')
  assert.deepEqual([reason, data.entries.map((one: any) => [one.kind, one.did]).sort(), data.refused.map((one: any) => one.code)], ['partly_sent', [['menu', 'sent'], ['posts', 'not_sent']], ['changed_online']])
  assert.match(message!, /Done: 1\. Not done: 1\./)
  assert.equal(site.says('posts', 'rye').summary, 'By Can')
  assert.deepEqual(states(await it.ask('content', 'diff')), [['Rye: again', 'both', 'changed']])
})

test('whoever changed something between the look and the push is looked at once more', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, RYE, 'About rye.', 'Mine.')
  const original = site.answers['POST /sites/s1/websites/w1/content']!
  let once = true
  it.server.answers['POST /sites/s1/websites/w1/content'] = (heard) => {
    if (once) site.online('posts', 'rye', { text: 'Mine.' })
    once = false
    return original(heard)
  }
  const { status, data } = await it.ask('content', 'push', '--yes')
  assert.deepEqual([status, data.entries], ['ok', []])
})

test('only what was named is looked at, and a kind Cliux cannot give is left out unless it was named', async () => {
  const site = full()
  site.unsupported = true
  const it = await start(site)
  const { status, data } = await it.ask('content', 'pull')
  assert.deepEqual([status, data.without, existsSync(join(it.cwd, 'content/menu.json'))], ['ok', ['menu', 'seo', 'theme'], false])
  assert.equal((await it.ask('content', 'pull', 'menu')).reason, 'unsupported_page')
  edit(it, RYE, 'About rye.', 'Mine.')
  edit(it, 'content/products/loaf.json', '4.50', '4.80')
  const push = await it.ask('content', 'push', 'posts', '--yes')
  assert.deepEqual([push.status, push.data.entries.map((one: any) => one.id), site.says('products', 'loaf').lines[0].price], ['ok', ['rye'], '4.50'])
  assert.match((await it.ask('content', 'push', 'theme')).message!, /only read here/)
  assert.match((await it.ask('content', 'push', 'postz')).message!, /postz is no file/)
  assert.deepEqual((await it.ask('content', 'diff', 'content/products')).data.entries.map((one: any) => one.id), ['loaf'])
})

test('a link is not followed, a file of no kind is named, and an id that was copied is said', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  symlinkSync('/etc/hosts', join(it.cwd, 'content/posts/hosts.md'))
  it.write('content/posts/old/x.md', 'x')
  const { data } = await it.ask('content', 'push', '--dry-run')
  assert.deepEqual(data.ignored, ['content/posts/hosts.md', 'content/posts/old/x.md'])
  it.write('content/posts/copy.md', it.read(RYE)!)
  const { data: twice } = await it.ask('content', 'push', '--dry-run')
  assert.deepEqual(twice.problems.map((one: any) => [one.file, one.rule, one.facts.other]), [[RYE, 'same_id', 'content/posts/copy.md']])
})

test('a file somebody saved while it was sent keeps what they wrote', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  it.write('content/posts/bran.md', '---\ntitle: Bran\n---\nNew.\n')
  site.before = () => it.write('content/posts/bran.md', '---\ntitle: Bran\n---\nNewer.\n')
  const { reason, message } = await it.ask('content', 'push', '--yes')
  assert.deepEqual([reason, /it was changed a moment ago/.test(message!)], ['partly_sent', true])
  assert.match(it.read('content/posts/bran.md')!, /Newer/)
  // It is found by its name, so it is not made a second time.
  assert.equal((await it.ask('content', 'push', '--yes')).status, 'ok')
  assert.deepEqual([site.kinds.posts!.length, site.says('posts', 'posts-1').text], [4, 'Newer.'])
})

test('to a person every list has its heading, in both languages', async () => {
  const site = full()
  const it = await start(site)
  const pulled = (await it.run('content', 'pull')).out
  assert.match(pulled, /The content of "Main" of Bakery\n +Posts +3 brought here/)
  // Of these there is one, whole in its file.
  assert.match(pulled, /Moved addresses +brought here\n[^]*Look +brought here\n/)
  edit(it, RYE, 'About rye.', 'Mine.')
  edit(it, 'content/products/loaf.json', '4.50', '4.80')
  const diff = await it.run('content', 'diff')
  assert.match(diff.out, /-About rye\.\n\+Mine\./)
  assert.match((await it.run('content', 'push', '--dry-run')).out, /Takes effect at once, without a publish:\n +content\/products\/loaf\.json +Loaf +changed\nBecomes a draft/)
  assert.match((await it.run('content', 'push', '--dry-run', '--lang', 'tr')).out, /Yayın beklemeden hemen geçerli olur:/)
  assert.match((await it.run('content', 'push', '--yes')).err, /1 of these takes effect at once/)
  assert.match((await it.run('content', 'push', '--yes', '--allow-live')).out, /Sent to "Main" of Bakery\nIn effect already:/)
})

test('while the website is not live, what takes effect at once is said to be seen by nobody', async () => {
  const site = full()
  const it = await start(site)
  await it.run('content', 'pull')
  edit(it, 'content/products/loaf.json', '4.50', '4.80')
  const push = (...more: string[]) => it.run('content', 'push', '--yes', '--allow-live', ...more)
  assert.doesNotMatch((await push('--dry-run')).err, /not live yet/)
  site.open.website = false
  const tried = await push('--dry-run', '--json')
  assert.equal(tried.json.data.website.published, false)
  assert.match((await push('--dry-run')).err, /"Main" is not live yet, so visitors see none of this until you publish it\./)
  assert.match((await push('--lang', 'tr')).err, /"Main" henüz yayında değil/)
  // Nothing went, so there is nothing to say about it.
  assert.doesNotMatch((await push()).err, /not live yet/)
})
