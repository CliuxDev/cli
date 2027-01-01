// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Refusal } from '../cli/refusal.ts'
import { updateOf } from '../cli/update.ts'
import { writeInside } from '../project/inside.ts'
import { KINDS, type Kind } from './kinds.ts'

/**
 * What every entry was when it was brought here, or sent from here. It goes
 * into Git with the files: a build has nothing but the repository, and reads
 * from it whether what somebody changed on Cliux is in them. `format` is that
 * of all the files beside it.
 */
export const VERSIONS = 'content/versions.json'
const FORMAT = 1
export type Versions = Partial<Record<Kind, Record<string, string>>>

export function versionsOf(text: string): Versions {
  const read = JSON.parse(text) as { format?: unknown } & Versions
  if (typeof read.format !== 'number') throw new Error('format')
  if (read.format > FORMAT) throw new Refusal('project_invalid', { file: VERSIONS, why: `format ${read.format} > ${FORMAT}` }, { next: updateOf(process.argv[1] ?? '') })
  return Object.fromEntries(KINDS.map((kind) => [kind, Object.fromEntries(Object.entries(read[kind] ?? {}).filter(([, rev]) => typeof rev === 'string'))]))
}

export function versionsIn(folder: string): Versions {
  let text: string
  try {
    text = readFileSync(join(folder, VERSIONS), 'utf8')
  } catch {
    return {}
  }
  try {
    return versionsOf(text)
  } catch (error) {
    if (error instanceof Refusal) throw error
    throw new Refusal('project_invalid', { file: VERSIONS, why: (error as Error).message })
  }
}

export function keepVersions(folder: string, versions: Versions): void {
  const text = `${JSON.stringify({ format: FORMAT, ...Object.fromEntries(KINDS.flatMap((kind) => (Object.keys(versions[kind] ?? {}).length ? [[kind, Object.fromEntries(Object.entries(versions[kind]!).sort(([a], [b]) => (a < b ? -1 : 1)))]] : []))) }, null, 2)}\n`
  let now = ''
  try {
    now = readFileSync(join(folder, VERSIONS), 'utf8')
  } catch {
    // The first time.
  }
  if (now !== text) writeInside(folder, VERSIONS, text)
}
