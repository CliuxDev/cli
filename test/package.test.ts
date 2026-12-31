// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { cliux, emptyFolder } from './helper.ts'

/*
  What is installed, and not the source: `node tools/build.mjs` has to have run,
  which `npm run check` does first.
*/
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PACKAGES = { cli: { program: 'dist/cliux.js', mostBytes: 5 * 1024 * 1024 }, 'create-plugin': { program: 'dist/create.js', mostBytes: 1024 * 1024 } }
/** What a package may hold. A new kind of file is a decision, and is made here. */
const HELD = /^(?:package\.json|README\.md|LICENSE|NOTICE|THIRD-PARTY\.md|dist\/[\w-]+\.js|dist\/assets\/[\w./-]+\.(?:mjs|js|json|css|html|md|svg)|dist\/assets\/code\/page\.d\.ts)$/

for (const [name, { program, mostBytes }] of Object.entries(PACKAGES)) {
  const folder = join(ROOT, 'packages', name)

  test(`${name}: brings nothing along and starts nothing when it is installed`, () => {
    const about = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
    for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies', 'scripts', 'bundledDependencies']) assert.equal(about[key], undefined, key)
    assert.equal(about.version, JSON.parse(readFileSync(join(ROOT, 'packages/cli/package.json'), 'utf8')).version)
    assert.equal(about.publishConfig.provenance, true)
  })

  test(`${name}: holds what it should and is small`, () => {
    const [packed] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json'], { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: process.platform === 'win32' }))
    const paths: string[] = packed.files.map((one: { path: string }) => one.path)
    assert.deepEqual(paths.filter((path) => !HELD.test(path)), [])
    for (const one of ['README.md', 'LICENSE', 'NOTICE', 'THIRD-PARTY.md', program]) assert.ok(paths.includes(one), one)
    assert.ok(packed.unpackedSize < mostBytes, `${packed.unpackedSize} bytes`)
  })

  test(`${name}: runs alone in an empty folder, with its files unchanged`, () => {
    const alone = join(emptyFolder(), 'package')
    cpSync(folder, alone, { recursive: true })
    const { status, stdout } = spawnSync(process.execPath, [join(alone, program), '--version'], { cwd: alone, encoding: 'utf8' })
    assert.deepEqual([status, stdout.trim()], [0, JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).version])
    const digests = JSON.parse(readFileSync(join(alone, 'dist/assets/digests.json'), 'utf8')) as Record<string, string>
    for (const [path, digest] of Object.entries(digests)) assert.equal(createHash('sha256').update(readFileSync(join(alone, 'dist/assets', path))).digest('hex'), digest, path)
  })
}

test('the installed program does the work of the source', () => {
  const program = join(ROOT, 'packages/cli/dist/cliux.js')
  const cwd = emptyFolder()
  const does = (...typed: string[]) => spawnSync(process.execPath, [program, ...typed], { cwd, encoding: 'utf8', env: { ...process.env, CLIUX_CONFIG_DIR: join(cwd, '.config'), LANG: 'en_US.UTF-8' } })
  assert.equal(does('plugins', 'init', '--name', 'Prices', '--kind', 'both').status, 0)
  assert.equal(does('plugins', 'pack', 'prices').status, 0)
  assert.ok(existsSync(join(cwd, 'prices-1.0.0.zip')))
  mkdirSync(join(cwd, 'pages'))
  writeFileSync(join(cwd, 'pages/Home.js'), 'const a = ;')
  const refused = does('code', 'check', '--json')
  assert.deepEqual([refused.status, JSON.parse(refused.stdout).reason], [1, 'check_failed'])
  assert.equal(does('nothing').status, 2)
})

test('it answers before a person notices', () => {
  const times = Array.from({ length: 9 }, () => {
    const from = performance.now()
    spawnSync(process.execPath, [join(ROOT, 'packages/cli/dist/cliux.js'), '--version'])
    return performance.now() - from
  }).sort((a, b) => a - b)
  // The start of Node itself is in it. Twice the 150 ms that is the goal, for a machine that is busy with something else.
  assert.ok(times[0]! < 300, `${Math.round(times[0]!)} ms`)
})

const there = (shell: string) => spawnSync(shell, ['-c', 'true']).status === 0
const script = async (shell: string) => (await cliux(['completion', shell])).out
/** What each shell offers after these words. */
const OFFERS: Record<string, (written: string, words: string[]) => string> = {
  bash: (written, words) => `${written}\nCOMP_WORDS=(${words.map((word) => `'${word}'`).join(' ')}); COMP_CWORD=${words.length - 1}; _cliux; printf '%s\\n' "\${COMPREPLY[@]}"`,
  zsh: (written, words) => `compdef() { :; }\n_files() { :; }\n_describe() { print -l -- "\${(@P)2%%:*}"; }\n${written}\nwords=(${words.map((word) => `'${word}'`).join(' ')}); CURRENT=${words.length}; _cliux`,
  fish: (written, words) => `${written}\ncomplete -C '${words.join(' ')}' | string split -f1 \\t`,
}
for (const [shell, ask] of Object.entries(OFFERS)) {
  test(`${shell} completes the commands and their flags`, { skip: !there(shell) && `${shell} is not on this computer` }, async () => {
    const written = await script(shell)
    const offered = (...words: string[]) => {
      const { stdout, stderr } = spawnSync(shell, ['-c', ask(written, words)], { encoding: 'utf8', cwd: emptyFolder() })
      assert.equal(stderr, '')
      return stdout.trim().split('\n')
    }
    assert.ok(offered('cliux', '').includes('plugins'))
    assert.deepEqual(offered('cliux', 'plugins', '').filter((one) => !one.startsWith('-')).sort(), ['check', 'create', 'dev', 'init', 'list', 'pack', 'publish', 'status', 'submit', 'test', 'upload', 'withdraw'])
    assert.ok(offered('cliux', 'plugins', 'dev', '--').some((one) => one.replace(/^--/, '') === 'port'))
    assert.ok(offered('cliux', 'completion', '').includes('zsh'))
  })
}
