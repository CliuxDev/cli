// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Collection, ContentData, ContentEntry } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { keepSeen, revOf, type Seen } from '../code/copy.ts'
import type { Git } from '../code/git.ts'
import { removeInside, writeInside } from '../project/inside.ts'
import { placeOf, seenKey, type One } from './compare.ts'
import { FORMS, fieldsText, type Shown } from './files.ts'
import type { Kind } from './kinds.ts'
import { keepVersions, type Versions } from './versions.ts'

/** What is to become of an entry in its file. `data` null takes it out; without `fresh` a file that holds only this one stays as somebody wrote it. */
export interface Put {
  one: One
  id: string | null
  data: ContentData | null
  about: ContentEntry['about'] | null
  fresh: boolean
}

/** Writes the files of these entries. All entries of a file of several have to be given, those that stay as they are among them. `read` says which text each file had, and learns the new one. */
export function putFiles(folder: string, puts: readonly Put[], read: Map<string, string>): Map<One, string> {
  const places = new Map<One, string>()
  const used = new Set(puts.flatMap(({ one }) => (one.local ? [one.local.file.toLowerCase()] : [])))
  const byFile = new Map<string, Put[]>()
  for (const put of puts) {
    const file = placeOf(put.one, used)
    used.add(file.toLowerCase())
    places.set(put.one, file)
    byFile.set(file, [...(byFile.get(file) ?? []), put])
  }
  for (const [file, entries] of byFile) {
    if (!entries.some(({ fresh }) => fresh)) continue
    // Somebody saved it since it was read, and their hands come first.
    if (read.has(file) && existsSync(join(folder, file)) && revOf(readFileSync(join(folder, file), 'utf8')) !== read.get(file)) throw new Refusal('cannot_write', { file, why: 'it was changed a moment ago' })
    const stay = entries.filter(({ data }) => data !== null)
    if (!stay.length) {
      removeInside(folder, file)
      continue
    }
    // In the order somebody gave them here, and behind them what is new from Cliux.
    stay.sort((a, b) => (a.one.local?.order ?? Infinity) - (b.one.local?.order ?? Infinity) || 0)
    const text = FORMS[entries[0]!.one.kind].write(stay.map(({ id, data, about }): Shown => ({ id, data: data!, about })))
    if (!existsSync(join(folder, file)) || readFileSync(join(folder, file), 'utf8') !== text) writeInside(folder, file, text)
    read.set(file, revOf(text))
  }
  return places
}

/** What an item of each collection can hold, beside its items. */
export function putFields(folder: string, collections: readonly Collection[], places: ReadonlyMap<One, string>): void {
  for (const [one, file] of places) {
    if (one.kind !== 'collections') continue
    const collection = collections.find(({ address }) => address === (one.here ?? one.there)!.collection)
    const path = file.replace(/items\.json$/, 'fields.json')
    if (!collection) continue
    const text = fieldsText(collection)
    if (!existsSync(join(folder, path)) || readFileSync(join(folder, path), 'utf8') !== text) writeInside(folder, path, text)
  }
}

/** Writes down what is known of each entry now: for everybody who has the folder, and for this computer. A build keeps nothing of its own. */
export function noteDown(folder: string, website: string, now: ReadonlyArray<{ kind: Kind; id: string; rev: string | null }>, { versions, seen, git }: { versions: Versions; seen: Seen | null; git: Git | null }): void {
  const next: Versions = structuredClone(versions)
  const saw: Seen = { ...seen }
  for (const { kind, id, rev } of now) {
    const own = (next[kind] ??= {})
    if (rev === null) {
      delete own[id]
      delete saw[seenKey({ kind, id })]
    } else {
      own[id] = rev
      const { asked, rev: before } = saw[seenKey({ kind, id })] ?? {}
      // Somebody may still say yes to what was asked for.
      saw[seenKey({ kind, id })] = { rev, commit: git?.head ?? null, ...(asked && before === rev ? { asked } : {}) }
    }
  }
  keepVersions(folder, next)
  if (seen) keepSeen(folder, website, saw, 'content.json')
}
