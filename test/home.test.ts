// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import type { WebsiteStatus } from '../src/api/types.ts'
import { drawnOn } from '../src/cli/draw.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { revOf } from '../src/code/copy.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { JOBS, typedFor } from '../src/home/jobs.ts'
import { WAYS } from '../src/home/view.ts'
import { run } from '../src/run.ts'
import { LANGUAGES, wordsOf, type Language } from '../src/words/index.ts'
import { computer, yes } from './computer.ts'
import type { Answers } from './fake-cliux.ts'
import { emptyFolder } from './helper.ts'
import { keyboard } from './keyboard.ts'
import { screen } from './screen.ts'

const siteOf = (n: number, more: object = {}) => ({ id: `s${n}`, name: `Site ${n}`, agency: n % 2 ? 'North' : null, canWrite: true, websites: [{ id: `w${n}`, name: `Site ${n}`, address: `https://site${n}.example`, published: true }], ...more })
const statusOf = (id: string, more: object = {}): WebsiteStatus => ({
  site: { id: `s${id}`, name: `Site ${id}` },
  website: { id: `w${id}`, name: `Site ${id}`, published: true, address: `https://site${id}.example` },
  lastPublishedAt: new Date().toISOString(),
  publishingNow: false,
  changes: { draft: 'd'.repeat(64), first: false, pages: [], parts: [] },
  brokenCode: [],
  domains: [],
  waiting: [],
  links: { console: 'https://cliux.com/dashboard', editor: null },
  ...more,
})
const waits = { changes: { draft: 'd'.repeat(64), first: false, pages: [{ id: 'p1', name: 'Home', what: 'changed' }, { id: 'p2', name: 'Menu', what: 'new' }], parts: ['code'] } }

/** Somebody at a window who typed `cliux`, and what they see. */
async function sitting({ sites = [siteOf(1), siteOf(2), siteOf(3)], statuses = {}, answers = {}, columns = 80, rows = 24, signedIn = true, folder = {}, language = 'en', env = {} }: { sites?: any[]; statuses?: Record<string, object>; answers?: Answers; columns?: number; rows?: number; signedIn?: boolean; folder?: Record<string, string>; language?: Language; env?: Record<string, string> } = {}) {
  const each = Object.fromEntries(sites.flatMap(({ id, websites }) => websites.map((one: any) => [`GET /sites/${id}/websites/${one.id}`, () => ({ data: statusOf(one.id.slice(1), { website: one, ...statuses[one.id] }) })])))
  const it = await computer({ 'GET /sites': () => ({ data: { sites, next: null } }), ...each, ...answers })
  if (signedIn) await it.signIn(yes)
  const person = keyboard()
  const on = screen({ columns, rows, keyboard: person.keys })
  const cwd = emptyFolder()
  mkdirSync(join(cwd, '.git'))
  for (const [file, text] of Object.entries(folder)) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), text)
  }
  const { CI: _, ...own } = it.env as Record<string, string>
  const terminal: Terminal = { result: () => assert.fail('something was written past the window'), say: () => assert.fail('something was written past the window'), piped: async () => null, asks: true, env: { ...own, ...env }, cwd, window: on.window, paper: (words) => drawnOn(on.window, words) }
  let exit: number | null = null
  const ended = run(['--lang', language], terminal, { commands: COMMANDS, typedAs: 'cliux' }).then((code) => (exit = code))
  const text = async () => (await on.lines()).map((line) => line.text).join('\n')
  const until = async (what: RegExp, most = 4000) => {
    for (const from = Date.now(); Date.now() - from < most; await new Promise((done) => setTimeout(done, 5))) if (what.test(await text())) return text()
    assert.fail(`never seen: ${what}\n${await text()}`)
  }
  const heard = (line: RegExp) => it.server.heard.filter((one) => line.test(one.line)).length
  return { ...it, on, person, cwd, text, until, ended, heard, press: person.press, exit: () => exit, async quit() {
    await person.press('q')
    assert.equal(await ended, 0)
    assert.equal(person.isRaw(), false)
  } }
}
/** The window is somebody's own again: no other screen, and a cursor. */
const givenBack = (written: string) => written.lastIndexOf('\u001b[?1049l') > written.lastIndexOf('\u001b[?1049h') && written.lastIndexOf('\u001b[?25h') > written.lastIndexOf('\u001b[?25l')

