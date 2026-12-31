// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { website } from './code-site.ts'
import { computer, yes } from './computer.ts'
import { contentSite, item, post } from './content-site.ts'
import type { Answers } from './fake-cliux.ts'
import { cliux, emptyFolder } from './helper.ts'

const site = { id: 's1', name: 'Bakery' }
const main = { id: 'w1', name: 'Main', published: true, address: null }
const SITES = [
  { ...site, agency: null, canWrite: true, websites: [main, { ...main, id: 'w9', name: 'Landing' }] },
  { id: 's2', name: 'Clinic', agency: 'North', canWrite: true, websites: [{ ...main, id: 'w2' }] },
]
async function signedIn(answers: Answers, linked = true) {
  const it = await computer({ 'GET /sites': () => ({ data: { sites: SITES, next: null } }), ...answers })
  await it.signIn(yes)
  const cwd = emptyFolder()
  mkdirSync(join(cwd, '.git'))
  const run = (...typed: string[]) => cliux(typed, { env: it.env, cwd })
  if (linked) await run('link', '--site', 's1', '--website', 'w1')
  const from = it.server.heard.length
  return { ...it, cwd, run, ask: async (...typed: string[]) => (await run(...typed, '--json')).json, heard: () => it.server.heard.slice(from).filter(({ line }) => line !== 'GET /sites') }
}

const missing = (text: string) => ({ code: 'missing-title', message: text })
const review = (id: string, of = site) => ({ site: of, website: { id, name: 'Main' }, reviewed: 3, whole: [missing('The sitemap is off.')], pages: [{ id: 'p1', name: 'About', address: '/about', found: [missing('No title.'), missing('No description.')] }] })

test('the review is of one website, of the sites that are named, or of all', async () => {
  const it = await signedIn({
    'GET /sites/s1/websites/w1/seo': () => ({ data: review('w1') }),
    'GET /sites/s1/websites/w9/seo': () => ({ status: 409, error: { code: 'unsupported_page' } }),
    'GET /sites/s2/websites/w2/seo': () => ({ data: { ...review('w2', { id: 's2', name: 'Clinic' }), whole: [], pages: [] } }),
  })
  const { out } = await it.run('seo', 'review')
  assert.match(out, /Bakery \/ Main {2}3 pages\n {2}The whole website +The sitemap is off\.\n {2}About {2}\/about +No title\.\n {2,}No description\./)
  const reached = async (...typed: string[]) => {
    const { data } = await it.ask('seo', 'review', ...typed)
    return [data.websites.map((one: any) => one.website.id), data.failed.map((one: any) => [one.website.id, one.reason])]
  }
  assert.deepEqual(await reached('--all-sites'), [['w1', 'w2'], [['w9', 'unsupported_page']]])
  assert.deepEqual(await reached('--sites', 'clinic'), [['w2'], []])
  // One website by its id, though its site has another.
  assert.deepEqual(await reached('--sites', 'w1,s2'), [['w1', 'w2'], []])
  assert.match((await it.run('seo', 'review', '--sites', 'Clinic')).out, /Nothing to put right/)
  for (const typed of [['--all-sites', '--sites', 'Clinic'], ['--sites', 'Clinic', '--website', 'w1'], ['--sites', 'nobody']]) assert.equal((await it.ask('seo', 'review', ...typed)).reason, 'usage', typed.join())
})

const delivery = (id: string, state: string, more: object = {}) => ({
  id,
  form: { id: 'f1', name: 'Contact' },
  to: { kind: 'webhook', target: 'hooks.example.com/…9f2c', on: true },
  state,
  tries: state === 'sent' ? 1 : 8,
  status: state === 'sent' ? 200 : 500,
  why: state === 'failed' ? { code: 'http', message: 'The receiver answered with status 500.' } : null,
  at: '2027-01-02T10:00:00.000Z',
  sentAt: null,
  ...more,
})
/** Pages of two. */
function forms(rows: any[]) {
  const sent: string[][] = []
  const answers: Answers = {
    'GET /sites/s1/deliveries': ({ query }) => {
      const fit = rows.filter((one) => !query.state || one.state === query.state)
      const from = query.after ? fit.findIndex(({ id }) => id === query.after) + 1 : 0
      return { data: { site, deliveries: fit.slice(from, from + 2), next: from + 2 < fit.length ? fit[from + 1].id : null } }
    },
    'GET /sites/s2/deliveries': () => ({ data: { site: { id: 's2', name: 'Clinic' }, deliveries: [], next: null } }),
    'POST /sites/s1/deliveries/resend': ({ body }) => {
      sent.push(body.deliveries)
      return { data: { results: body.deliveries.map((id: string) => ({ id, outcome: rows.find((one) => one.id === id)?.state === 'failed' ? 'again' : rows.some((one) => one.id === id) ? 'not_failed' : 'not_found' })) } }
    },
  }
  return { answers, sent }
}

