// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { test } from 'node:test'
import { revOf } from '../src/code/copy.ts'
import { git, linked, website } from './code-site.ts'

/*
  Who may send over whom is decided by history: two builds of one repository,
  a colleague, a copy with half of the past. In every one of these a wrong
  guess would put an old text back over a new one without a word.
*/
const HOME = { id: 'page:p1', kind: 'page', name: 'Home', address: '' } as const
const FILE = 'code/pages/home.js'
const reason = async (asked: Promise<any>) => {
  const { status, reason: why } = await asked
  return why ?? status
}

/** A repository whose first commit holds what was in the panel. */
async function repository(first = '// panel 1\n') {
  const site = website('w1', [{ ...HOME, code: first }])
  const it = await linked(site)
  await it.run('code', 'pull')
  const at = [it.commit('from the panel')]
  const next = (text: string) => {
    it.write(FILE, text)
    at.push(it.commit(text))
    return at.at(-1)!
  }
  return { site, it, at, next, push: (where: { ask: typeof it.ask }) => reason(where.ask('code', 'push', '--yes')) }
}

test('the first build sends what was made from the panel, though it was edited before it was committed', async () => {
  const { site, it, next, push } = await repository()
  const second = next('// two\n')
  assert.equal(await push(it.clone(second)), 'ok')
  assert.deepEqual([site.says('page:p1'), site.commitOf('page:p1')], ['// two\n', second])

  // The panel changes it, a person brings that here and goes on from it, all in one commit.
  site.panel('page:p1', '// panel 2\n')
  assert.equal(await push(it.clone(next('// three\n'))), 'changed_online')
  it.write(FILE, '// two\n')
  await it.run('code', 'pull')
  assert.equal(it.read(FILE), '// panel 2\n')
  assert.equal(await push(it.clone(next('// panel 2, and four\n'))), 'ok')
  assert.equal(site.says('page:p1'), '// panel 2, and four\n')
})

test('an older build that finishes last is stopped, also when both are there at once', async () => {
  const { site, it, next, push } = await repository()
  const [older, newer] = [next('// two\n'), next('// three\n')]
  const [first, second] = [it.clone(older), it.clone(newer)]
  assert.equal(await push(second), 'ok')
  assert.equal(await push(first), 'older_commit')
  assert.equal(site.says('page:p1'), '// three\n')

  // The newer one comes in between the look and the push of the older one, and then the other way round.
  const [c4, c5, c6, c7] = [next('// four\n'), next('// five\n'), next('// six\n'), next('// seven\n')]
  const slip = (text: string, commit: string) => () => Object.assign(site.held[0]!, { code: text, sent: { rev: revOf(text), commit, at: '' } })
  site.before = slip('// five\n', c5)
  assert.equal(await push(it.clone(c4)), 'older_commit')
  assert.equal(site.says('page:p1'), '// five\n')
  site.before = slip('// six\n', c6)
  assert.equal(await push(it.clone(c7)), 'ok')
  assert.equal(site.says('page:p1'), '// seven\n')
})

test('a text that comes back does not let an older build through', async () => {
  const { site, it, next, push } = await repository()
  const [b, a] = [next('// b\n'), next('// panel 1\n')]
  assert.equal(await push(it.clone(b)), 'ok')
  assert.equal(await push(it.clone(a)), 'ok')
  assert.equal(await push(it.clone(b)), 'older_commit')
  assert.equal(site.says('page:p1'), '// panel 1\n')

  // The same when a build has nothing to send, and only the commit moves on.
  const later = next('// panel 1\n')
  assert.equal(await push(it.clone(later)), 'ok')
  assert.equal(site.commitOf('page:p1'), later)
  assert.equal(await push(it.clone(a)), 'ok')
  assert.equal(site.commitOf('page:p1'), later)
})

test('the panel putting an earlier text back is a change like any other', async () => {
  const { site, it, next, push } = await repository()
  assert.equal(await push(it.clone(next('// two\n'))), 'ok')
  site.panel('page:p1', '// panel 1\n')
  assert.equal(await push(it.clone(next('// three\n'))), 'changed_online')
  assert.equal(site.says('page:p1'), '// panel 1\n')
})

test('a copy with half of the history does not guess', async () => {
  const { site, it, next, push } = await repository()
  assert.equal(await push(it.clone(next('// two\n'))), 'ok')
  next('// three\n')
  const { reason: why, next: then } = await it.clone(null, 'build', 1).ask('code', 'push', '--yes')
  assert.deepEqual([why, then], ['history_needed', 'git fetch --unshallow'])
  assert.equal(site.says('page:p1'), '// two\n')
  assert.equal(await push(it.clone(null)), 'ok')
})

