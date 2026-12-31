// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { inflateRawSync } from 'node:zlib'
import { KINDS } from '../src/commands/plugins-init.ts'
import { slugOf } from '../src/work/plugins-init.ts'
import { cliux, emptyFolder, starter } from './helper.ts'

/** The files of a zip, read by its central directory. */
function unzipped(zip: Buffer): Map<string, string> {
  const end = zip.lastIndexOf(Buffer.from('PK\u0005\u0006', 'latin1'))
  const files = new Map<string, string>()
  let at = zip.readUInt32LE(end + 16)
  for (let left = zip.readUInt16LE(end + 10); left > 0; left -= 1) {
    const [method, size, name, extra, note, from] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42)] as [number, number, number, number, number, number]
    const start = from + 30 + zip.readUInt16LE(from + 26) + zip.readUInt16LE(from + 28)
    const bytes = zip.subarray(start, start + size)
    files.set(zip.subarray(at + 46, at + 46 + name).toString('utf8'), (method === 8 ? inflateRawSync(bytes) : bytes).toString('utf8'))
    at += 46 + name + extra + note
  }
  return files
}

test('every kind of new plugin is taken by the upload as it is, with nothing to say about it', async () => {
  for (const kind of KINDS) {
    const cwd = emptyFolder()
    const made = await cliux(['plugins', 'init', '--name', 'Çalışma Saatleri', '--kind', kind, '--json'], { cwd })
    assert.equal(made.exit, 0, made.out)
    assert.equal(made.json.data.slug, 'calisma-saatleri')
    const manifest = JSON.parse(readFileSync(join(cwd, 'calisma-saatleri/manifest.json'), 'utf8'))
    assert.equal(manifest.name, 'Çalışma Saatleri')
    const { exit, json } = await cliux(['plugins', 'check', 'calisma-saatleri', '--json'], { cwd })
    assert.equal(exit, 0)
    assert.deepEqual([json.data.errors, json.data.warnings, json.data.advice], [[], [], []], kind)
  }
})

test('a new plugin is written over nothing', async () => {
  const cwd = emptyFolder()
  mkdirSync(join(cwd, 'notes'))
  writeFileSync(join(cwd, 'notes/mine.txt'), 'mine')
  const { exit, json } = await cliux(['plugins', 'init', 'notes', '--name', 'Notes', '--kind', 'widget', '--json'], { cwd })
  assert.equal(exit, 1)
  assert.equal(json.reason, 'folder_not_empty')
  assert.deepEqual(readdirSync(join(cwd, 'notes')), ['mine.txt'])
})

test('a name becomes an id, or is refused in words', async () => {
  assert.equal(slugOf('Fiyat Listesi'), 'fiyat-listesi')
  assert.equal(slugOf('  İstanbul & Ğüzel -- Şey  '), 'istanbul-guzel-sey')
  assert.equal(slugOf('日本'), null)
  assert.equal(slugOf('cliux'), null)
  assert.ok(slugOf(`${'long '.repeat(30)}`)!.length <= 48)
  const { json } = await cliux(['plugins', 'init', '--name', '日本', '--kind', 'widget', '--json'])
  assert.equal(json.reason, 'usage')
})

test('what the upload would refuse ends with 1 and is listed', async () => {
  const folder = starter('widget', { 'widget.html': (html) => `${html}<script>go()</script>` })
  const { exit, json } = await cliux(['plugins', 'check', folder, '--json'])
  assert.equal(exit, 1)
  assert.equal(json.reason, 'check_failed')
  assert.deepEqual(json.data.errors.map((one: { code: string }) => one.code), ['inline-script'])
  const said = await cliux(['plugins', 'check', folder, '--lang', 'tr'])
  assert.match(said.out, /widget\.html: <script> etiketleri arasında kod var/)
  assert.match(said.err, /Düzeltilecek 1 şey var/)
})

test('the last version and the id on Cliux are compared', async () => {
  const folder = starter('widget')
  const { json } = await cliux(['plugins', 'check', folder, '--after', '1.0.0', '--slug', 'other-one', '--json'])
  assert.deepEqual(json.data.errors.map((one: { code: string }) => one.code).sort(), ['slug-mismatch', 'version-exists'])
})

test('a link in the folder is not followed', async () => {
  const folder = starter('widget')
  symlinkSync('/etc/hosts', join(folder, 'hosts.txt'))
  const { exit, json } = await cliux(['plugins', 'pack', folder, '--json'])
  assert.equal(exit, 1)
  assert.equal(json.reason, 'check_unavailable')
  assert.equal(existsSync(join(dirname(folder), 'announcement-1.0.0.zip')), false)
})

test('the zip holds the files and nothing private, and is the same each time', async () => {
  const folder = starter('both')
  mkdirSync(join(folder, '.cliux'))
  writeFileSync(join(folder, '.cliux/dev.json'), '{}')
  writeFileSync(join(folder, '.env'), 'KEY=1')
  writeFileSync(join(folder, 'cliux.json'), '{"version":1,"site":"s1","website":"w1"}')
  const first = await cliux(['plugins', 'pack', '--json'], { cwd: folder })
  assert.equal(first.exit, 0, first.out)
  const { zip } = first.json.data
  assert.equal(dirname(zip), dirname(folder), 'beside the folder, not in it')
  const files = unzipped(readFileSync(zip))
  assert.deepEqual([...files.keys()].sort(), readdirSync(folder).filter((name) => !name.startsWith('.') && name !== 'cliux.json').sort())
  assert.equal(files.get('widget.js'), readFileSync(join(folder, 'widget.js'), 'utf8'))
  const digest = () => createHash('sha256').update(readFileSync(zip)).digest('hex')
  const before = digest()
  await cliux(['plugins', 'pack'], { cwd: folder })
  assert.equal(digest(), before)
})

test('the zip goes over no other file and not into the plugin', async () => {
  const folder = starter('widget')
  writeFileSync(join(dirname(folder), 'thesis.zip'), 'not a zip')
  const over = await cliux(['plugins', 'pack', folder, '--out', '../thesis.zip', '--json'], { cwd: folder })
  assert.equal(over.json.reason, 'cannot_write')
  assert.equal(readFileSync(join(dirname(folder), 'thesis.zip'), 'utf8'), 'not a zip')
  assert.equal((await cliux(['plugins', 'pack', '--out', 'in.zip', '--json'], { cwd: folder })).json.reason, 'usage')
  assert.equal((await cliux(['plugins', 'pack', '--out', '../a.txt', '--json'], { cwd: folder })).json.reason, 'usage')
})

test('the checker is the one of the Cliux skills, to the byte', () => {
  const at = (name: string) => new URL(`../assets/check-plugin/${name}`, import.meta.url)
  const said = JSON.parse(readFileSync(at('source.json'), 'utf8')) as { files: Record<string, string> }
  for (const [name, digest] of Object.entries(said.files)) assert.equal(createHash('sha256').update(readFileSync(at(name))).digest('hex'), digest, name)
})
