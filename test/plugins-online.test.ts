// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { copyFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { manifestIn } from '../src/plugin/zip.ts'
import { computer, confirmed, KEY, ME, yes } from './computer.ts'
import type { Answers } from './fake-cliux.ts'
import { cliux, emptyFolder, starter } from './helper.ts'

const north = { id: 'a1', name: 'North', allSites: false, plugins: true }
const south = { id: 'a2', name: 'South', allSites: true, plugins: false }
const site = { id: 's1', name: 'Demo', agency: 'North', canWrite: true, websites: [] }
/** The slug of the starter. */
const SLUG = 'announcement'
const P = `/agencies/a1/plugins/${SLUG}`
const url = 'https://cliux.com/agency/a1/plugins/p1'
const version = (number: string, state: string, more: object = {}) => ({ version: number, state, uploadedAt: '2027-01-02T10:00:00.000Z', note: null, warnings: [], triedOn: [], url: `${url}/versions/v`, ...more })
const plugin = (versions: object[], more: object = {}) => ({ agency: { id: 'a1', name: 'North' }, slug: SLUG, name: 'Announcement', state: 'draft', stopped: null, live: null, url, versions, listing: { missing: [], url }, waiting: [], ...more })
const approval = { id: 'x1', what: 'Publish', url: 'https://cliux.com/connect/approvals/x1', until: '2027-01-03T10:00:00.000Z' }
const asked = (state: string, why: object | null = null) => ({ data: { id: 'x1', command: 'plugins publish', place: 'North', state, why, left: [], url: null, until: approval.until } })
const moved = (number: string, state: string) => () => ({ data: { version: number, state, url } })

async function vendor(answers: Answers = {}, agencies = [north, south]) {
  const it = await computer({ 'GET /me': () => ({ data: { ...ME, agencies } }), 'GET /sites': () => ({ data: { sites: [site], next: null } }), ...answers })
  await it.signIn(yes)
  const cwd = starter('widget')
  const lines = () => it.server.heard.filter(({ line }) => !/login|about|GET \/me|GET \/sites/.test(line))
  return { ...it, cwd, lines, run: (...typed: string[]) => cliux(typed, { env: it.env, cwd }) }
}

test('a plugin is made from its manifest, for the one agency whose plugins this computer was given', async () => {
  const it = await vendor({ 'POST /agencies/a1/plugins': ({ body }) => ({ data: { ...body, url } }) })
  const { exit, json } = await it.run('plugins', 'create', '--json')
  assert.equal(exit, 0)
  assert.deepEqual([json.data.agency, json.data.slug], [{ id: 'a1', name: 'North' }, SLUG])
  assert.deepEqual(it.lines()[0]!.body, { slug: SLUG, name: json.data.name })
  // What is typed goes before what the folder says.
  await it.run('plugins', 'create', '--slug', 'other', '--name', 'Other')
  assert.deepEqual(it.lines()[1]!.body, { slug: 'other', name: 'Other' })
})

test('with two agencies nobody guesses which one, and with none nobody asks', async () => {
  const two = await vendor({ 'POST /agencies/a2/plugins': ({ body }) => ({ data: { ...body, url } }) }, [north, { ...south, plugins: true }])
  const no = await two.run('plugins', 'create', '--json')
  assert.deepEqual([no.exit, two.lines().length], [2, 0])
  assert.match(no.json.message!, /--agency is missing/)
  assert.equal((await two.run('plugins', 'create', '--agency', 'south', '--json')).json.data.agency.id, 'a2')
  const none = await vendor({}, [south])
  const said = await none.run('plugins', 'list', '--json')
  assert.deepEqual([said.exit, said.json.next], [2, 'cliux login'])
})

