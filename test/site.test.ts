// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Session } from '../src/account/session.ts'
import { sure } from '../src/project/where.ts'
import type { Context } from '../src/registry.ts'
import { wordsOf } from '../src/words/index.ts'
import { computer, KEY, yes } from './computer.ts'
import type { Answers } from './fake-cliux.ts'
import { cliux, emptyFolder } from './helper.ts'

const bakery = { id: 's1', name: 'Bakery', agency: null, canWrite: true, websites: [{ id: 'w1', name: 'Main', published: true }] }
const clinic = { id: 's2', name: 'Clinic', agency: 'North', canWrite: false, websites: [{ id: 'w2', name: 'Main', published: true }, { id: 'w3', name: 'Landing', published: false }] }
const DRAFT = 'd'.repeat(64)
const W1 = '/sites/s1/websites/w1'
const statusOf = (change: object = {}) => ({
  site: { id: 's1', name: 'Bakery' },
  website: { id: 'w1', name: 'Main', published: true, address: 'https://bakery.example' },
  lastPublishedAt: '2027-01-02T10:00:00.000Z',
  publishingNow: false,
  changes: { draft: DRAFT, first: false, pages: [{ id: 'p1', name: 'About', what: 'changed' }], parts: ['menu', 'something-newer'] },
  brokenCode: [],
  domains: [],
  waiting: [],
  links: { console: 'https://cliux.com/dashboard/s1', editor: 'https://cliux.com/dashboard/s1/editor' },
  ...change,
})
const approval = { id: 'a1', what: 'site.publish', url: 'https://cliux.com/connect/approvals/a1', until: '2027-01-03T10:00:00.000Z' }
const asked = (state: string, why: object | null = null) => ({ data: { id: 'a1', command: 'publish', place: 'Bakery', state, why, left: [], url: null, until: approval.until } })
const version = (change: object = {}) => ({ id: 'r7', version: 7, at: '2027-01-02T10:00:00.000Z', what: 'publish', result: 'live', why: null, current: true, ...change })

async function signedIn(answers: Answers = {}) {
  const it = await computer({
    'GET /sites': ({ query }) => ({ data: { sites: query.after ? [clinic] : [bakery], next: query.after ? null : 's1' } }),
    [`GET ${W1}`]: () => ({ data: statusOf() }),
    [`GET ${W1}/versions`]: () => ({ data: { versions: [version()] } }),
    ...answers,
  })
  await it.signIn(yes)
  const cwd = emptyFolder()
  mkdirSync(join(cwd, '.git'))
  const at = (folder: string) => (...typed: string[]) => cliux(typed, { env: it.env, cwd: folder })
  return { ...it, cwd, at, run: at(cwd) }
}
const project = (cwd: string) => JSON.parse(readFileSync(join(cwd, 'cliux.json'), 'utf8'))

test('a folder is linked to the website that was named, and says so to the folders below it', async () => {
  const it = await signedIn()
  const { json } = await it.run('link', '--site', 'bakery', '--json')
  assert.deepEqual(json.data, { site: { id: 's1', name: 'Bakery' }, website: { id: 'w1', name: 'Main' }, canWrite: true, file: 'cliux.json' })
  assert.deepEqual(project(it.cwd), { version: 1, site: 's1', website: 'w1' })
  assert.equal(readFileSync(join(it.cwd, 'cliux.json'), 'utf8').includes(it.server.url), false)
  const below = join(it.cwd, 'src/deep')
  mkdirSync(below, { recursive: true })
  assert.equal((await it.at(below)('status', '--json')).json.data.websites[0].website.id, 'w1')
  // The file is the one above, and every folder below that is meant with it.
  assert.match((await it.at(below)('link', '--site', 'bakery')).err, /in a folder above this one/)
  // And no further up than the repository: a file in somebody's home folder says nothing about this one.
  const inner = join(it.cwd, 'other')
  mkdirSync(join(inner, '.git'), { recursive: true })
  assert.equal((await it.at(inner)('status', '--json')).json.reason, 'not_linked')
})

