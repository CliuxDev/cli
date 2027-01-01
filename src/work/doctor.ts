// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import { accessSync, constants, existsSync, mkdirSync, readFileSync } from 'node:fs'
import type * as z from 'zod'
import { assetUrl } from '../assets.ts'
import { rows, type Said } from '../cli/blocks.ts'
import { configFolder } from '../cli/places.ts'
import { Refusal } from '../cli/refusal.ts'
import type { output as Output } from '../commands/doctor.ts'
import type { Context } from '../registry.ts'
import { VERSION } from '../version.ts'

type Examined = z.infer<typeof Output>
type Check = Examined['checks'][number]

const OLDEST_NODE = [22, 12]

export async function run(_input: object, { terminal, language }: Context): Promise<Examined> {
  const { env } = terminal
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)
  const folder = configFolder(env)
  const proxy = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'].find((name) => env[name])
  const checks: Check[] = [
    { name: 'cliux', ok: true, found: VERSION },
    { name: 'node', ok: major > OLDEST_NODE[0]! || (major === OLDEST_NODE[0] && minor >= OLDEST_NODE[1]!), found: process.versions.node },
    { name: 'system', ok: true, found: `${process.platform} ${process.arch}` },
    { name: 'files', ...wholeFiles() },
    { name: 'settings', ok: canWrite(folder), found: folder },
    { name: 'language', ok: true, found: language },
    { name: 'terminal', ok: true, found: [terminal.asks ? 'interactive' : 'not interactive', env.CI ? 'CI' : '', env.NO_COLOR ? 'NO_COLOR' : ''].filter(Boolean).join(', ') },
    // The address may hold a name and a password, so it is not repeated.
    { name: 'proxy', ok: true, found: proxy ?? 'none' },
    { name: 'certificates', ok: !env.NODE_EXTRA_CA_CERTS || existsSync(env.NODE_EXTRA_CA_CERTS), found: env.NODE_EXTRA_CA_CERTS ?? 'none' },
  ]
  const examined = { healthy: checks.every((one) => one.ok), checks }
  if (!examined.healthy) throw new Refusal('not_healthy', { names: checks.filter((one) => !one.ok).map((one) => one.name).join(', ') }, { data: examined })
  return examined
}

/** The files the program was packed with, against the digests it was packed with. */
function wholeFiles(): Pick<Check, 'ok' | 'found'> {
  try {
    const digests = JSON.parse(readFileSync(assetUrl('digests.json'), 'utf8')) as Record<string, string>
    const changed = Object.entries(digests).filter(([path, digest]) => createHash('sha256').update(readFileSync(assetUrl(path))).digest('hex') !== digest)
    return { ok: !changed.length, found: changed.length ? changed.map(([path]) => path).join(', ') : `${Object.keys(digests).length}` }
  } catch (error) {
    return { ok: false, found: (error as Error).message }
  }
}

function canWrite(folder: string): boolean {
  try {
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    accessSync(folder, constants.W_OK)
    return true
  } catch {
    return false
  }
}

export function show({ checks }: Examined, { words: { doctor: say } }: Context): Said {
  const said = ({ name, ok, found }: Check) => (!ok ? [found, say.mend[name]].join('. ') : name === 'files' ? say.whole(found) : found.split(', ').map((one) => say.found[one] ?? one).join(', '))
  return [rows(checks.map((one) => [say.checks[one.name]!, said(one), one.ok ? 'good' : 'bad'] as const), { signs: 'always' })]
}
