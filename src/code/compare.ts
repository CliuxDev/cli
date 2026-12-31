// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import type { OnlineFile, WebsiteCode } from '../api/types.ts'
import { mapOf, pathsOf, plain, revOf, type Mapped, type Seen } from './copy.ts'
import type { CodeKind, CodeText } from './files.ts'
import { PROJECT_FILE } from '../project/file.ts'
import type { Git } from './git.ts'
import { FROM_LENGTH, groundOf, type Unsure } from './ground.ts'

/**
 * Where one file stands, between this folder and Cliux:
 *   same         both say the same
 *   here         changed here, from what is on Cliux now
 *   new          only here
 *   online       changed on Cliux, from what is here
 *   only_online  only on Cliux
 *   both         changed here, and not from what is on Cliux now
 *   gone         was on Cliux and is there no more
 *   no_page      a page's file, and no page is known by it
 */
export type State = 'same' | 'here' | 'new' | 'online' | 'only_online' | 'both' | 'gone' | 'no_page'
export type Why = Unsure | 'gone' | 'no_page'

export interface One {
  path: string
  /** The page or module, null for a module that is only here. */
  id: string | null
  kind: CodeKind
  /** As it is here, or null. */
  here: string | null
  rev: string | null
  online: OnlineFile | null
  state: State
  /** Null where it is certain, and where the two are the same. */
  why: Why | null
  /** Where its file still lies, when it is called something else on Cliux by now. */
  was: string | null
}

export type Local = Pick<CodeText, 'file' | 'kind' | 'code'> & {
  /** Where it lies from the folder, when that is not `file`. */
  from?: string
}

export interface Known {
  /** From `cliux.json`, when the folder is this website's. */
  map: ReadonlyMap<string, Mapped>
  /** What this computer saw last, or null for a build: it looks at the server's own record. */
  seen: Seen | null
  git: Git | null
}

/** Every file of the website and of the folder, one against the other (`groundOf` says when one may go over the other). */
export async function compare(code: WebsiteCode, local: readonly Local[], known: Known): Promise<One[]> {
  const { map, seen, git } = known
  const paths = pathsOf(code.files, map)
  const mapped = new Map([...map].map(([path, one]) => [one.id, { path, from: one.from }]))
  const here = new Map(local.map((one) => [one.file, one]))
  // One file on most computers, though it is spelt with other capitals.
  const spelt = new Map(local.map(({ file }) => [file.toLowerCase(), file]))
  const ones: One[] = []
  const taken = new Set<string>()

  for (const online of code.files) {
    const path = paths.get(online.id)!
    const before = mapped.get(online.id)?.path
    const lies = here.has(path) ? path : (spelt.get(path.toLowerCase()) ?? (before && here.has(before) ? before : path))
    const was = lies === path ? null : lies
    const found = here.get(lies)
    taken.add(lies)
    const text = found ? plain(found.code) : null
    const rev = text === null ? null : revOf(text)
    const { state, why } = await standOf(online, found?.from ?? lies, rev, text, mapped.get(online.id)?.from ?? null)
    ones.push({ path, id: online.id, kind: online.kind, here: text, rev, online, state: was && state === 'same' ? 'online' : state, why, was })
  }
  const live = new Set(code.files.map(({ id }) => id))
  for (const { file: path, kind, code: text } of local) {
    if (taken.has(path)) continue
    const id = map.get(path)?.id ?? null
    const gone = id !== null && !live.has(id)
    const page = kind === 'page' || kind === 'site'
    // The old file of a module that has a new one here as well is a file of its own.
    ones.push({ path, id: gone ? id : null, kind, here: plain(text), rev: revOf(text), online: null, state: gone ? 'gone' : page ? 'no_page' : 'new', why: gone ? 'gone' : page ? 'no_page' : null, was: null })
  }
  return ones.sort((a, b) => (a.path < b.path ? -1 : 1))

  async function standOf(online: OnlineFile, lies: string, rev: string | null, text: string | null, from: string | null): Promise<{ state: State; why: Why | null }> {
    const as = (state: State, why: Why | null = null) => ({ state, why })
    if (text === null && !online.code) return as('same')
    if (rev !== null && (rev === online.rev || (!text && !online.code))) return as('same')
    const why = await whyNot(online, lies, from)
    if (text === null) return as('only_online', why)
    if (!why) return as('here')
    const made = [seen?.[online.id]?.rev, online.sent?.rev]
    return made.includes(rev!) || from === rev!.slice(0, FROM_LENGTH) ? as('online') : as('both', why)
  }

  async function whyNot({ id, code: there, rev, sent }: OnlineFile, lies: string, from: string | null): Promise<Why | null> {
    if (rev === null || (!there && !sent)) return null
    return groundOf({
      rev,
      sent: sent && { commit: sent.commit, now: sent.rev === rev },
      last: seen?.[id],
      from,
      git,
      heldSince: async () => (await git?.changedSince(sent!.at, lies, (text) => revOf(text) === rev)) ?? false,
      fromAt: async (commit) => {
        const then = await mapAt(commit)
        return then ? (then.get(id) ?? null) : undefined
      },
      fromSince: async () => (await git?.changedSince(sent!.at, PROJECT_FILE, (now, before) => madeFrom(now)?.get(id) === from && madeFrom(before)?.get(id) !== from)) ?? false,
    })
  }

  async function mapAt(commit: string): Promise<Map<string, string | null> | null> {
    const [text] = await git!.texts(commit, [PROJECT_FILE])
    return madeFrom(text ?? null)
  }
}

/** What each file was made from, as a `cliux.json` says it; null for one that cannot be read. */
function madeFrom(project: string | null): Map<string, string | null> | null {
  try {
    return new Map([...mapOf((JSON.parse(project!) as { code?: Record<string, unknown> }).code, PROJECT_FILE).values()].map((one) => [one.id, one.from]))
  } catch {
    return null
  }
}

/** What stands in the way, in one word: whoever wants to write over it names what they saw. */
export const wordFor = (blocked: ReadonlyArray<{ website: string; one: { id: string | null; path: string; online: { stamp: string } | null } }>): string =>
  createHash('sha256')
    .update(JSON.stringify(blocked.map(({ website, one }) => [website, one.id ?? one.path, one.online?.stamp ?? null]).sort()))
    .digest('hex')
    .slice(0, 12)
/** A page that is not there cannot be written by sending its code. */
export const isReplaceable = ({ state, kind }: One): boolean => state !== 'no_page' && (state !== 'gone' || (kind !== 'page' && kind !== 'site'))