test('what could be meant twice is not guessed', async () => {
  const it = await signedIn()
  for (const [typed, says] of [
    [['link'], /--site is missing/],
    [['link', '--site', 'Clinic'], /--website is missing/],
    [['link', '--site', 'Nobody'], /nothing here is called "Nobody"/],
  ] as const) {
    const { exit, json } = await it.run(...typed, '--json')
    assert.equal(exit, 2, typed.join(' '))
    assert.match(json.message!, says)
  }
  assert.equal(existsSync(join(it.cwd, 'cliux.json')), false)
  assert.equal((await it.run('link', '--site', 's2', '--website', 'Landing', '--json')).json.data.canWrite, false)
})

test('a folder that holds the code of one website is not turned into another one', async () => {
  const it = await signedIn()
  const file = { version: 1, site: 's1', website: 'w1', code: { 'pages/home.js': 'p1' } }
  writeFileSync(join(it.cwd, 'cliux.json'), JSON.stringify(file))
  assert.equal((await it.run('link', '--site', 'Clinic', '--website', 'Landing', '--json')).json.reason, 'linked_elsewhere')
  // From a folder inside it the sentence names the file where it is: there is none here to delete.
  mkdirSync(join(it.cwd, 'other'))
  assert.match((await it.at(join(it.cwd, 'other'))('link', '--site', 'Clinic', '--website', 'Landing')).err, /as \.\.[/\\]cliux\.json says/)
  assert.equal((await it.run('link', '--json')).json.status, 'ok')
  assert.deepEqual(project(it.cwd), file)
})

test('a file that names no place is said to be unusable', async () => {
  const it = await signedIn()
  for (const text of ['{', '{}', '{"version":1,"site":"../me","website":"w1"}', '{"version":2,"site":"s1","website":"w1"}']) {
    writeFileSync(join(it.cwd, 'cliux.json'), text)
    assert.equal((await it.run('status', '--json')).json.reason, 'project_invalid', text)
  }
})

test('the status says what is not live, and lists every website on one line each', async () => {
  const it = await signedIn({
    'GET /sites/s2/websites/w2': () => ({ status: 403, error: { code: 'place_closed' } }),
    'GET /sites/s2/websites/w3': () => ({ data: statusOf({ site: { id: 's2', name: 'Clinic' }, website: { id: 'w3', name: 'Landing', published: false, address: null }, brokenCode: [{ file: 'site.js', line: 4 }], changes: null }) }),
  })
  await it.run('link', '--site', 'Bakery')
  const one = await it.run('status')
  assert.match(one.out, /Bakery \/ Main {2}https:\/\/bakery\.example/)
  // A part this version has no word for is still named.
  assert.match(one.out, /Not live yet +About \(changed\), the menu, something-newer/)
  const { json } = await it.run('status', '--all-sites', '--json')
  assert.deepEqual(json.data.websites.map((each: any) => each.website.id), ['w1', 'w3'])
  assert.deepEqual(json.data.failed.map((each: any) => [each.website.id, each.reason]), [['w2', 'place_closed']])
  const all = await it.run('status', '--all-sites')
  assert.equal(all.out.trim().split('\n').length, 3, all.out)
  assert.match(all.out, /Clinic \/ Landing +not live yet, could not be found out now, 1 file of code does not run/)
  assert.equal((await it.run('status', '--all-sites', '--site', 's1', '--json')).json.reason, 'usage')
})

test('publishing asks for exactly what was shown, and hands the link on', async () => {
  const it = await signedIn({ [`POST ${W1}/publish`]: () => ({ data: { approval, run: null } }) })
  await it.run('link', '--site', 'Bakery')
  const dry = await it.run('publish', '--dry-run', '--json')
  assert.equal(dry.json.data.state, 'dry_run')
  assert.equal(it.server.heard.some(({ line }) => line.startsWith('POST /sites')), false)
  const { exit, out, err } = await it.run('publish')
  assert.equal(exit, 0)
  assert.equal(out, `${approval.url}\n`)
  assert.match(err, /About +changed/)
  // And until when the link is good.
  assert.match(err, /Open until 3 Jan 2027/)
  const sent = it.server.heard.at(-1)!
  assert.deepEqual(sent.body, { draft: DRAFT })
  assert.match(String(sent.headers['idempotency-key']), /^[0-9a-f-]{36}$/)
})

test('the first publish says that everything goes, and not only what was counted', async () => {
  const it = await signedIn({ [`GET ${W1}`]: () => ({ data: statusOf({ changes: { draft: DRAFT, first: true, pages: [{ id: 'p1', name: 'About', what: 'new' }], parts: ['menu'] } }) }), [`POST ${W1}/publish`]: () => ({ data: { approval, run: null } }) })
  await it.run('link', '--site', 'Bakery')
  assert.match((await it.run('publish')).err, /About +new[^]*Also +everything else that is saved/)
})