test('the sites are on the left, and all about the one somebody is on beside them', async () => {
  const it = await sitting({ statuses: { w1: waits, w3: { brokenCode: [{ file: 'code/pages/home.js', line: 3 }] } } })
  const first = await it.until(/ ✗ Site 3 [^]*Not live yet/)
  assert.match(first, /^◆ {2}Cliux +ada@example\.com, 3 sites\n─+┬─+\n ~ Site 1 +3 │ {2}Site 1 +● live\n ● Site 2 +│ {2}https:\/\/site1\.example\n/)
  assert.match(first, /│ {2}Published {2}today, \d\d:\d\d\n/)
  assert.match(first, /│ {2}Not live yet\n +│ {2}~ Home {2}changed\n +│ {2}\+ Menu {2}new\n +│ {2}~ Also {2}code\n/)
  assert.match(first, /\n─+┴─+\n ↑↓ choose {3}Enter what to do {3}p publish {3}/)
  await it.press('down')
  assert.match(await it.text(), /│ {2}Site 2 +● live\n/)
  assert.match(await it.text(), /Everything that is saved is live/)
  await it.press('down', 'j')
  assert.match(await it.text(), /│ {2}Site 1 +● live\n/)
  await it.press('k')
  assert.match(await it.text(), /code\/pages\/home\.js, line 3/)
  await it.quit()
  assert.ok(givenBack(it.on.written()))
  assert.equal(await it.text(), '')
})

test('Cliux is asked once about each site in the window, and about none that is not', async () => {
  const it = await sitting({ sites: Array.from({ length: 40 }, (_, i) => siteOf(i + 1)), rows: 20 })
  await it.until(/40 sites/)
  await it.until(/ ● Site 16\b/)
  await new Promise((done) => setTimeout(done, 40))
  assert.equal(it.heard(/websites/), 16)
  // Who passes many asks about the one they stay on, and those around it.
  for (let i = 0; i < 30; i += 1) await it.press('down')
  await it.until(/│ {2}Site 31 /)
  await it.until(/ ● Site 38\b/)
  await new Promise((done) => setTimeout(done, 40))
  const asked = it.heard(/websites/)
  assert.equal(asked, 32)
  await it.press('up', 'down')
  await new Promise((done) => setTimeout(done, 200))
  assert.equal(it.heard(/websites/), asked)
  // The sign at the edge says that there are more.
  assert.match(await it.text(), /Site 23 +… │/)
  await it.press('r')
  await it.until(/ ● Site 31\b/)
  assert.ok(it.heard(/websites/) > asked)
  await it.quit()
})

test('a site is found by writing, in the letters of any language', async () => {
  const it = await sitting({ sites: [siteOf(1), siteOf(2, { name: 'Işık Fırını', websites: [{ id: 'w2', name: 'Blog', address: null, published: false }, { id: 'w9', name: 'Shop', address: null, published: false }] })] })
  await it.until(/ ● Site 1/)
  await it.press('/', 'f', 'ı', 'r')
  const found = await it.text()
  assert.match(found, / Find: fır/)
  assert.match(found, /Işık Fırını \/ Blog +│/)
  assert.doesNotMatch(found, / Site 1 /)
  // A letter that does something elsewhere is a letter here.
  await it.press('q')
  assert.match(await it.text(), /Nothing is called that/)
  await it.press('backspace', 'down', 'enter')
  assert.match(await it.text(), /│ {2}Işık Fırını \/ Shop +○ not live yet/)
  assert.match(await it.text(), / Site 1 /)
  await it.quit()
})

test('each job is the command it says, with the website named unless the folder is for it', () => {
  for (const { typed } of [...JOBS, ...Object.values(WAYS).filter((way) => way !== null).map((typed) => ({ typed }))]) assert.ok(COMMANDS.some(({ name }) => `${typed.join(' ')} `.startsWith(`${name} `)), typed.join(' '))
  assert.equal(new Set([...JOBS.map(({ key }) => key), 'j', 'k', 'r', 'q', '/', '?']).size, JOBS.length + 6)
  const item = { site: { id: 's1', name: 'A', agency: null, canWrite: true }, website: { id: 'w1', name: 'A', address: null, published: true }, alone: false }
  assert.deepEqual(typedFor(JOBS[0]!, item, 'w1'), ['publish', '--wait'])
  assert.deepEqual(typedFor(JOBS[0]!, item, null), ['publish', '--wait', '--site', 's1', '--website', 'w1'])
  assert.deepEqual(typedFor(JOBS[0]!, { ...item, alone: true }, 'w2'), ['publish', '--wait', '--site', 's1'])
})

