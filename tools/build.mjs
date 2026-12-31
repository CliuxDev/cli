// SPDX-License-Identifier: Apache-2.0
//
// Writes both packages from one source: packages/*/dist, with everything the
// programs read beside them. Nothing is fetched and nothing is minified, so
// what lies in a package can be read by whoever installs it.
import { createHash } from 'node:crypto'
import { chmodSync, cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const at = (...parts) => join(ROOT, ...parts)
const LICENCES = /^(?:licen[cs]e|copying|notice)(?:\.\w+)?$/i

/** The page of `plugins dev`, for a browser. It is kept beside the source too: the tests run from there. */
await build({ entryPoints: [at('src/page/main.ts')], outfile: at('assets/dev/page.js'), bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none', banner: { js: '// SPDX-License-Identifier: Apache-2.0' } })

await pack('packages/cli', { cliux: 'src/main.ts' }, ['check-plugin', 'code', 'dev', 'sdk', 'starters'])
await pack('packages/create-plugin', { create: 'src/create.ts' }, ['starters'])

async function pack(folder, entryPoints, assets) {
  const dist = at(folder, 'dist')
  rmSync(dist, { recursive: true, force: true })
  const { metafile } = await build({
    entryPoints: Object.fromEntries(Object.entries(entryPoints).map(([name, path]) => [name, at(path)])),
    outdir: dist,
    absWorkingDir: ROOT,
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'node',
    target: 'node22.12',
    charset: 'utf8',
    legalComments: 'none',
    metafile: true,
    define: { PACKED: 'true' },
    banner: { js: '// SPDX-License-Identifier: Apache-2.0' },
  })
  for (const name of Object.keys(entryPoints)) chmodSync(join(dist, `${name}.js`), 0o755)
  for (const name of assets) cpSync(at('assets', name), join(dist, 'assets', name), { recursive: true, filter: (path) => !path.endsWith('.DS_Store') })
  const digests = Object.fromEntries(filesOf(join(dist, 'assets')).map((path) => [path, createHash('sha256').update(readFileSync(join(dist, 'assets', path))).digest('hex')]))
  writeFileSync(join(dist, 'assets/digests.json'), `${JSON.stringify(digests, null, 2)}\n`)
  for (const name of ['LICENSE', 'NOTICE']) cpSync(at(name), at(folder, name))
  writeFileSync(at(folder, 'THIRD-PARTY.md'), thirdParty(Object.keys(metafile.inputs)))
}

function filesOf(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => relative(folder, join(one.parentPath, one.name)).replaceAll('\\', '/'))
    .sort()
}

/** Every package whose code is in the program, with its licence as it came. */
function thirdParty(inputs) {
  const names = [...new Set(inputs.flatMap((path) => /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1] ?? []))].sort()
  const parts = names.map((name) => {
    const folder = at('node_modules', name)
    const { version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
    const texts = readdirSync(folder).filter((file) => LICENCES.test(file)).map((file) => readFileSync(join(folder, file), 'utf8').trim())
    if (!texts.length) throw new Error(`${name} brings no licence text. Its text has to be added before it can be packed.`)
    return `## ${name} ${version} (${license})\n\n\`\`\`\n${texts.join('\n\n')}\n\`\`\`\n`
  })
  return `# Code of others in this package\n\n${parts.join('\n') || 'None.\n'}`
}
