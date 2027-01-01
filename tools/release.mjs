// SPDX-License-Identifier: Apache-2.0
//
// Packs both packages for a tag, and writes the formula of Homebrew, into release/:  GITHUB_REF_NAME=v1.0.0 node tools/release.mjs
//
// `npm run check` has to have run: it builds what is packed here. The same
// commit gives the same bytes, so anybody can compare what is on npm.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { formula } from './formula.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const OUT = join(ROOT, 'release')
const PACKAGES = ['cli', 'create-plugin']
const stop = (why) => {
  console.error(why)
  process.exit(1)
}

const tag = process.env.GITHUB_REF_NAME
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) stop(`A version is a tag like v1.2.3, and this is ${tag ?? 'none'}.`)
for (const name of PACKAGES) {
  const { version } = JSON.parse(readFileSync(join(ROOT, 'packages', name, 'package.json'), 'utf8'))
  if (`v${version}` !== tag) stop(`The tag is ${tag} and packages/${name} is ${version}.`)
}
if (!readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').includes(`\n## ${tag.slice(1)}\n`)) stop(`CHANGELOG.md does not say what ${tag.slice(1)} changed.`)
// A trial of the formula packs a commit before there is a version, and may find it there.
if (process.env.GITHUB_REF_TYPE === 'tag' && /is on its way/.test(readFileSync(join(ROOT, 'README.md'), 'utf8'))) stop('README.md still says that the version is on its way. Take the note and the line about the source out.')
if (spawnSync('git', ['merge-base', '--is-ancestor', 'HEAD', 'origin/main'], { cwd: ROOT }).status !== 0) stop('This commit is not on main.')

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT)
const sums = []
let told = ''
for (const name of PACKAGES) {
  const [packed] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', OUT], { cwd: join(ROOT, 'packages', name), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' }))
  const file = `${name}.tgz`
  renameSync(join(OUT, packed.filename), join(OUT, file))
  sums.push(`${createHash('sha256').update(readFileSync(join(OUT, file))).digest('hex')}  ${file}`)
  told += `### ${packed.id}\n\n${packed.files.length} files, ${packed.unpackedSize} bytes, ${packed.integrity}\n\n\`\`\`\n${packed.files.map(({ path }) => path).join('\n')}\n\`\`\`\n\n`
}
writeFileSync(join(OUT, 'cliux.rb'), formula({ version: tag.slice(1), sha256: sums[0].split(' ')[0] }))
writeFileSync(join(OUT, 'SHA256SUMS'), `${sums.join('\n')}\n`)
console.log(told)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, told)
