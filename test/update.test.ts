// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { drawnOn } from '../src/cli/draw.ts'
import type { Terminal } from '../src/cli/terminal.ts'
import { isNewer, toldToday, updateOf } from '../src/cli/update.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { run } from '../src/run.ts'
import { computer, yes } from './computer.ts'
import { emptyFolder } from './helper.ts'
import { screen } from './screen.ts'

test('what gets the newest version is said by the way this one was installed', () => {
  for (const [path, typed] of [
    ['/opt/homebrew/Cellar/cliux/1.0.0/libexec/lib/node_modules/@cliux/cli/dist/cliux.js', 'brew upgrade cliuxcom/tap/cliux'],
    ['/home/linuxbrew/.linuxbrew/Cellar/cliux/1.0.0/libexec/lib/node_modules/@cliux/cli/dist/cliux.js', 'brew upgrade cliuxcom/tap/cliux'],
    ['/Users/a/.npm/_npx/0123/node_modules/@cliux/cli/dist/cliux.js', 'npx @cliux/cli@latest'],
    ['/Users/a/Library/pnpm/global/5/node_modules/@cliux/cli/dist/cliux.js', 'pnpm add --global @cliux/cli@latest'],
    ['/Users/a/.bun/install/global/node_modules/@cliux/cli/dist/cliux.js', 'bun add --global @cliux/cli@latest'],
    ['/usr/local/lib/node_modules/@cliux/cli/dist/cliux.js', 'npm install --global @cliux/cli@latest'],
    ['C:\\Users\\a\\AppData\\Roaming\\npm\\node_modules\\@cliux\\cli\\dist\\cliux.js', 'npm install --global @cliux/cli@latest'],
    ['', 'npm install --global @cliux/cli@latest'],
  ] as const) assert.equal(updateOf(path), typed, path)
  // In a project it is one of its packages, however it is reached.
  const project = emptyFolder()
  mkdirSync(join(project, 'node_modules/@cliux/cli/dist'), { recursive: true })
  mkdirSync(join(project, 'node_modules/.bin'))
  writeFileSync(join(project, 'package.json'), '{}')
  writeFileSync(join(project, 'node_modules/@cliux/cli/dist/cliux.js'), '')
  symlinkSync('../@cliux/cli/dist/cliux.js', join(project, 'node_modules/.bin/cliux'))
  assert.equal(updateOf(join(project, 'node_modules/.bin/cliux')), 'npm install @cliux/cli@latest')
})

test('only a version that is newer counts, whatever was sent', () => {
  for (const said of ['1.0.1', '1.1.0', '2.0.0', '1.0.10']) assert.equal(isNewer(said, '1.0.0'), true, said)
  for (const said of ['1.0.0', '0.9.9', '', 'latest', '1.0', '1.0.1-rc.1', '1.0.1\n', '\u001b[2J1.0.1', '1.0.1 rm -rf', '9'.repeat(400)]) assert.equal(isNewer(said, '1.0.0'), false, said)
  assert.equal(isNewer('1.9.0', '1.10.0'), false)
})

test('it is said once a day, and not at all where that cannot be remembered', () => {
  const env = { CLIUX_CONFIG_DIR: emptyFolder() }
  const day = 24 * 60 * 60 * 1000
  const now = Date.now()
  assert.deepEqual([0, 1, day - 1, day, day + 1].map((later) => toldToday(env, now + later)), [false, true, true, false, true])
  // A clock that was wrong does not keep it quiet for years.
  assert.equal(toldToday(env, now - 400 * day), false)
  writeFileSync(join(env.CLIUX_CONFIG_DIR, 'state/update.json'), 'broken')
  assert.equal(toldToday(env, now), false)
  const shut = emptyFolder()
  writeFileSync(join(shut, 'state'), 'a file where the folder should be')
  assert.equal(toldToday({ CLIUX_CONFIG_DIR: shut }, now), true)
})

test('a person at a window hears of a newer version after everything else, and a program never', async () => {
  const it = await computer()
  await it.signIn(yes)
  it.server.always['Cliux-Cli-Latest'] = '9.1.0'
  const { CI: _, ...env } = it.env as Record<string, string>
  const typed = async (...words: string[]) => {
    const on = screen({ columns: 80, rows: 24 })
    let out = ''
    const terminal: Terminal = { result: (text) => void (out += text), say: () => {}, piped: async () => null, asks: false, env, cwd: it.home, window: on.window, paper: (said) => drawnOn(on.window, said) }
    await run(words, terminal, { commands: COMMANDS, typedAs: 'cliux', path: '/opt/homebrew/Cellar/cliux/1.0.0/libexec/lib/node_modules/@cliux/cli/dist/cliux.js' })
    return { seen: (await on.lines()).map(({ text }) => text).join('\n'), out }
  }
  // A program first: it hears nothing, and uses up nobody's turn.
  const program = await typed('whoami', '--json')
  assert.doesNotMatch(program.seen + program.out, /9\.1\.0/)
  assert.doesNotMatch((await it.run('whoami')).err, /9\.1\.0/)
  assert.match((await typed('whoami')).seen, /\n\nCliux 9\.1\.0 is out\. To get it: brew upgrade cliuxcom\/tap\/cliux$/)
  assert.doesNotMatch((await typed('whoami')).seen, /9\.1\.0/)
  assert.ok(JSON.parse(readFileSync(join(it.home, 'state/update.json'), 'utf8')).at > 0)
  // Too old to go on: then it is what to do next.
  it.server.answers['GET /me'] = () => ({ status: 426, error: { code: 'upgrade_required', facts: { minimum: '2.0.0' } } })
  const old = await typed('whoami')
  assert.match(old.seen, /too old for Cliux now[^]*Next: brew upgrade cliuxcom\/tap\/cliux/)
})
