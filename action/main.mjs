// SPDX-License-Identifier: Apache-2.0
//
// The step of ../action.yml. It installs the version of the command line this
// commit is for, and runs the commands it was given, one after the other. No
// shell reads them, and only they get to see the key.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const { version } = JSON.parse(readFileSync(new URL('../packages/cli/package.json', import.meta.url), 'utf8'))
/** GitHub shows a megabyte for a step. What a command said beyond this is in the log. */
const SHOWN = 60_000
const given = (name) => (process.env[`INPUT_${name}`] ?? '').trim()

class Wrong extends Error {}

/** The words of a line, as they would be typed: quotes keep a space, and nothing else means anything. */
function wordsOf(line) {
  const words = []
  let word = null
  let quote = null
  for (const letter of line) {
    if (quote) letter === quote ? (quote = null) : (word += letter)
    else if (letter === '"' || letter === "'") ((quote = letter), (word ??= ''))
    else if (/\s/.test(letter)) word !== null && (words.push(word), (word = null))
    else word = (word ?? '') + letter
  }
  if (quote) throw new Wrong(`A quote is not closed: ${line}`)
  if (word !== null) words.push(word)
  return words[0] === 'cliux' ? words.slice(1) : words
}

const linesOf = (text) => text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))

/** Git reads a repository of another user only when it is told to, and in a container that is what the checkout is. Said to these commands alone. */
function trusting(folder, env) {
  let top = folder
  while (!existsSync(join(top, '.git'))) {
    if (dirname(top) === top) return env
    top = dirname(top)
  }
  const count = Number(env.GIT_CONFIG_COUNT) || 0
  return { ...env, GIT_CONFIG_COUNT: String(count + 1), [`GIT_CONFIG_KEY_${count}`]: 'safe.directory', [`GIT_CONFIG_VALUE_${count}`]: top.replaceAll('\\', '/') }
}

function done(program, args, { heard = () => {}, ...how }) {
  return new Promise((end, fail) => {
    const child = spawn(program, args, { ...how, stdio: ['ignore', 'pipe', 'pipe'] })
    for (const [stream, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) stream.on('data', (part) => (to.write(part), heard(part)))
    child.on('error', fail)
    child.on('close', (code) => end(code ?? 1))
  })
}

async function installed(env) {
  // In a folder of its own, so that no file of the project says where it comes from.
  const cwd = mkdtempSync(join(env.RUNNER_TEMP || tmpdir(), 'cliux-'))
  const windows = process.platform === 'win32'
  const exit = await done(windows ? 'npm.cmd' : 'npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', '--loglevel=error', `@cliux/cli@${version}`], { cwd, env, shell: windows }).catch((error) => {
    throw error.code === 'ENOENT' ? new Wrong('There is no npm here. Put actions/setup-node before this step.') : error
  })
  if (exit !== 0) throw new Wrong(`@cliux/cli ${version} could not be installed.`)
  return join(cwd, 'node_modules/@cliux/cli/dist/cliux.js')
}

const escaped = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
/** On the page of the run: what was typed, how it ended and what it said, with the page to approve on as a link. */
function summary(line, exit, said) {
  const text = said.length > SHOWN ? `${said.slice(0, SHOWN)}\n…` : said
  const linked = escaped(text.trim()).replace(/https:\/\/cliux\.com\/[\w/?=&;.%-]+/g, (address) => `<a href="${address}">${address}</a>`)
  return `<p><code>cliux ${escaped(line)}</code>: ${exit === 0 ? 'done' : '<strong>failed</strong>'}</p>\n<pre>${linked.replaceAll('\n', '<br>')}</pre>\n\n`
}

async function main() {
  const key = given('TOKEN')
  if (!key) throw new Wrong('There is no key. Give this step `token: ${{ secrets.CLIUX_TOKEN }}`, and note that a pull request from a fork gets no secrets.')
  const commands = linesOf(given('RUN')).map((line) => ({ line, words: wordsOf(line) }))
  if (!commands.length) throw new Wrong('`run` has no command.')
  const folder = resolve(process.env.GITHUB_WORKSPACE ?? '.', given('FOLDER') || '.')
  if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new Wrong(`There is no folder ${given('FOLDER')}. Put actions/checkout before this step.`)

  const { INPUT_TOKEN: _, ...env } = process.env
  const program = await installed(env)
  const cwd = realpathSync(folder)
  for (const { line, words } of commands) {
    console.log(`\n$ cliux ${line.replace(/^cliux\s+/, '')}`)
    // A name on a site is somebody's own text, and GitHub takes orders from what a step prints.
    const quiet = randomUUID()
    console.log(`::stop-commands::${quiet}`)
    const said = []
    const exit = await done(process.execPath, [program, ...words], { cwd, env: { ...trusting(cwd, env), CLIUX_TOKEN: key }, heard: (part) => said.push(part) })
    console.log(`\n::${quiet}::`)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(line.replace(/^cliux\s+/, ''), exit, Buffer.concat(said).toString('utf8')))
    if (exit !== 0) throw new Wrong(`cliux ${words.slice(0, 2).join(' ')} ended with ${exit}.`)
  }
}

await main().catch((error) => {
  const text = error instanceof Wrong ? error.message : String(error?.stack ?? error)
  console.log(`::error title=Cliux::${text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`)
  process.exitCode = 1
})