test('a folder is checked, packed and uploaded, and what would be refused is never sent', async () => {
  const it = await vendor({ [`POST ${P}/versions`]: () => ({ data: { version: '1.0.0', state: 'draft', warnings: [{ code: 'permissions', message: 'Asks for more.' }], notes: [], listing: { missing: ['Upload an icon.'], url }, url } }) })
  const { json } = await it.run('plugins', 'upload', '--json')
  assert.deepEqual([json.data.version, json.data.state, json.data.warnings], ['1.0.0', 'draft', [{ code: 'permissions', message: 'Asks for more.' }]])
  // What a review will ask for is known from the first upload on.
  assert.deepEqual(json.data.listing, { missing: ['Upload an icon.'], url })
  const zip = Buffer.from(it.lines()[0]!.body.zip, 'base64')
  assert.equal(JSON.parse(manifestIn(zip)!).slug, SLUG)

  writeFileSync(join(it.cwd, 'widget.html'), '<script>go()</script>')
  const bad = await it.run('plugins', 'upload', '--json')
  assert.deepEqual([bad.json.reason, bad.json.data.errors.map((one: { code: string }) => one.code), bad.json.data.agency, bad.json.data.listing], ['check_failed', ['inline-script'], null, null])
  assert.equal(it.lines().length, 1)
})

test('a zip goes as it is, to the plugin its manifest names', async () => {
  const it = await vendor({ [`POST ${P}/versions`]: () => ({ data: { version: '1.0.0', state: 'draft', warnings: [], notes: [], listing: { missing: [], url }, url } }) })
  const { zip } = (await it.run('plugins', 'pack', '--json')).json.data
  const elsewhere = emptyFolder()
  copyFileSync(zip, join(elsewhere, 'mine.zip'))
  const sent = await cliux(['plugins', 'upload', 'mine.zip', '--json'], { env: it.env, cwd: elsewhere })
  assert.equal(sent.exit, 0, sent.out)
  writeFileSync(join(elsewhere, 'other.zip'), 'not a zip')
  const no = await cliux(['plugins', 'upload', 'other.zip', '--json'], { env: it.env, cwd: elsewhere })
  assert.deepEqual([no.json.reason, it.lines().length], ['usage', 1])
})

test('what Cliux itself found is shown as what was found here, in its own words', async () => {
  const it = await vendor({ [`POST ${P}/versions`]: () => ({ status: 422, error: { code: 'upload_refused', message: 'The bundle did not pass the checks.', facts: { why: 'checksFailed' }, data: { errors: [{ code: 'host', file: 'manifest.json', message: 'That host is ours.' }], warnings: [], notes: [] } } }) })
  const { exit, json } = await it.run('plugins', 'upload', '--json')
  assert.deepEqual([exit, json.reason, json.message, json.data.errors], [1, 'upload_refused', 'The bundle did not pass the checks.', [{ code: 'host', file: 'manifest.json', message: 'That host is ours.' }]])
  assert.match((await it.run('plugins', 'upload')).out, /manifest\.json: That host is ours\./)
})

test('a plugin nobody made yet is one command away', async () => {
  const it = await vendor({ [`POST ${P}/versions`]: () => ({ status: 404, error: { code: 'not_found', facts: { what: 'plugin' } } }) })
  assert.equal((await it.run('plugins', 'upload', '--json')).json.next, 'cliux plugins create .')
})

test('the newest version that can go on is the one that is meant, and a named one is left to Cliux', async () => {
  const versions = [version('1.3.0', 'draft'), version('1.2.0', 'in_review'), version('1.1.0', 'draft'), version('1.0.0', 'published')]
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin(versions) }), [`POST ${P}/versions/1.3.0/submit`]: moved('1.3.0', 'in_review'), [`POST ${P}/versions/1.2.0/withdraw`]: moved('1.2.0', 'draft'), [`POST ${P}/versions/1.0.0/submit`]: () => ({ status: 409, error: { code: 'cannot', message: 'Only a draft can be sent.', facts: { why: 'onlyDraftSent' } } }) })
  assert.deepEqual((await it.run('plugins', 'submit', '--yes', '--json')).json.data, { agency: { id: 'a1', name: 'North' }, slug: SLUG, version: '1.3.0', state: 'in_review', url })
  assert.equal((await it.run('plugins', 'withdraw', '--yes', '--json')).json.data.version, '1.2.0')
  const no = await it.run('plugins', 'submit', '1.0.0', '--yes', '--json')
  assert.deepEqual([no.json.reason, no.json.message], ['cannot', 'Only a draft can be sent.'])
  assert.equal((await it.run('plugins', 'publish', '--json')).json.reason, 'not_approved_yet')
  versions.shift()
  assert.equal((await it.run('plugins', 'withdraw', '--json')).json.reason, 'usage', 'nobody said yes')
  // The one in review is newer than the draft, and is not what is sent.
  await it.run('plugins', 'submit', '--yes')
  assert.equal(it.lines().at(-1)!.line, `POST ${P}/versions/1.1.0/submit`)
})

