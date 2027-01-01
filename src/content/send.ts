// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { ContentSent, Started } from '../api/types.ts'
import { keepSeen, type Seen } from '../code/copy.ts'
import { isKnown } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { seenKey, type One } from './compare.ts'
import { APPROVED_AT_ONCE, asked, BYTES_AT_ONCE, mostOf, NOTED_AT_ONCE, type SentKind } from './kinds.ts'
import type { Look } from './look.ts'
import { putFiles, type Put } from './save.ts'
import { revOf, whole } from './shape.ts'

export type Result = ContentSent['results'][number]
export type Results = Map<One, Result>
export interface Sender {
  context: Context
  session: Session
  it: Look
  command: string
  /** The person said that what takes effect at once may be sent. Cliux refuses it otherwise, whatever was looked at before. */
  live: boolean
}
type Asked = NonNullable<Started['approval']>

/** A translation is held against the words it is of, so it goes before what may change those. */
const ORDER: readonly SentKind[] = ['translations', 'redirects', 'menu', 'seo', 'collections', 'products', 'posts']

/** As many as one request takes, by their number and by their size. */
function* partsOf(send: readonly One[]): Generator<{ kind: SentKind; ones: One[] }> {
  for (const kind of ORDER) {
    let [ones, bytes]: [One[], number] = [[], 0]
    for (const one of send) {
      if (one.kind !== kind) continue
      const size = Buffer.byteLength(JSON.stringify(one.here))
      if (ones.length && (ones.length === mostOf(kind) || bytes + size > BYTES_AT_ONCE)) {
        yield { kind, ones }
        ;[ones, bytes] = [[], 0]
      }
      ones.push(one)
      bytes += size
    }
    if (ones.length) yield { kind, ones }
  }
}

type How = { dry?: true; commit: string | null; noted?: Array<{ id: string; seen: string }> }
async function post({ context, session, it, command, live }: Sender, kind: SentKind, ones: readonly One[], { dry, commit, noted = [] }: How): Promise<Array<[One, Result]>> {
  const { results } = await ask<ContentSent>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/content', {
    command,
    doing: dry ? context.words.doing.rehearsing : context.words.doing.sendingContent,
    params: { ...it.params },
    body: { kind: asked(kind), entries: ones.map(({ online, local, here }) => ({ id: online?.id ?? null, ...(online ? {} : { key: local!.key }), seen: online?.stamp ?? null, data: here })), noted, dry: dry ?? false, live: live || dry === true, commit },
  })
  return results.map((result, at) => [ones[at]!, result])
}

/** What Cliux would do with each of these. It does nothing. */
export async function rehearse(sender: Sender, send: readonly One[]): Promise<Results> {
  const results: Results = new Map()
  for (const { kind, ones } of partsOf(send)) for (const [one, result] of await post(sender, kind, ones, { dry: true, commit: null })) results.set(one, result)
  return results
}

/** Of a commit is what is in it as it is here. A part that holds anything else is of none, and the next push writes the commit down for what was in it. */
async function commits({ it: { git, read } }: Sender): Promise<(ones: readonly One[]) => string | null> {
  const committed = (await git?.committed([...read].map(([path, rev]) => ({ path, rev })))) ?? new Set<string>()
  return (ones) => (ones.every(({ local }) => committed.has(local!.file)) ? git!.head : null)
}

/** Sends these, and tells `results` of each as it is done: whatever stops it, what went before is known. */
export async function sendAll(sender: Sender, send: readonly One[], same: readonly One[], results: Results): Promise<void> {
  const { it, session } = sender
  const commitOf = await commits(sender)
  // A build keeps nothing: the next one starts from the repository again.
  const keep = session.profile === null ? null : keeper(it)
  for (const one of same) keep?.know(one, one.id!, one.onlineRev!)
  for (const { kind, ones } of partsOf(send)) {
    for (const [one, result] of await post(sender, kind, ones, { commit: commitOf(ones) })) {
      results.set(one, result)
      if (result.outcome === 'waits') keep?.know(one, one.id!, one.onlineRev!, one.rev!)
      else if (result.id && result.now) {
        const now = whole(kind, result.now.data, null)
        keep?.know(one, result.id, revOf(now), null, revOf(now) === one.rev ? null : now, result.now.about)
      }
    }
    keep?.write()
  }
  await noteSame(sender, same, commitOf)
  keep?.write()
}

/** Entries that say the same in this commit have it written down, so that a build of an earlier one finds that a later one was there. */
async function noteSame(sender: Sender, same: readonly One[], commitOf: (ones: readonly One[]) => string | null): Promise<void> {
  const { context, session, it } = sender
  const { git, online } = it
  if (!git || !isKnown(context, session, online.site.id)) return
  for (const kind of ORDER) {
    const noted: Array<{ id: string; seen: string }> = []
    for (const one of same) {
      const last = one.online!.sent?.commit
      if (one.kind === kind && last !== git.head && commitOf([one]) && (!last || (await git.holds(last)) === 'yes')) noted.push({ id: one.id!, seen: one.online!.stamp })
    }
    for (let from = 0; from < noted.length; from += NOTED_AT_ONCE) await post(sender, kind, [], { commit: git.head, noted: noted.slice(from, from + NOTED_AT_ONCE) })
  }
}

/** Asks for a person's yes to what is on the site already: posts whose changes wait there, and items with what they should say. A page for every hundred. */
export async function askForYes(sender: Sender, all: ReadonlyArray<{ one: One; seen: string }>): Promise<Asked[]> {
  const { context, session, it, command } = sender
  const commitOf = await commits(sender)
  const asks: Asked[] = []
  for (let from = 0; from < all.length; from += APPROVED_AT_ONCE) {
    const part = all.slice(from, from + APPROVED_AT_ONCE)
    const { approval } = await ask<Started>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/content/approval', {
      command,
      params: { ...it.params },
      body: {
        posts: part.flatMap(({ one: { kind, id }, seen }) => (kind === 'posts' ? [{ id, seen }] : [])),
        items: part.flatMap(({ one: { kind, id, here }, seen }) => (kind === 'posts' ? [] : [{ id, seen, data: here }])),
        commit: commitOf(part.map(({ one }) => one)),
      },
    })
    asks.push(approval!)
  }
  return asks
}

/** Writes down what is known now: for this computer what it saw, and into a file the id of what is new and what Cliux made of it. */
function keeper({ project: { folder, file }, ones, git, seen, read }: Look) {
  const saw: Seen = { ...seen }
  const became = new Map<One, Pick<Put, 'id' | 'data' | 'about'>>()
  const changed = new Set<One>()
  const own = new Map(read)
  return {
    know(one: One, id: string, rev: string, asks: string | null = null, data: Put['data'] = null, about: Put['about'] = null) {
      saw[seenKey({ kind: one.kind, id })] = { rev, commit: git?.head ?? null, ...(asks ? { asked: asks } : {}) }
      if (!data && one.local!.id === id) return
      became.set(one, { id, data, about })
      changed.add(one)
    },
    write() {
      keepSeen(folder, file.website, saw, 'content.json')
      const files = new Set([...changed].map(({ local }) => local!.file))
      const puts = ones.filter(({ local }) => local && files.has(local.file)).map((one): Put => ({ one, id: became.get(one)?.id ?? one.id, data: became.get(one)?.data ?? one.local!.data, about: became.get(one)?.about ?? one.online?.about ?? null, fresh: changed.has(one) }))
      changed.clear()
      putFiles(folder, puts, own)
    },
  }
}