test('what forms sent on is listed to the number that was asked for, once for a site', async () => {
  const { answers } = forms([delivery('d1', 'failed'), delivery('d2', 'sent'), delivery('d3', 'waiting', { tries: 0 }), delivery('d4', 'waiting', { tries: 2 })])
  const it = await signedIn(answers)
  const { out, err: said } = await it.run('deliveries', 'list', '--limit', '3')
  assert.match(out, /d1 {2}Contact {2}webhook hooks\.example\.com\/…9f2c {2}not sent after 8 tries\. The receiver answered with status 500\./)
  assert.match(out, /d3 .* waits to be sent/)
  assert.doesNotMatch(out, /d4/)
  assert.match(said, /--limit shows more/)
  const all = await it.ask('deliveries', 'list', 'Contact', '--all-sites')
  assert.deepEqual(all.data.sites.map((one: any) => [one.site.id, one.deliveries.length, one.more]), [['s1', 4, false], ['s2', 0, false]])
  assert.equal(it.heard().at(-1)!.query.form, 'Contact')
  assert.deepEqual((await it.ask('deliveries', 'list', '--state', 'failed')).data.sites[0].deliveries.map((one: any) => one.id), ['d1'])
})

test('only what failed is sent again, after a yes', async () => {
  const failed = Array.from({ length: 53 }, (_, n) => delivery(`d${n}`, 'failed'))
  const { answers, sent } = forms([...failed, delivery('ok', 'sent')])
  const it = await signedIn(answers)
  assert.equal((await it.ask('deliveries', 'resend')).reason, 'usage')
  assert.equal((await it.ask('deliveries', 'resend', 'd1', '--all-failed')).reason, 'usage')
  assert.equal((await it.ask('deliveries', 'resend', 'd1', '--form', 'Contact', '--yes')).reason, 'usage')
  const dry = await it.ask('deliveries', 'resend', '--all-failed', '--dry-run')
  assert.deepEqual([dry.data.state, dry.data.results.length], ['dry_run', 53])
  assert.equal((await it.ask('deliveries', 'resend', 'd1')).status, 'failed')
  assert.equal(sent.length, 0)
  const some = await it.ask('deliveries', 'resend', 'd1', 'ok', 'none', 'd1', '--yes')
  assert.deepEqual(some.data.results.map(({ id, outcome, target }: any) => [id, outcome, target]), [['d1', 'again', 'hooks.example.com/…9f2c'], ['ok', 'not_failed', null], ['none', 'not_found', null]])
  assert.equal((await it.ask('deliveries', 'resend', '--all-failed', '--yes')).data.results.length, 53)
  assert.deepEqual(sent.map((one) => one.length), [3, 50, 3])
})

const change = (id: string, more: object = {}) => ({ id, what: 'Changed the moved addresses', about: null, command: 'content push', mine: true, from: 'Desk', at: '2027-01-02T10:00:00.000Z', until: '2027-02-01T10:00:00.000Z', takenBackAt: null, seenAtOnce: true, ...more })
function undoes(more: object = {}) {
  const asked: boolean[] = []
  const answers: Answers = {
    'GET /sites/s1/changes': () => ({ data: { site, changes: [change('c1'), change('c2', { mine: false, from: null, about: 'Can', takenBackAt: '2027-01-03T10:00:00.000Z' })], next: null } }),
    'POST /sites/s1/changes/c1/undo': ({ body }) => {
      asked.push(body.dry)
      return { data: { site, what: 'Changed the moved addresses', about: null, back: 2, left: 1, lines: [{ name: '/old', was: '/new', now: `/${'long'.repeat(40)}` }, { name: '/gone', was: null, now: '/x' }], seenAtOnce: true, ...more } }
    },
    'POST /sites/s1/changes/c2/undo': () => ({ status: 409, error: { code: 'already_undone' } }),
  }
  return { answers, asked }
}