test('nothing is sent for review unasked, or while something is missing', async () => {
  const listing = { missing: ['Upload an icon.', 'Choose a category.'], url }
  let missing = true
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin([version('1.0.0', 'draft')], missing ? { listing } : {}) }) })
  const no = await it.run('plugins', 'submit', '--yes', '--json')
  assert.deepEqual([no.json.reason, no.json.data], ['listing_incomplete', listing])
  const said = await it.run('plugins', 'submit', '--yes')
  assert.match(said.err, /Upload an icon\.\n\s+Choose a category\.\n.*plugins\/p1/)
  missing = false
  const unasked = await it.run('plugins', 'submit', '--json')
  assert.deepEqual([unasked.exit, unasked.json.reason], [2, 'usage'])
  assert.equal(it.lines().some(({ line }) => line.startsWith('POST')), false)
})

test('a version goes live by a yes on Cliux and by no flag', async () => {
  const states = ['waiting', 'running', 'done']
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin([version('1.1.0', 'approved')]) }), [`POST ${P}/versions/1.1.0/publish`]: () => ({ data: { approval, run: null } }), 'GET /approvals/x1': () => asked(states.shift()!) })
  const { json } = await it.run('plugins', 'publish', '--json')
  assert.deepEqual([json.data.state, json.data.approval.url], ['waiting', approval.url])
  assert.equal((await it.run('plugins', 'publish', '--yes', '--json')).json.reason, 'usage')
  const waited = await it.run('plugins', 'publish', '--wait')
  assert.deepEqual([waited.exit, waited.out.trim()], [0, `${SLUG} 1.1.0 is live.`])
  assert.match(waited.err, /connect\/approvals\/x1/)
})

test('a no on Cliux ends the waiting, and a key is told why it cannot', async () => {
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin([version('1.1.0', 'approved')]) }), [`POST ${P}/versions/1.1.0/publish`]: ({ headers }) => (headers.authorization === `Cliux ${KEY}` ? { data: { approval, run: null } } : { status: 403, error: { code: 'access_denied', message: 'A key cannot publish a plugin.' } }), 'GET /approvals/x1': () => asked('declined') })
  assert.equal((await it.run('plugins', 'publish', '--wait', '--json')).out.includes('"declined"'), true)
  const built = await cliux(['plugins', 'publish', '--json'], { cwd: it.cwd, env: { ...it.env, CLIUX_SERVER_TOKEN: 'a-key-of-a-build-1234567890' } })
  assert.deepEqual([built.json.reason, built.json.message], ['access_denied', 'A key cannot publish a plugin.'])
})