test('a key runs its command in the window as it was, and Enter comes back to what is so now', async () => {
  let live = false
  const approval = { id: 'a1', what: 'site.publish', url: 'https://cliux.com/connect/approvals/a1', until: '2027-01-03T10:00:00.000Z' }
  const it = await sitting({
    answers: {
      'GET /sites/s2/websites/w2': () => ({ data: statusOf('2', live ? {} : waits) }),
      'POST /sites/s2/websites/w2/publish': () => ({ data: { approval, run: null } }),
      'GET /approvals/a1': () => ((live = true), { data: { id: 'a1', command: 'publish', place: 'Site 2', state: 'done', why: null, left: [], url: null, until: approval.until } }),
      'GET /sites/s2/websites/w2/versions': () => ({ data: { versions: [{ id: 'r4', version: 4, at: approval.until, what: 'publish', result: 'live', why: null, current: true }] } }),
    },
  })
  await it.until(/ ~ Site 2 +3 /)
  await it.press('down', 'p')
  const said = await it.until(/Enter goes back to your sites/)
  assert.match(said, /^\$ cliux publish --wait --site s2 --lang en\n◆ {2}Cliux {2}Site 2\n/)
  assert.match(said, /https:\/\/cliux\.com\/connect\/approvals\/a1/)
  assert.match(said, /✓ {2}Version 4 is live/)
  assert.ok(givenBack(it.on.written()))
  await it.press('enter')
  await it.until(/ ● Site 2 +│[^]*Everything that is saved is live/)
  // There is nothing to publish now, and that is said where the keys are.
  await it.press('p')
  assert.match((await it.text()).split('\n').at(-1)!, /^ ! Everything that is saved is live/)
  await it.press('down')
  assert.match((await it.text()).split('\n').at(-1)!, /↑↓ choose/)
  await it.quit()
  // What the command said stays in the window.
  assert.match(await it.text(), /Version 4 is live/)
})

test('Enter lists what can be done, and only that', async () => {
  const it = await sitting({ sites: [siteOf(1, { canWrite: false }), siteOf(2)], folder: { 'cliux.json': '{"version":1,"site":"s2","website":"w2"}' } })
  // It opens on the website of the folder.
  const first = await it.until(/│ {2}Site 2 +● live[^]*This folder is for this website/)
  assert.match(first, /s send code/)
  await it.press('enter')
  assert.match(await it.text(), /│ {3}o {2}Open the website[^]*│ {3}d {2}Compare its code[^]*│ {3}s {2}Send its code/)
  await it.press('escape', 'up', 'enter')
  const other = await it.text()
  assert.match(other, /│ {2}Site 1 /)
  assert.doesNotMatch(other, /Publish|Compare its code|preview/)
  await it.press('escape', 'd')
  assert.match(await it.text(), /\n ! This folder is not for this website/)
  await it.press('v')
  assert.match(await it.text(), /\n ! You may only look/)
  await it.press('?')
  assert.match(await it.text(), /p +Publish +cliux publish --wait/)
  await it.press('escape')
  await it.press('enter', 'down', 'enter')
  assert.match(await it.until(/Enter goes back/), /\$ cliux open console --site s1 --lang en/)
  await it.press('q')
  assert.equal(await it.ended, 0)
  assert.equal(it.person.isRaw(), false)
})

test('who is not signed in has three ways on', async () => {
  const it = await sitting({ signedIn: false })
  const first = await it.until(/You are not signed in yet/)
  assert.match(first, /Sign in +cliux login *\n +Try a plugin, without an account +cliux plugins init *\n +See every command +cliux commands/)
  await it.press('up', 'enter')
  assert.match(await it.until(/Enter goes back/), /\$ cliux commands --lang en/)
  await it.press('enter')
  await it.until(/You are not signed in yet/)
  assert.equal(it.server.heard.length, 0)
  await it.quit()
})

