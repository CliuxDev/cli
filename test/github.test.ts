// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { fakeCliux } from './fake-cliux.ts'
import { emptyFolder } from './helper.ts'

/*
  The step of action.yml, run as GitHub runs it, with a registry on this
  computer that holds the package as it was built; and what the workflows of
  this repository, and those we hand out, promise.
*/
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const KEY = 'made-up-key-of-the-tests-1234567890'
const { version } = JSON.parse(read('packages/cli/package.json'))
const closing: Array<() => unknown> = []
after(async () => {
  for (const close of closing) await close()
})

let registry = ''
const fetched: string[] = []
before(async () => {
  const to = emptyFolder()
  const [{ filename, integrity }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', to], { cwd: join(ROOT, 'packages/cli'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: process.platform === 'win32' }))
  const server = createServer((request, response) => {
    fetched.push(request.url!)
    if (request.url!.endsWith('.tgz')) return void response.end(readFileSync(join(to, filename)))
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({ name: '@cliux/cli', 'dist-tags': { latest: version }, versions: { [version]: { ...JSON.parse(read('packages/cli/package.json')), dist: { integrity, tarball: `${registry}/cli.tgz` } } } }))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  registry = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  closing.push(() => (server.closeAllConnections(), server.close()))
})

const ME = { email: 'ada@example.com', signedInWith: 'key', name: 'Bakery repository', canWrite: true, mayPublish: false, endsAt: '2027-12-31T00:00:00.000Z', sites: [{ id: 's1', name: 'Bakery' }], agencies: [] }
async function step(given: Record<string, string>, me: object = ME, files: Record<string, string> = {}) {
  const cliux = await fakeCliux({ 'GET /me': ({ headers }) => (headers.authorization === `Cliux ${KEY}` ? { data: me } : { status: 401, error: { code: 'not_signed_in' } }) })
  closing.push(cliux.close)
  const [workspace, temp] = [emptyFolder(), emptyFolder()]
  for (const [path, text] of Object.entries(files)) (mkdirSync(join(workspace, path, '..'), { recursive: true }), writeFileSync(join(workspace, path), text))
  const summary = join(temp, 'summary.md')
  writeFileSync(summary, '')
  // Where npm goes is said by the build server's own settings, which a file of the project would come before.
  writeFileSync(join(temp, 'npmrc'), `registry=${registry}\n`)
  const env = { ...process.env, npm_config_userconfig: join(temp, 'npmrc'), npm_config_cache: join(temp, 'cache'), GITHUB_WORKSPACE: workspace, RUNNER_TEMP: temp, GITHUB_STEP_SUMMARY: summary, CLIUX_SERVER: cliux.url, CLIUX_SERVER_TOKEN: KEY, CLIUX_CONFIG_DIR: join(temp, 'none'), LANG: 'en_US.UTF-8', ...Object.fromEntries(Object.entries(given).map(([name, value]) => [`INPUT_${name.toUpperCase()}`, value])) }
  const child = spawn(process.execPath, [join(ROOT, 'action/main.mjs')], { env, cwd: workspace })
  let said = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => (said += part))
  const exit = await new Promise((done) => child.on('close', done))
  return { exit, said, summary: readFileSync(summary, 'utf8'), heard: cliux.heard }
}

test('the step installs its own version and runs the commands in their order', async () => {
  const ran = await step({ token: KEY, run: '\n# who is it\nwhoami\ncliux code check "my code"\n', folder: 'web site' }, ME, { 'web site/my code/pages/Home.js': "$page.onReady(() => {})\n", 'web site/.npmrc': 'registry=http://127.0.0.1:1\n', '.npmrc': 'registry=http://127.0.0.1:1\n' })
  assert.equal(ran.exit, 0, ran.said)
  assert.ok(fetched.some((path) => path.endsWith('.tgz')))
  assert.ok(ran.said.indexOf('$ cliux whoami') < ran.said.indexOf('$ cliux code check "my code"'))
  assert.match(ran.said, /Bakery repository/)
  assert.match(ran.summary, /<code>cliux whoami<\/code>: done/)
  assert.match(ran.summary, /<code>cliux code check "my code"<\/code>: done/)
  assert.equal(`${ran.said}${ran.summary}`.includes(KEY), false)
})

test('the first command that fails ends it', async () => {
  const ran = await step({ token: KEY, run: 'code push --yes\nwhoami' })
  assert.equal(ran.exit, 1)
  assert.match(ran.said, /::error title=Cliux::cliux code push ended with 1\./)
  assert.match(ran.summary, /<code>cliux code push --yes<\/code>: <strong>failed<\/strong>/)
  assert.equal(ran.heard.some(({ line }) => line === 'GET /me'), false)
})

test('what a site is called gives GitHub no order and is no part of the page', async () => {
  const ran = await step({ token: KEY, run: 'whoami' }, { ...ME, name: '<img src=x>', sites: [{ id: 's1', name: '\n::error::owned' }] })
  assert.equal(ran.exit, 0, ran.said)
  const [, quiet] = /^::stop-commands::([\w-]{36})$/m.exec(ran.said)!
  const orders = ran.said.replace(ran.said.slice(ran.said.indexOf(`::stop-commands::${quiet}`), ran.said.indexOf(`\n::${quiet}::`)), '')
  assert.equal(/^::(?!stop-commands|[\w-]{36}::)/m.test(orders), false)
  assert.equal(ran.summary.includes('<img'), false)
})

test('it says what is missing before it installs anything', async () => {
  const before = fetched.length
  for (const [given, said] of [
    [{ run: 'whoami' }, /There is no key/],
    [{ token: KEY, run: ' \n# nothing' }, /has no command/],
    [{ token: KEY, run: 'code check "my code' }, /A quote is not closed/],
    [{ token: KEY, run: 'whoami', folder: 'elsewhere' }, /There is no folder elsewhere/],
  ] as const) {
    const ran = await step(given)
    assert.deepEqual([ran.exit, said.test(ran.said)], [1, true], ran.said)
  }
  assert.equal(fetched.length, before)
})

test('every step of others is named by its commit, here and in what we hand out', () => {
  const own = readdirSync(join(ROOT, '.github/workflows')).map((file) => `.github/workflows/${file}`)
  for (const file of [...own, 'docs/github.md']) {
    const steps = [...read(file).matchAll(/uses: (\S+)(.*)/g)].filter(([, step]) => !step!.startsWith('CliuxDev/cli@'))
    assert.ok(steps.length, file)
    for (const [, step, note] of steps) assert.match(`${step}${note}`, /^[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, `${file}: ${step}`)
  }
  assert.deepEqual([...new Set([...read('docs/github.md').matchAll(/CliuxDev\/cli@(v[\d.]+)|@cliux\/cli@([\d.]+)/g)].map(([, tag, exact]) => tag?.slice(1) ?? exact))], [version])
})

test('nothing but the last step of a version can reach npm, and it holds no secret', () => {
  const release = read('.github/workflows/release.yml')
  const [pack, stage] = release.split(/^  stage:\n/m) as [string, string]
  for (const text of [release, read('.github/workflows/check.yml'), read('.github/workflows/formula.yml')]) assert.doesNotMatch(text, /pull_request_target|secrets\.|NODE_AUTH_TOKEN|^\s+cache:/m)
  assert.match(pack, /^permissions: \{\}$/m)
  for (const text of [pack, read('.github/workflows/check.yml'), read('.github/workflows/formula.yml')]) assert.doesNotMatch(text, /id-token|contents: write|npm (?:stage )?publish/)
  assert.match(stage, /environment: npm\n\s+permissions:\n\s+id-token: write\n\s+steps:/)
  assert.match(stage, /npm stage publish/)
  assert.doesNotMatch(stage, /npm publish|checkout@|npm ci/)
  assert.equal(release.match(/package-manager-cache: false/g)!.length, release.match(/setup-node@/g)!.length)
})
