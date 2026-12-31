// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { Refusal } from '../cli/refusal.ts'
import { bold, columns } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/content-pull.ts'
import { seenKey, titleOf, type One } from '../content/compare.ts'
import { FORMS } from '../content/files.ts'
import { KINDS } from '../content/kinds.ts'
import { begin, look } from '../content/look.ts'
import { problemsSaid } from '../content/said.ts'
import { noteDown, putFields, putFiles, type Put } from '../content/save.ts'
import type { Context } from '../registry.ts'

type Pulled = z.infer<typeof Output>
type Did = Pulled['entries'][number]['did']

/**
 * Brings what the site says into its folder, a file for each. What was changed
 * here stays, unless it was changed on Cliux as well: then nothing is written
 * at all, until somebody has looked.
 */
export async function run({ kinds, overwrite }: z.infer<typeof Input>, context: Context): Promise<Pulled> {
  const start = await begin(context)
  const { folder, file } = start.project
  const wanted = kinds.length ? KINDS.filter((kind) => kinds.includes(kind)) : KINDS
  const it = await look(context, start, wanted, { command: 'content pull', named: kinds.length > 0 })
  const { online, versions, seen, git } = it
  // One that cannot be read is not written over either: somebody was at work in it.
  if (it.problems.length) throw new Refusal('check_failed', { count: it.problems.length }, { data: { site: online.site, website: online.website, entries: [], without: online.without, problems: it.problems } satisfies Pulled })
  const known = it.ones.filter(isThere)
  const texts = new Map(known.flatMap(({ state, local }) => (state === 'gone' ? [[local!.file, true] as const] : [])))
  const committed = texts.size ? await inCommit(folder, [...texts.keys()], git) : new Set<string>()

  const doOf = (one: One): Did => {
    // Nobody makes the look here, so nobody's work is lost with the old one.
    if (one.kind === 'theme' && one.state !== 'same') return one.online ? 'written' : 'removed'
    // One nobody changed here goes with what it was of; a file that is in a commit can be had back.
    if (one.state === 'gone') return overwrite || one.rev === versions[one.kind]?.[one.id!] || one.rev === seen?.[seenKey({ kind: one.kind, id: one.id! })]?.rev || committed.has(one.local!.file) ? 'removed' : 'conflict'
    if (one.state === 'only_online' || one.state === 'online') return 'written'
    if (one.state === 'both') return overwrite ? 'written' : 'conflict'
    return one.state === 'here' && overwrite ? 'written' : one.state === 'same' ? 'same' : 'kept'
  }
  const doing = known.map((one) => ({ one, did: doOf(one) }))
  const answer = (places: ReadonlyMap<One, string>): Pulled => ({
    site: online.site,
    website: online.website,
    entries: doing.map(({ one, did }) => ({ kind: one.kind, id: one.id, name: titleOf(one), file: places.get(one) ?? one.local?.file ?? FORMS[one.kind].path({ id: one.id, data: one.there!, about: one.online!.about }, null), did, why: did === 'conflict' ? one.why : null })),
    without: online.without,
    problems: [],
  })
  const conflicts = doing.filter(({ did }) => did === 'conflict').length
  if (conflicts) throw new Refusal('local_changes', { count: conflicts, what: 'entry' }, { next: 'cliux content diff', data: answer(new Map()) })

  const places = putFiles(
    folder,
    doing.map(({ one, did }): Put => {
      const taken = did === 'written'
      return { one, id: one.id, data: did === 'removed' ? null : taken ? one.there : one.local!.data, about: one.online?.about ?? null, fresh: taken || did === 'removed' || (!!one.local && !one.local.id && !!one.online) }
    }),
    it.read
  )
  putFields(folder, online.collections, places)
  noteDown(
    folder,
    file.website,
    doing.flatMap(({ one, did }) => (one.id ? [{ kind: one.kind, id: one.id, rev: did === 'removed' ? null : one.onlineRev }] : [])),
    { versions, seen: start.session.profile === null ? null : (seen ?? {}), git }
  )
  return answer(places)
}

/** A list with nothing in it is no file, until somebody writes one. */
const isThere = ({ kind, local, there }: One) => local !== null || (kind !== 'redirects' && kind !== 'menu') || (there!.rows as unknown[]).length > 0

async function inCommit(folder: string, files: readonly string[], git: Awaited<ReturnType<typeof look>>['git']): Promise<Set<string>> {
  if (!git) return new Set()
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { revOf } = await import('../code/copy.ts')
  return git.committed(files.map((path) => ({ path, rev: revOf(readFileSync(join(folder, path), 'utf8')) })))
}

export function show({ site, website, entries, without, problems }: Pulled, context: Context): void {
  const { terminal, words } = context
  const say = words.content
  if (problems.length) return terminal.result(problemsSaid(problems, context))
  const conflicts = entries.filter(({ did }) => did === 'conflict')
  if (conflicts.length) return terminal.result(columns(conflicts.map(({ file, name, why }) => [file, `${name}: ${words.sync.why[why!]}`] as const)))
  const rows = KINDS.flatMap((kind) => {
    const own = entries.filter((one) => one.kind === kind)
    if (!own.length) return without.includes(kind) ? [[say.kinds[kind], say.notHere] as const] : []
    const counts = (['written', 'removed', 'kept', 'same'] as const).flatMap((did) => {
      const count = own.filter((one) => one.did === did).length
      return count ? [say.did[did](count)] : []
    })
    return [[say.kinds[kind], counts.join(', ')] as const]
  })
  terminal.result(rows.length ? `${bold(say.pullTitle(website.name, site.name))}\n${columns(rows)}` : say.nothing)
  const own = entries.filter(({ did }) => did === 'kept' || did === 'removed')
  if (own.length) terminal.say(columns(own.map(({ file, name, did }) => [file, `${name}: ${did === 'kept' ? say.kept : say.removed}`] as const)))
}