test('a computer that was signed out on Cliux, one without sites and a closed door say what is so', async () => {
  const gone = await sitting({ answers: { 'GET /sites': () => ({ status: 401, error: { code: 'not_signed_in' } }) } })
  assert.match(await gone.until(/You are not signed in here, or this sign-in has ended/), /Sign in +cliux login/)
  await gone.quit()
  const none = await sitting({ sites: [] })
  assert.match(await none.until(/This computer was given no site/), /Sign in again and choose sites +cliux login/)
  await none.quit()
  const closed = await sitting({ answers: { 'GET /sites': () => ({ status: 503, error: { code: 'cli_closed' } }) } })
  await closed.until(/switched off at the moment/)
  closed.server.answers['GET /sites'] = () => ({ data: { sites: [siteOf(1)], next: null } })
  await closed.press('enter')
  await closed.until(/ ● Site 1/)
  // It ends while somebody looks at it.
  closed.server.answers['GET /sites/s1/websites/w1'] = () => ({ status: 401, error: { code: 'not_signed_in' } })
  await closed.press('r')
  await closed.until(/this sign-in has ended/)
  await closed.quit()
})

test('without a connection that is said, tried again when asked, and no other site is asked about', async () => {
  const it = await sitting({ answers: { 'GET /sites': () => 'drop' } })
  const said = await it.until(/Cliux could not be reached: the connection broke/)
  assert.match(said, /Try again +r *\n +Look at this computer +cliux doctor/)
  it.server.answers['GET /sites'] = () => ({ data: { sites: [siteOf(1), siteOf(2), siteOf(3)], next: null } })
  for (const n of [1, 2, 3]) it.server.answers[`GET /sites/s${n}/websites/w${n}`] = () => 'drop'
  await it.press('r')
  await it.until(/│ {2}Cliux could not be reached[^]*r asks again/)
  await new Promise((done) => setTimeout(done, 60))
  assert.equal(it.heard(/w2|w3/), 0)
  await it.quit()
  // One site that is closed to this computer hides no other.
  const shut = await sitting({ answers: { 'GET /sites/s2/websites/w2': () => ({ status: 403, error: { code: 'place_closed' } }) } })
  await shut.until(/ ✗ Site 2[^]* ● Site 3/)
  await shut.press('down')
  assert.match(await shut.text(), /│ {2}The command line is switched off there/)
  await shut.quit()
})

test('a window that changes its size is drawn anew, and one that is too small says so', async () => {
  const it = await sitting({ statuses: { w1: waits } })
  await it.until(/ ● Site 3/)
  it.on.resize(50, 12)
  assert.match(await it.text(), /This window is too small\. It takes 60 columns and\n16 lines\.$/)
  await it.press('p', 'enter')
  assert.equal(it.heard(/publish/), 0)
  for (const [columns, rows] of [[60, 16], [120, 40], [200, 50]] as const) {
    it.on.resize(columns, rows)
    const lines = await it.on.lines()
    assert.equal(lines.length, rows, `${columns}x${rows}`)
    assert.equal(lines.some(({ goesOn }) => goesOn), false, `${columns}x${rows}`)
    assert.match(lines.at(-1)!.text, /\? keys {3}q leave$/)
  }
  await it.quit()
})