test('--yes is no yes to a publish', async () => {
  const it = await signedIn()
  await it.run('link', '--site', 'Bakery')
  for (const typed of [['publish', '--yes'], ['rollback', '3', '--yes']]) assert.equal((await it.run(...typed, '--json')).json.reason, 'usage', typed.join(' '))
})

test('nothing saved, a draft that moved on and a plan that ended are told apart', async () => {
  let changes: object | null = { draft: DRAFT, first: false, pages: [], parts: [] }
  let error = { code: 'draft_changed' } as object
  const it = await signedIn({ [`GET ${W1}`]: () => ({ data: statusOf({ changes }) }), [`POST ${W1}/publish`]: () => ({ status: 409, error }) })
  await it.run('link', '--site', 'Bakery')
  // Nothing to publish is not a failure: a build that runs on every commit goes on.
  const none = await it.run('publish', '--wait', '--json')
  assert.deepEqual([none.exit, none.json.data.state], [0, 'unchanged'])
  assert.equal(it.server.heard.some(({ line }) => line === `POST ${W1}/publish`), false)
  changes = statusOf().changes
  error = { code: 'nothing_changed' }
  const meanwhile = await it.run('publish', '--json')
  assert.deepEqual([meanwhile.exit, meanwhile.json.data.state], [0, 'unchanged'])
  error = { code: 'draft_changed' }
  assert.equal((await it.run('publish', '--json')).json.reason, 'draft_changed')
  error = { code: 'cannot', message: 'Another publish is running.', facts: { why: 'publish_running' } }
  const { json } = await it.run('publish', '--json')
  assert.deepEqual([json.reason, json.message], ['cannot', 'Another publish is running.'])
})

test('--wait ends with what happened', async () => {
  let states: any[] = []
  const it = await signedIn({ [`POST ${W1}/publish`]: () => ({ data: { approval, run: null } }), 'GET /approvals/a1': () => states.shift() ?? asked('waiting') })
  await it.run('link', '--site', 'Bakery')
  const wait = async (...next: any[]) => {
    states = next
    const { exit, out } = await it.run('publish', '--wait', '--json')
    return { exit, ...JSON.parse(out.trim().split('\n').at(-1)!), first: JSON.parse(out.split('\n')[0]!) }
  }
  const done = await wait(asked('waiting'), asked('running'), asked('done'))
  assert.deepEqual([done.data.state, done.data.version, done.exit], ['live', 7, 0])
  assert.deepEqual([done.first.event, done.first.url], ['approval', approval.url])
  assert.equal((await wait(asked('declined'))).reason, 'declined')
  assert.equal((await wait(asked('expired', { code: 'expired', message: 'It lapsed.' }))).reason, 'not_approved')
  const failed = await wait(asked('failed', { code: 'x', message: 'A page could not be drawn.' }))
  assert.deepEqual([failed.reason, failed.exit], ['publish_failed', 1])
  assert.match(failed.message, /A page could not be drawn\./)
  assert.deepEqual([(await wait()).reason], ['wait_timeout'])
})

test('a key that may publish does not wait for anybody, and the version it began is the one it reports', async () => {
  const runs = [version({ id: 'r8', version: 8, result: 'running', current: false }), version({ id: 'r8', version: 8 })]
  const it = await signedIn({
    [`POST ${W1}/publish`]: ({ headers }) => (headers.authorization === `Cliux ${KEY}` ? { data: { approval: null, run: { id: 'r8', version: 8 } } } : { status: 401, error: { code: 'not_signed_in' } }),
    [`GET ${W1}/versions`]: () => ({ data: { versions: [runs.length > 1 ? runs.shift() : runs[0]] } }),
  })
  await it.run('link', '--site', 'Bakery')
  assert.match((await it.run('publish')).out, /Version 8 is on its way/)
  assert.match((await it.run('publish', '--wait')).out, /Version 8 is live\. https:\/\/bakery\.example/)
  runs.splice(0, 2, version({ id: 'r8', version: 8, result: 'failed', why: { code: 'x', message: 'No room.' } }))
  assert.match((await it.run('publish', '--wait')).err, /No room\./)
})