test('what the command line changed is listed, with nobody else named', async () => {
  const it = await signedIn(undoes().answers)
  const { out } = await it.run('changes', 'list')
  assert.match(out, /c1 {2}Changed the moved addresses {2}.*Desk/)
  assert.match(out, /c2 {2}Changed the moved addresses: Can {2}taken back {2}.*by somebody else/)
})

test('a change is tried first, and goes back only with what it takes', async () => {
  const { answers, asked } = undoes()
  const it = await signedIn(answers)
  const dry = await it.ask('changes', 'undo', 'c1', '--dry-run')
  assert.deepEqual([dry.data.state, dry.data.lines[1]], ['dry_run', { name: '/gone', was: null, now: '/x' }])
  const live = await it.ask('changes', 'undo', 'c1', '--yes')
  assert.deepEqual([live.reason, live.data.state, live.data.back], ['live_change', 'stopped', 2])
  assert.equal((await it.ask('changes', 'undo', 'c1', '--allow-live')).status, 'failed')
  assert.deepEqual(asked, [true, true, true])
  assert.match((await it.run('changes', 'undo', 'c1', '--allow-live', '--yes')).out, /2 things went back to what it was\. 1 thing stays/)
  assert.deepEqual(asked.slice(3), [true, false])
  // Which things, and what each says now and then, on a line that fits.
  const said = await it.run('changes', 'undo', 'c1', '--dry-run')
  assert.match(said.out, /\/old +\/longlong[a-z]+\.\.\. -> \/new\n/)
  assert.equal((await it.ask('changes', 'undo', 'c2', '--yes')).reason, 'already_undone')
})

test('one that waits for a publish needs no word about visitors', async () => {
  const { answers, asked } = undoes({ seenAtOnce: false, left: 0 })
  const it = await signedIn(answers)
  assert.equal((await it.ask('changes', 'undo', 'c1', '--yes')).data.state, 'undone')
  assert.deepEqual(asked, [true, false])
})

test('a site that was never changed from here is not changed by a flag alone', async () => {
  const { answers, asked } = undoes()
  const { answers: more, sent } = forms([delivery('d1', 'failed')])
  const it = await signedIn({ ...answers, ...more }, false)
  writeFileSync(join(it.cwd, 'cliux.json'), JSON.stringify({ version: 1, site: 's1', website: 'w1' }))
  assert.equal((await it.ask('changes', 'undo', 'c1', '--yes', '--allow-live')).reason, 'site_unconfirmed')
  assert.equal((await it.ask('deliveries', 'resend', 'd1', '--yes')).reason, 'site_unconfirmed')
  assert.equal((await it.ask('changes', 'undo', 'c1', '--dry-run')).reason, 'site_unconfirmed')
  assert.equal((await it.ask('deliveries', 'resend', 'd1', '--dry-run')).reason, 'site_unconfirmed')
  assert.deepEqual([asked.filter((dry) => !dry), sent], [[], []])
})

const page = (id: string, address: string, design: unknown = { objects: [id] }) => ({ id, name: `Page ${id}`, address, design })
function archived(pages: any[]) {
  const code = website('w1', [{ id: 'site', kind: 'site', name: 'masterPage.js', code: 'let a = 1\r\n' }, { id: 'page:p1', kind: 'page', name: 'Home', address: '', code: null }, { id: 'module:m1', kind: 'public', name: 'prices.js', code: 'export {}\n' }])
  const content = contentSite({ posts: [post('rye', {}), post('oven', {}, true), post('mill', {})], items: [item('i1', { name: 'Ada' }, true)] })
  const answers: Answers = {
    ...code.answers,
    ...content.answers,
    'GET /sites/s1/websites/w1/pages': ({ query }) => {
      const from = Number(query.after ?? 0)
      return { data: { site, website: { id: 'w1', name: 'Main' }, pages: pages.slice(from, from + 2), next: from + 2 < pages.length ? String(from + 2) : null } }
    },
  }
  return { answers, code, content }
}
const filesIn = (folder: string) => (readdirSync(folder, { recursive: true, withFileTypes: true }) as any[]).filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name).slice(folder.length + 1).replaceAll('\\', '/')).sort()

