// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import type { OnlineFile, WebsiteCode } from '../api/types.ts'
import { FROM_LENGTH, mapOf, pathsOf, plain, revOf, type Mapped, type Seen } from './copy.ts'
import type { CodeKind, CodeText } from './files.ts'
import type { Git } from './git.ts'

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
/** Why it is not certain that what is here holds what is on Cliux. */
export type Why = 'changed' | 'older' | 'no_history' | 'gone' | 'no_page'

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

/**
 * Every file of the website and of the folder, one against the other.
 *
 * To send a file over what is on Cliux, it has to be certain that whoever wrote
 * it had that before them. Any of three things proves it:
 *   1. this computer saw it, and what is checked out is no older than that day;
 *   2. it was sent from a commit, and that commit is part of what is checked out;
 *      or it was sent before it was in one, and was committed after that;
 *   3. it was written in the panel, and `cliux.json` says the file was made from
 *      it, in a commit that came after the last one that was sent.
 */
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
    const why = await groundOf(online, lies, from)
    if (text === null) return as('only_online', why)
    if (!why) return as('here')
    const made = [seen?.[online.id]?.rev, online.sent?.rev]
    return made.includes(rev!) || from === rev!.slice(0, FROM_LENGTH) ? as('online') : as('both', why)
  }

  async function groundOf(online: OnlineFile, lies: string, from: string | null): Promise<Why | null> {
    const { rev, sent } = online
    if (rev === null || (!online.code && !sent)) return null
    const last = seen?.[online.id]
    if (last && last.rev === rev) return last.commit && (await git?.isBefore(last.commit)) ? 'older' : null
    if (sent?.rev === rev) {
      if (!sent.commit) return (await git?.heldSince(sent.at, lies, rev)) ? null : 'no_history'
      const holds = git ? await git.holds(sent.commit) : 'unknown'
      return holds === 'yes' ? null : holds === 'no' ? 'older' : 'no_history'
    }
    return from === rev.slice(0, FROM_LENGTH) && (!sent || (await isNews(online.id, from, sent.commit))) ? null : 'changed'
  }

  /** Whether the file was made from this text after that commit, and not before it: a text can come back. */
  async function isNews(id: string, from: string, commit: string | null): Promise<boolean> {
    if (!commit || (await git?.holds(commit)) !== 'yes') return false
    const then = await mapAt(commit)
    return then !== null && then.get(id) !== from
  }
  async function mapAt(commit: string): Promise<Map<string, string | null> | null> {
    const [text] = await git!.texts(commit, ['cliux.json'])
    try {
      return new Map([...mapOf((JSON.parse(text!) as { code?: Record<string, unknown> }).code, 'cliux.json').values()].map((one) => [one.id, one.from]))
    } catch {
      return null
    }
  }
}

/** What stands in the way, in one word: whoever wants to write over it names what they saw. */
export const wordFor = (blocked: ReadonlyArray<{ website: string; one: One }>): string =>
  createHash('sha256')
    .update(JSON.stringify(blocked.map(({ website, one }) => [website, one.id ?? one.path, one.online?.stamp ?? null]).sort()))
    .digest('hex')
    .slice(0, 12)
/** A page that is not there cannot be written by sending its code. */
export const isReplaceable = ({ state, kind }: One): boolean => state !== 'no_page' && (state !== 'gone' || (kind !== 'page' && kind !== 'site'))