test('a trial goes on a site the person confirmed once, and comes off again', async () => {
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin([version('1.1.0', 'rejected'), version('1.0.0', 'draft')]) }), [`POST ${P}/versions/1.0.0/test`]: ({ body }) => ({ data: { version: '1.0.0', site: { id: 's1', name: 'Demo' }, on: !body.remove, url } }) })
  const first = await it.run('plugins', 'test', '--site', 'demo', '--yes', '--json')
  assert.equal(first.json.reason, 'site_unconfirmed')
  assert.equal(it.lines().some(({ line }) => line.startsWith('POST')), false)
  // A trial run says no more than the command itself would do.
  assert.equal((await it.run('plugins', 'test', '--site', 'demo', '--dry-run', '--json')).json.reason, 'site_unconfirmed')
  // The same yes as for its code: the person linked a folder to it, or answered the question.
  confirmed(it.env, 's1')
  assert.deepEqual((await it.run('plugins', 'test', '--site', 'demo', '--yes', '--json')).json.data, { state: 'done', agency: { id: 'a1', name: 'North' }, slug: SLUG, version: '1.0.0', site: { id: 's1', name: 'Demo' }, on: true, url })
  const off = await it.run('plugins', 'test', '--site', 'demo', '--remove', '--yes')
  assert.match(off.out, /not tried on "Demo" any more/)
  assert.deepEqual(it.lines().filter(({ line }) => line.startsWith('POST')).map(({ body }) => body), [{ siteId: 's1', remove: false }, { siteId: 's1', remove: true }])
})

test('the status is read as a person asks for it: where it stands, what was written, what is missing', async () => {
  const versions = [version('1.1.0', 'changes_requested', { note: 'The button does nothing.\nPlease look.' }), version('1.0.0', 'something-newer', { triedOn: [{ id: 's1', name: 'Demo' }] })]
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin(versions, { listing: { missing: ['Upload an icon.'], url }, waiting: [{ id: 'x1', command: 'plugins publish', url: approval.url, until: approval.until }] }) }), 'GET /agencies/a1/plugins': () => ({ data: { agency: { id: 'a1', name: 'North' }, terms: { accepted: false, url: `${url}/agreement` }, plugins: [{ slug: SLUG, name: 'Announcement', state: 'draft', live: null, latest: { version: '1.1.0', state: 'in_review' }, url }] } }) })
  const { out } = await it.run('plugins', 'status')
  for (const part of [/1\.1\.0 +changes requested/, /The button does nothing\.\n\s+Please look\./, /something-newer/, /tried on Demo/, /Upload an icon\./, /approvals\/x1/]) assert.match(out, part)
  const list = await it.run('plugins', 'list')
  assert.match(list.out, /has not accepted the developer agreement yet: .*agreement/)
  assert.match(list.out, /announcement +Announcement, draft, 1\.1\.0 in review/)
  const away = await cliux(['plugins', 'status', '--json'], { env: it.env, cwd: emptyFolder() })
  assert.deepEqual([away.json.reason, away.json.next], ['usage', 'cliux plugins list'])
})

test('with --dry-run every one of them looks and none of them does', async () => {
  const it = await vendor({ [`GET ${P}`]: () => ({ data: plugin([version('1.3.0', 'draft'), version('1.2.0', 'in_review'), version('1.1.0', 'approved')]) }) })
  confirmed(it.env, 's1')
  const dry = async (...typed: string[]) => {
    const { exit, json } = await it.run('plugins', ...typed, '--dry-run', '--json')
    assert.equal(exit, 0, typed.join(' '))
    return [json.data.state, json.data.version ?? null]
  }
  assert.deepEqual(await dry('create'), ['dry_run', null])
  assert.deepEqual(await dry('upload'), ['dry_run', '1.0.0'])
  assert.deepEqual(await dry('test', '--site', 'demo'), ['dry_run', '1.3.0'])
  assert.deepEqual(await dry('test', '--site', 'demo', '--remove'), ['dry_run', '1.3.0'])
  assert.deepEqual(await dry('submit'), ['dry_run', '1.3.0'])
  assert.deepEqual(await dry('withdraw'), ['dry_run', '1.2.0'])
  assert.deepEqual(await dry('publish'), ['dry_run', '1.1.0'])
  assert.deepEqual(it.lines().filter(({ line }) => line.startsWith('POST ')), [])
  // Said to a person, with the place it would be done in.
  const said = await it.run('plugins', 'test', '--site', 'demo', '--dry-run')
  assert.match(said.out, /announcement 1\.3\.0 would be put on "Demo"/)
  assert.match(said.err, /Nothing was done/)
})
