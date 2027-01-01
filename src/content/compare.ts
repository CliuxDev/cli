// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Collection, ContentData, ContentEntry, ContentPage } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import type { Seen } from '../code/copy.ts'
import type { Git } from '../code/git.ts'
import { groundOf, type Unsure } from '../code/ground.ts'
import type { Context } from '../registry.ts'
import { FORMS, type Local } from './files.ts'
import { asked, type Kind } from './kinds.ts'
import { revOf, whole } from './shape.ts'
import { VERSIONS, versionsOf, type Versions } from './versions.ts'

export interface Online {
  site: ContentPage['site']
  website: ContentPage['website']
  entries: Map<Kind, ContentEntry[]>
  collections: Collection[]
  /** Kinds this website has none of, because its pages are made another way. */
  without: Kind[]
}

/** What is on Cliux of these kinds, every page of it. One that was named has to be there; of all of them, one may be missing. */
export async function onlineContent(context: Context, session: Session, params: { siteId: string; websiteId: string }, kinds: readonly Kind[], { command, named }: { command: string; named: boolean }): Promise<Online> {
  const online: Online = { site: { id: '', name: '' }, website: { id: '', name: '', published: false }, entries: new Map(), collections: [], without: [] }
  for (const kind of kinds) {
    const entries: ContentEntry[] = []
    let after: string | undefined
    try {
      do {
        const page: ContentPage = await ask<ContentPage>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/content', { command, doing: context.words.doing.reading, params: { ...params }, query: { kind: asked(kind), after } })
        Object.assign(online, { site: page.site, website: page.website })
        if (page.collections) online.collections = page.collections
        entries.push(...page.entries)
        after = page.next ?? undefined
      } while (after)
      online.entries.set(kind, entries)
    } catch (error) {
      if (named || !(error instanceof Refusal) || error.reason !== 'unsupported_page') throw error
      online.without.push(kind)
    }
  }
  return online
}

/**
 * Where one entry stands, between this folder and Cliux:
 *   same         both say the same
 *   here         changed here, from what is on Cliux now
 *   new          only here
 *   online       changed on Cliux, from what is here
 *   only_online  only on Cliux
 *   both         changed here, and not from what is on Cliux now
 *   gone         was on Cliux and is there no more
 */
export type State = 'same' | 'here' | 'new' | 'online' | 'only_online' | 'both' | 'gone'
export type Why = Unsure | 'gone'

export interface One {
  kind: Kind
  id: string | null
  local: Local | null
  online: ContentEntry | null
  /** Each with nothing left unsaid. */
  here: ContentData | null
  there: ContentData | null
  rev: string | null
  onlineRev: string | null
  state: State
  why: Why | null
}

export interface Known {
  versions: Versions
  /** What this computer saw last, or null for a build. */
  seen: Seen | null
  git: Git | null
}
/** The website has one of each, so a file that does not say whose it is means that one. */
const ONLY_ONE: ReadonlySet<Kind> = new Set<Kind>(['redirects', 'menu', 'theme'])
export const seenKey = ({ kind, id }: { kind: Kind; id: string }) => `${kind}:${id}`

export async function compare({ entries }: Pick<Online, 'entries'>, local: readonly Local[], { versions, seen, git }: Known): Promise<One[]> {
  const ones: One[] = []
  const before = new Map<string, Promise<Versions | null>>()
  const versionsAt = (commit: string) => {
    if (!before.has(commit)) before.set(commit, git!.texts(commit, [VERSIONS]).then(([text]) => orNull(() => versionsOf(text!))))
    return before.get(commit)!
  }
  for (const [kind, online] of entries) {
    const mine = local.filter((one) => one.kind === kind)
    const byId = new Map(mine.flatMap((one) => (one.id ? [[one.id, one] as const] : [])))
    const byKey = new Map(mine.flatMap((one) => (one.id ? [] : [[one.key, one] as const])))
    const taken = new Set<Local>()
    for (const entry of online) {
      // One that was made from a file whose id was never written down: the answer was lost on its way.
      const found = byId.get(entry.id) ?? byKey.get(entry.sent?.key ?? '') ?? (ONLY_ONE.has(kind) ? mine.find(({ id }) => !id) : null) ?? null
      if (found) taken.add(found)
      const there = whole(kind, entry.data, null)
      const here = found && whole(kind, found.data, there)
      const [rev, onlineRev] = [here && revOf(here), revOf(there)]
      const from = versions[kind]?.[entry.id] ?? null
      const saw = seen?.[seenKey({ kind, id: entry.id })]
      const last = saw?.asked === onlineRev ? { ...saw, rev: onlineRev } : saw
      const one = { kind, id: entry.id, local: found, online: entry, here, there, rev, onlineRev }
      if (rev === onlineRev) {
        ones.push({ ...one, state: 'same', why: null })
        continue
      }
      const why = await groundOf({
        rev: onlineRev,
        sent: entry.sent,
        last,
        from,
        git,
        // Sent before it was in a commit, and brought here since.
        heldSince: async () => from === onlineRev,
        fromAt: async (commit) => {
          const then = await versionsAt(commit)
          return then ? (then[kind]?.[entry.id] ?? null) : undefined
        },
        fromSince: async () => {
          const says = (text: string | null) => orNull(() => versionsOf(text!))?.[kind]?.[entry.id] === onlineRev
          return (await git?.changedSince(entry.sent!.at, VERSIONS, (now, before) => says(now) && !says(before))) ?? false
        },
      })
      if (!found) ones.push({ ...one, state: 'only_online', why })
      else if (!why) ones.push({ ...one, state: 'here', why })
      else if (rev === from || rev === last?.rev) ones.push({ ...one, state: 'online', why })
      else ones.push({ ...one, state: 'both', why })
    }
    for (const one of mine) {
      if (taken.has(one)) continue
      const here = whole(kind, one.data, null)
      ones.push({ kind, id: one.id, local: one, online: null, here, there: null, rev: revOf(here), onlineRev: null, state: one.id ? 'gone' : 'new', why: one.id ? 'gone' : null })
    }
  }
  return ones
}

function orNull<T>(read: () => T): T | null {
  try {
    return read()
  } catch {
    return null
  }
}

/** What an entry is called, to a person. */
export function titleOf({ kind, id, local, online, here, there }: Pick<One, 'kind' | 'id' | 'local' | 'online' | 'here' | 'there'>): string {
  const [data, about] = [(here ?? there) as Record<string, any>, online?.about]
  if (kind === 'posts') return data.title || data.address
  if (kind === 'products') return data.name
  if (kind === 'collections') return about?.title || local?.key.slice(local.key.indexOf('/') + 1) || id || ''
  if (kind === 'translations') return `${data.language}, ${about?.title ?? id}`
  if (kind === 'seo') return about?.page ?? id ?? ''
  return kind
}

/** Where an entry lies here, or would. */
export function placeOf(one: One, used: ReadonlySet<string>): string {
  if (one.local) return one.local.file
  const shown = { id: one.id, data: one.there!, about: one.online!.about }
  const path = FORMS[one.kind].path(shown, null)
  return FORMS[one.kind].many || !used.has(path.toLowerCase()) ? path : FORMS[one.kind].path(shown, one.id!.replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase())
}

/** A list with nothing in it is no file, until somebody writes one. */
export const isThere = ({ kind, local, there }: One): boolean => local !== null || (kind !== 'redirects' && kind !== 'menu') || (there!.rows as unknown[]).length > 0