test('everything has room in every language and size, whatever the sites are called', async () => {
  const evil = 'Ba\ufdd2\u001b[2Jke\u001b]0;x\u0007ry 漢字漢字 👩\u200d👩\u200d👧 ' + 'long '.repeat(20)
  for (const language of LANGUAGES)
    for (const [columns, rows] of [[60, 16], [80, 24], [120, 30]] as const) {
      const sites = [siteOf(1, { name: evil, agency: evil, websites: [{ id: 'w1', name: evil, address: `https://${'a'.repeat(90)}.example`, published: true }] }), ...Array.from({ length: 30 }, (_, i) => siteOf(i + 2))]
      const many = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, name: `${evil} ${i}`, what: 'changed' }))
      const it = await sitting({ language, columns, rows, sites, statuses: { w1: { changes: { draft: 'd', first: false, pages: many, parts: ['code'] }, domains: [{ domain: `${'b'.repeat(70)}.example`, main: true, state: 'dns' }], waiting: [{ id: 'a', command: 'publish', url: `https://cliux.com/connect/approvals/${'c'.repeat(60)}`, until: new Date().toISOString() }] } } })
      const words = wordsOf(language)
      await it.until(new RegExp(words.status.waiting))
      const look = async (what: string) => {
        const lines = await it.on.lines()
        assert.equal(lines.length, rows, `${language} ${columns} ${what}`)
        assert.equal(lines.find(({ goesOn }) => goesOn)?.text, undefined, `${language} ${columns} ${what}`)
        assert.ok(lines.at(-1)!.text.trim(), `${language} ${columns} ${what}`)
      }
      await look('sites')
      for (const [key, what] of [['enter', 'jobs'], ['escape', 'sites again'], ['?', 'keys'], ['escape', 'sites'], ['/', 'search'], ['s', 'searching']] as const) {
        await it.press(key)
        await look(what)
      }
      await it.press('escape')
      await it.quit()
      const ours = /\u001b\[(?:[\d;]*m|2K|G|H|A|J|\?25[lh]|\?2026[lh]|\?1049[lh]|\d+;1H)/g
      assert.doesNotMatch(it.on.written().replace(ours, ''), /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/)
    }
})

test('who leaves does not wait for an answer that is on its way', async () => {
  const it = await sitting({ answers: { 'GET /sites/s1/websites/w1': () => new Promise<never>(() => {}) } })
  await it.until(/│ {2}Site 1 [^]*Asking Cliux/)
  await it.quit()
  const waiting = it.server.heard.find(({ line }) => line.includes('w1'))!
  assert.equal(await Promise.race([waiting.over.then(() => 'gone'), new Promise((done) => setTimeout(done, 1000, 'still waits'))]), 'gone')
})

test('Ctrl+C, and a mistake of ours, give the window back', async () => {
  const stopped = await sitting()
  await stopped.until(/ ● Site 3/)
  await stopped.press('stop')
  assert.equal(await stopped.ended, 130)
  assert.ok(givenBack(stopped.on.written()))
  const broken = await sitting({ answers: { 'GET /sites/s1/websites/w1': () => ({ data: { nothing: 'of what was asked' } }) } })
  assert.equal(await broken.ended, 1)
  assert.ok(givenBack(broken.on.written()))
  assert.match(await broken.text(), /✗ {2}Something went wrong in the program itself\./)
  assert.equal(broken.person.isRaw(), false)
})

test('only somebody at a window of some size gets it', async () => {
  const small = await sitting({ columns: 50 })
  assert.equal(await small.ended, 0)
  assert.match(await small.text(), /Usage: cliux <command>/)
  assert.doesNotMatch(small.on.written(), /\?1049h/)
  assert.ok(!existsSync(join(small.cwd, 'cliux.json')))
})

test('code of this folder that was not sent is shown, and p says to send it first', async () => {
  const [old, now] = ['const a = 1\n', 'const a = 2\n']
  const folder = { 'cliux.json': JSON.stringify({ version: 1, site: 's1', website: 'w1', code: { 'code/pages/home.js': 'page:p1' } }), '.cliux/seen.json': JSON.stringify({ version: 1, websites: { w1: { 'page:p1': { rev: revOf(old), commit: null } } } }), 'code/pages/home.js': now }
  const answers: Answers = { 'GET /sites/s1/websites/w1/code': () => ({ data: { site: { id: 's1', name: 'Site 1' }, website: { id: 'w1', name: 'Site 1' }, files: [{ id: 'page:p1', kind: 'page', name: 'Home', address: '', code: old, rev: revOf(old), stamp: 'x', changed: null, sent: null }] } }) }
  for (const [language, head, first] of [['en', /Not sent from this folder/, /not sent yet\. First: s/], ['tr', /Bu klasörde gönderilmemiş/, /henüz gönderilmedi\. Önce: s/]] as const)
    for (const columns of [60, 100]) {
      const it = await sitting({ sites: [siteOf(1)], folder, answers, language, columns, rows: 16 })
      assert.match(await it.until(head), /code\/pages\/home\.js/)
      await it.press('p')
      await it.until(first)
      assert.equal(it.heard(/publish/), 0)
      await it.quit()
    }
})
