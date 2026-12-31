// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import page from '../contract/page.json' with { type: 'json' }
import { cliux, emptyFolder } from './helper.ts'

/** A site's folder with these files, and what the check says of it, as 'file:line rule'. */
async function said(files: Record<string, string>, more: { link?: string } = {}) {
  const folder = emptyFolder()
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  if (more.link) symlinkSync('/etc/hosts', join(folder, more.link))
  const { exit, json } = await cliux(['code', 'check', folder, '--json'])
  const lines = (found: Array<{ rule: string; file: string; line: number }>) => found.map((one) => `${one.file}:${one.line} ${one.rule}`)
  return { exit, errors: lines(json.data.errors), warnings: lines(json.data.warnings), data: json.data }
}

const SOUND = `import { price } from 'public/prices'
$page.onReady(function () {
  $w('#total').text = price(2)
  $w('Button').forEach((one) => one.onClick(() => $page.showToast('Hi')))
  $cms.getCollection('menu').find({}).then((all) => { $w('#total').html = all.length })
  if (!$user.isLoggedIn) return
  $router.navigateTo('/thanks')
})
`

test('code that runs is clean', async () => {
  const { exit, errors, warnings } = await said({ 'code/masterPage.js': '$page.onReady(() => {})', 'code/pages/Home.js': SOUND, 'code/public/prices.js': 'export const price = (n) => n * 3', 'code/canvas/draw.canvas.js': 'const all = await $canvas.getAll()' })
  assert.deepEqual([exit, errors, warnings], [0, [], []])
})

test('the folder of the code itself can be named too', async () => {
  assert.deepEqual((await said({ 'pages/Home.js': 'const a = ;' })).errors, ['pages/Home.js:1 syntax'])
})

const WRONG: ReadonlyArray<readonly [string, string, string]> = [
  ['syntax', 'pages/Home.js', '\nconst a = ;'],
  ['syntax', 'pages/Home.js', '\nawait $http.get("/x")'],
  ['too_large', 'pages/Home.js', `// ${'x'.repeat(page.fileBytes)}`],
  ['module_name', 'public/my prices.js', 'export const a = 1'],
  ['module_name', 'public/deep/prices.js', 'export const a = 1'],
  ['module_name', 'public/con.js', 'export const a = 1'],
  ['secret', 'pages/Home.js', `\nconst key = 'sk_live_${'a'.repeat(24)}'`],
  ['secret', 'pages/Home.js', '\n// -----BEGIN PRIVATE KEY-----'],
  // The key of this very program.
  ['secret', 'pages/Home.js', `\nconst key = 'ak_${'a'.repeat(40)}'`],
  ['import_backend', 'pages/Home.js', "\nimport { a } from 'backend/mail'"],
  ['import_unknown', 'pages/Home.js', "\nimport _ from 'lodash'"],
  ['import_unknown', 'pages/Home.js', "\nimport { a } from './prices.js'"],
  ['import_missing', 'pages/Home.js', "\nimport { a } from 'public/nowhere'"],
  ['unknown_call', 'pages/Home.js', '\n$page.reload()'],
  ['unknown_call', 'pages/Home.js', "\n$w('#a').fadeIn()"],
  ['unknown_call', 'pages/Home.js', "\n$w('Text').link"],
  ['unknown_kind', 'pages/Home.js', "\n$w('Buton').hide()"],
]
for (const [rule, file, code] of WRONG) {
  test(`${rule}: ${file.slice(0, 24)} ${code.trim().slice(0, 40)}`, async () => {
    const { exit, errors } = await said({ [file]: code })
    assert.equal(exit, 1)
    assert.deepEqual(errors, [`${file}:${code.startsWith('\n') ? 2 : 1} ${rule}`])
  })
}

test('a call that belongs to the other name is said with the right one', async () => {
  const { data } = await said({ 'pages/Home.js': '$w.onReady(() => {})\n$w.call(null, "#a")\n' })
  assert.deepEqual(data.errors.map((one: any) => [one.line, one.rule, one.facts]), [[1, 'unknown_call', { call: '$w.onReady', instead: '$page.onReady' }]])
  // A name every object has is still no name of ours.
  assert.deepEqual((await said({ 'pages/Home.js': 'const all = toString.length + valueOf.name\nconsole.log(all)' })).errors, [])
})

test('a name the file gives its own meaning is its own', async () => {
  assert.deepEqual((await said({ 'pages/Home.js': 'function draw($page) { $page.anything() }\nconst $w = (x) => x\n$w("nothing").toUpperCase()' })).errors, [])
})

test('a kept list of the elements finds a name nobody has', async () => {
  const elements = JSON.stringify({ version: 1, pages: { 'Home.js': ['total'], 'About.js': ['team'] } })
  const { exit, warnings, data } = await said({ '.cliux/elements.json': elements, 'code/pages/Home.js': "$w('#total').hide()\n$w('#team').hide()", 'code/masterPage.js': "$w('#team').hide()\n$w('#nobody').hide()" })
  assert.equal(exit, 0)
  assert.equal(data.elements, true)
  assert.deepEqual(warnings.sort(), ['code/masterPage.js:2 unknown_element', 'code/pages/Home.js:2 unknown_element'])
})

test('a link is named and not read', async () => {
  const { exit, warnings, data } = await said({ 'pages/Home.js': '' }, { link: 'pages/hosts.js' })
  assert.deepEqual([exit, warnings, data.files], [0, ['pages/hosts.js:1 link'], 1])
})