test('a colleague who has the commit goes on, and one who has not is told', async () => {
  const { site, it, next, push } = await repository()
  const early = it.clone(null, 'colleague')
  next('// two\n')
  assert.equal(await push(it), 'ok')
  early.write(FILE, '// theirs\n')
  early.commit()
  assert.equal(await push(early), 'history_needed')
  assert.equal(site.says('page:p1'), '// two\n')
  const up = it.clone(null, 'colleague')
  up.write(FILE, '// two and more\n')
  assert.equal(await push(up), 'ok')
  assert.deepEqual([site.says('page:p1'), site.commitOf('page:p1')], ['// two and more\n', null])
})

test('an older commit that is checked out here is not sent over what this computer sent itself', async () => {
  const { site, it, at, next, push } = await repository()
  const two = next('// two\n')
  next('// three\n')
  assert.equal(await push(it), 'ok')
  git(it.cwd, 'checkout', '-q', two)
  assert.equal(await push(it), 'older_commit')
  // The text the panel once had was changed by nobody here, so it is only named as old.
  git(it.cwd, 'checkout', '-q', at[0]!)
  assert.deepEqual((await it.ask('code', 'push', '--yes')).data.websites[0].behind, [FILE])
  assert.equal(site.says('page:p1'), '// three\n')
})

test('what was sent from no commit is no ground for a build', async () => {
  const { site, it, next, push } = await repository()
  it.write(FILE, '// tried out\n')
  assert.equal(await push(it), 'ok')
  assert.equal(site.commitOf('page:p1'), null)
  assert.equal(await push(it.clone(next('// tried out, and more\n'))), 'history_needed')
  // Sent once from where it was made, and builds go on from there.
  assert.equal(await push(it), 'ok')
  assert.equal(await push(it.clone(next('// next\n'))), 'ok')
})

test('what was tried out first and committed after that is ground enough', async () => {
  const { site, it, next, push } = await repository()
  const early = next('// b\n')
  it.write(FILE, '// tried out\n')
  assert.equal(await push(it), 'ok')
  next('// tried out\n')
  assert.equal(await push(it.clone(next('// and more\n'))), 'ok')
  assert.equal(site.says('page:p1'), '// and more\n')

  // A build from before it was tried out is an old one, though it once had the same text.
  site.held[0]!.sent = { ...site.held[0]!.sent!, rev: revOf('// b\n'), commit: null, at: new Date(Date.now() + 5000).toISOString() }
  site.held[0]!.code = '// b\n'
  git(it.cwd, 'checkout', '-q', early)
  const old = next('// old\n')
  assert.equal(await push(it.clone(old)), 'history_needed')
})

test('a change in the panel over what was tried out is brought here, and builds go on from it', async () => {
  const { site, it, next, push } = await repository()
  it.write(FILE, '// tried out\n')
  assert.equal(await push(it), 'ok')
  assert.equal(site.commitOf('page:p1'), null)
  site.panel('page:p1', '// panel 2\n')
  // One who never brought it here is stopped.
  assert.equal(await push(it.clone(next('// tried out, and more\n'))), 'changed_online')
  it.write(FILE, '// tried out\n')
  await it.run('code', 'pull')
  assert.equal(await push(it.clone(next('// panel 2, and more\n'))), 'ok')
  assert.equal(site.says('page:p1'), '// panel 2, and more\n')
})

test('what was made from the panel before something was tried out is an old build, though the text came back', async () => {
  const { site, it, next, push } = await repository()
  const old = next('// made from panel 1\n')
  it.write(FILE, '// tried out\n')
  assert.equal(await push(it), 'ok')
  site.held[0]!.sent = { ...site.held[0]!.sent!, at: new Date(Date.now() + 5000).toISOString() }
  site.panel('page:p1', '// panel 1\n')
  assert.equal(await push(it.clone(old)), 'changed_online')
  assert.equal(site.says('page:p1'), '// panel 1\n')
})

test('a folder outside Git works for the one who fills it', async () => {
  const site = website('w1', [{ ...HOME, code: '// one\n' }])
  const it = await linked(site)
  rmSync(`${it.cwd}/.git`, { recursive: true })
  await it.run('code', 'pull')
  for (const text of ['// two\n', '// three\n']) {
    it.write(FILE, text)
    assert.equal((await it.ask('code', 'push', '--yes')).status, 'ok')
  }
  assert.equal(site.says('page:p1'), '// three\n')
})