test('an archive holds every page, the code and the content, and says that it cannot be put back', async () => {
  const it = await signedIn(archived([page('p1', '/'), page('p2', '/über-uns'), page('p3', '/uber/uns'), page('p4', '/con'), page('p5', '/new', null)]).answers)
  const before = readdirSync(it.cwd)
  const { out, err: said } = await it.run('export', 'kept/december')
  assert.match(said, /no way to put one back/)
  assert.match(out, /"Main" of Bakery is in kept/)
  assert.match(said, /no design to keep.*: Page p5/)
  const folder = join(it.cwd, 'kept/december')
  assert.deepEqual(filesIn(folder), [
    'README.md', 'archive.json', 'code/masterPage.js', 'code/public/prices.js',
    'content/collections/team/fields.json', 'content/collections/team/items.json', 'content/posts/mill.md', 'content/posts/oven.md', 'content/posts/rye.md', 'content/seo.json', 'content/theme.json',
    'pages/con-p4.json', 'pages/home.json', 'pages/uber-uns-p3.json', 'pages/uber-uns.json',
  ])
  assert.deepEqual(JSON.parse(readFileSync(join(folder, 'pages/home.json'), 'utf8')), { format: 1, id: 'p1', name: 'Page p1', address: '/', design: { objects: ['p1'] } })
  assert.equal(readFileSync(join(folder, 'code/masterPage.js'), 'utf8'), 'let a = 1\n')
  const told = JSON.parse(readFileSync(join(folder, 'archive.json'), 'utf8'))
  assert.deepEqual([told.format, told.restorable, told.pages.length, told.pages[4].file, 'folder' in told], [1, false, 5, null, false])
  // The folder of the website itself is as it was.
  assert.deepEqual(readdirSync(it.cwd).sort(), [...before, 'kept'].sort())
  assert.equal((await it.ask('export', 'kept/december')).reason, 'folder_not_empty')
})

test('without a name the archive is called after the site and the day, and an empty folder will do', async () => {
  const it = await signedIn(archived([page('p1', '/')]).answers)
  const { data } = await it.ask('export')
  assert.match(data.folder, /^cliux-bakery-\d{4}-\d{2}-\d{2}$/)
  mkdirSync(join(it.cwd, 'mine'))
  assert.equal((await it.ask('export', 'mine')).data.folder, 'mine')
  assert.ok(existsSync(join(it.cwd, 'mine/archive.json')))
  assert.deepEqual(readdirSync(it.cwd).filter((name) => name.includes('.part')), [])
})

test('what a website keeps in another way is said to be left out', async () => {
  const { answers, content } = archived([page('p1', '/', null)])
  content.unsupported = true
  const it = await signedIn({ ...answers, 'GET /sites/s1/websites/w1/code': () => ({ status: 409, error: { code: 'unsupported_page' } }) })
  const { data } = await it.ask('export', 'kept')
  assert.deepEqual(data.without, ['code', 'menu', 'seo', 'theme'])
  assert.deepEqual([data.pages[0].file, data.code], [null, []])
})

test('an archive that stops half way leaves nothing behind', async () => {
  const { answers } = archived([page('p1', '/'), page('p2', '/a'), page('p3', '/b')])
  const it = await signedIn({ ...answers, 'GET /sites/s1/websites/w1/content': () => ({ status: 403, error: { code: 'place_closed' } }) })
  assert.equal((await it.ask('export', 'deep/kept')).reason, 'place_closed')
  const bad = archived([page('p1', '/')])
  bad.code.held[2]!.name = '../../out.js'
  const other = await signedIn(bad.answers)
  assert.equal((await other.ask('export', 'kept')).reason, 'unsafe_name')
  for (const { cwd } of [it, other]) assert.deepEqual(readdirSync(cwd).sort(), ['.git', 'cliux.json'])
})

test('an AI app is told only what is open', async () => {
  let agents: object = { connector: null, skills: null }
  const it = await computer({ 'GET /about': () => ({ data: { open: true, agents } }) })
  const none = await it.run('agents', 'setup')
  assert.deepEqual([none.exit, none.out], [0, ''])
  assert.match(none.err, /can use this program\. cliux commands --json/)
  agents = { connector: 'https://mcp.example.com/mcp', skills: null }
  assert.match((await it.run('agents', 'setup')).out, /Claude Code {2}claude mcp add --transport http cliux https:\/\/mcp\.example\.com\/mcp/)
  agents = { connector: 'https://mcp.example.com/mcp', skills: 'example/skills' }
  const { json } = await it.run('agents', 'setup', '--json')
  assert.deepEqual(json.data.steps.map((one: any) => one.run), ['/plugin marketplace add example/skills', '/plugin install cliux@cliux', 'codex plugin marketplace add example/skills'])
})
