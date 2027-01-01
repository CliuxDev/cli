// SPDX-License-Identifier: Apache-2.0
//
// Everything this repository promises about itself, in one command:
//
//   npm run check
//
// It opens no connection. What it finds wrong is named by file and rule.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const wrong = []
const say = (file, what) => wrong.push(`${file}: ${what}`)

// The files
const LEFT_OUT = /^(?:\.git|node_modules|packages\/[^/]+\/(?:dist|LICENSE|NOTICE|THIRD-PARTY\.md)|package-lock\.json|assets\/dev\/page\.js|.*\.DS_Store)(?:\/|$)/
const SECRET = /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\bnpm_[A-Za-z0-9]{30,}|\beyJ[\w-]{20,}\.[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----\n/
const PICTURE = /\.png$/
const files = []
const walk = (folder) => {
  for (const entry of readdirSync(join(ROOT, folder), { withFileTypes: true })) {
    const path = join(folder, entry.name).replaceAll('\\', '/')
    if (LEFT_OUT.test(path)) continue
    if (lstatSync(join(ROOT, path)).isSymbolicLink()) say(path, 'is a symbolic link. Put the file itself there')
    else if (entry.isDirectory()) walk(path)
    else files.push(path)
  }
}
walk('.')
for (const file of files) {
  if (PICTURE.test(file)) {
    if (statSync(join(ROOT, file)).size > 200_000) say(file, 'is over 200 KB. Make the picture smaller')
    continue
  }
  const text = readFileSync(join(ROOT, file), 'utf8')
  if (text.includes('\u2014')) say(file, 'has a long dash (U+2014). Write it another way')
  if (text.includes('\r')) say(file, 'has Windows line ends')
  if (/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/.test(text)) say(file, 'has a letter nobody can see')
  if (SECRET.test(text)) say(file, 'holds what looks like a key')
  // A starter, and what `code pull` puts beside the code, is the developer's own from the first minute and carries no notice of ours.
  if (/\.(?:ts|mjs)$/.test(file) && !/^assets\/(?:starters|code)\//.test(file) && !/^contract\//.test(file) && !text.slice(0, 200).includes('SPDX-License-Identifier: Apache-2.0')) say(file, 'does not name its licence in the first line')
  for (const [, target] of file.endsWith('.md') ? text.replace(/```[\s\S]*?```/g, '').matchAll(/(?:\]\(|\bsrc(?:set)?=")(?!https:|mailto:|#)([^)#\s"]+)/g) : []) if (!existsSync(join(ROOT, file, '..', target))) say(file, `links to ${target}, which is not there`)
}

// What comes from somewhere else, and is never changed here
const digest = (path) => createHash('sha256').update(readFileSync(join(ROOT, path))).digest('hex')
for (const [path, sum] of Object.entries(JSON.parse(readFileSync(join(ROOT, 'contract/written.json'), 'utf8')))) if (!existsSync(join(ROOT, path)) || digest(path) !== sum) say(path, 'was changed by hand. It is written from the product')

// The programs that check
const run = (name, ...given) =>
  new Promise((done) => {
    const from = Date.now()
    const child = spawn(process.execPath, given, { cwd: ROOT })
    let said = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => (said += part))
    child.on('close', (code) => {
      console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)`)
      if (code !== 0) wrong.push(`${name}:\n${said.trim()}`)
      done()
    })
  })
const tsc = join(ROOT, 'node_modules', JSON.parse(readFileSync(join(ROOT, 'node_modules/typescript/package.json'), 'utf8')).name, 'bin/tsc')
await Promise.all([run('build', 'tools/build.mjs'), run('types', tsc, '-p', 'tsconfig.json'), run('types of the page', tsc, '-p', 'tsconfig.page.json')])
await run('docs', '--input-type=module', '-e', `import { commandsPage, DOCS } from './tools/docs.ts'; import { readFileSync } from 'node:fs'; if (readFileSync(DOCS, 'utf8') !== commandsPage()) { console.error('docs/commands.md is not what the commands say. Run node tools/docs.ts'); process.exit(1) }`)
// node's own runner finds the files, so nothing here depends on a shell.
await run('tests', '--test', '--test-timeout=120000', ...(process.env.CI ? [] : ['--test-reporter=dot']), 'test/*.test.ts')

for (const one of wrong) console.error(one)
console.log(wrong.length ? `${wrong.length} to put right.` : `${files.length} files, nothing to put right.`)
process.exitCode = wrong.length ? 1 : 0