test('going back says what the next publish does', async () => {
  const it = await signedIn({ [`POST ${W1}/rollback`]: ({ body }) => (body.version === 3 ? { data: { approval, run: null } } : { status: 404, error: { code: 'version_gone' } }) })
  await it.run('link', '--site', 'Bakery')
  assert.match((await it.run('rollback', '3')).err, /the next publish brings it back/)
  assert.equal((await it.run('rollback', '4', '--json')).json.reason, 'version_gone')
  assert.equal((await it.run('rollback', 'three', '--json')).json.reason, 'usage')
  assert.match((await it.run('versions', 'list')).out, /^7 +.*published +visitors see this one/)
})

test('a folder somebody else made changes nothing on a site this computer never changed', async () => {
  const it = await signedIn({ [`POST ${W1}/preview`]: ({ body }) => ({ data: { url: 'https://cliux.com/preview/t', page: { id: 'p1', name: 'Home' }, until: `2027-01-0${body.days}T00:00:00.000Z` } }) })
  // A cloned repository brings its own cliux.json, and an AI that runs commands adds --yes to all of them.
  writeFileSync(join(it.cwd, 'cliux.json'), JSON.stringify({ version: 1, site: 's1', website: 'w1' }))
  const { json } = await it.run('preview', '--yes', '--json')
  assert.deepEqual([json.reason, json.next], ['site_unconfirmed', 'cliux link --site s1'])
  assert.equal((await it.run('preview', '--dry-run', '--json')).json.reason, 'site_unconfirmed')
  assert.equal(it.server.heard.some(({ line }) => line.endsWith('/preview')), false)
  await it.run('link', '--site', 's1')
  assert.equal((await it.run('preview', '--json')).json.reason, 'usage')
  assert.equal((await it.run('preview', '--yes', '--json')).json.data.url, 'https://cliux.com/preview/t')
  assert.match((await it.run('preview', '--yes', '--days', '3')).err, /Code does not run in it/)
  // Another account on the same computer is asked again.
  await it.signIn(yes, ['--profile', 'work'])
  assert.equal((await it.run('preview', '--yes', '--profile', 'work', '--json')).json.reason, 'site_unconfirmed')
  // A build brings a key of its own, made for the places it reaches: with --yes it is not stopped.
  const build = { terminal: { env: it.env, asks: false }, json: true, words: wordsOf('en') } as unknown as Context
  const session = { server: it.server.url, key: KEY, profile: null } as Session
  await sure(build, session, { id: 's9', name: 'New' }, { yes: true, question: '' })
  await assert.rejects(sure(build, session, { id: 's9', name: 'New' }, { yes: false, question: '' }), /usage/)
})

test('a name from a site cannot write to the terminal', async () => {
  const it = await signedIn({ [`GET ${W1}`]: () => ({ data: statusOf({ site: { id: 's1', name: 'Ba\u001b]0;gone\u0007kery\u202e' } }) }) })
  await it.run('link', '--site', 's1')
  const { out } = await it.run('status')
  assert.equal(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e]/.test(out), false, JSON.stringify(out))
})

test('open says where the page is, and that a website nobody can see has none', async () => {
  let published = true
  const it = await signedIn({ [`GET ${W1}`]: () => ({ data: published ? statusOf() : statusOf({ website: { id: 'w1', name: 'Main', published: false, address: null } }) }) })
  await it.run('link', '--site', 's1')
  assert.equal((await it.run('open')).out, 'https://cliux.com/dashboard/s1\n')
  assert.equal((await it.run('open', 'site')).out, 'https://bakery.example\n')
  published = false
  assert.equal((await it.run('open', 'site', '--json')).json.reason, 'not_published')
})

test('with --dry-run a link and a way back are looked up and not made', async () => {
  const it = await signedIn()
  await it.run('link', '--site', 'bakery')
  const link = (await it.run('preview', '--dry-run', '--json')).json
  assert.deepEqual([link.status, link.data.state, link.data.website.name, link.data.url], ['ok', 'dry_run', 'Main', null])
  const back = (await it.run('rollback', '7', '--dry-run', '--json')).json
  assert.deepEqual([back.data.to, back.data.state, back.data.approval], [7, 'dry_run', null])
  assert.equal((await it.run('rollback', '4', '--dry-run', '--json')).json.reason, 'version_gone')
  assert.deepEqual(it.server.heard.filter(({ line }) => line.startsWith(`POST ${W1}`)), [])
})
