// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import type { ContentData } from '../api/types.ts'
import { about, done, last, nextIs, patch as patchBlock, type Said } from '../cli/blocks.ts'
import { compareLines, patchOf } from '../cli/diff.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import { wordFor } from '../code/compare.ts'
import type { input as Input, output as Output } from '../commands/content-diff.ts'
import { placeOf, titleOf, type One } from '../content/compare.ts'
import { FORMS } from '../content/files.ts'
import { KINDS } from '../content/kinds.ts'
import { begin, look, namedIn } from '../content/look.ts'
import { problemRows } from '../content/said.ts'
import type { Context } from '../registry.ts'

type Compared = z.infer<typeof Output>

export async function run({ what }: z.infer<typeof Input>, context: Context): Promise<Compared> {
  const start = await begin(context)
  const { folder, file } = start.project
  const { kinds, files } = namedIn(context, folder, what, KINDS)
  if (!kinds.length) throw new Refusal('folder_missing', { folder: 'content/' }, { next: 'cliux content pull' })
  const { ones: all, problems, online } = await look(context, start, kinds, { command: 'content diff', named: what.length > 0 })
  if (problems.length) throw new Refusal('check_failed', { count: problems.length }, { data: { site: online.site, website: online.website, entries: [], replace: null, problems } satisfies Compared })
  const ones = all.filter((one) => one.state !== 'same' && (!files || (one.local ? files.has(one.local.file) : what.includes(one.kind))))
  const blocked = ones.filter(({ state }) => state === 'both')
  return {
    site: online.site,
    website: online.website,
    entries: ones.map((one) => {
      const place = placeOf(one, new Set())
      return { kind: one.kind, id: one.id, name: titleOf(one), file: place, state: one.state as Exclude<One['state'], 'same'>, why: one.state === 'only_online' ? null : one.why, patch: patchFor(one, place) }
    }),
    replace: blocked.length ? wordFor(blocked.map((one) => ({ website: file.website, one: blockedOf(one) }))) : null,
    problems: [],
  }
}

/** What `--replace-online` stands for: this entry, over what it says now. */
export const blockedOf = ({ kind, id, online, local }: One) => ({ id: `${kind}:${id}`, path: local?.file ?? '', online })

function patchFor({ kind, id, here, there, state }: One, place: string): string {
  const text = (data: ContentData | null) => (data ? FORMS[kind].write([{ id, data, about: null }]) : '')
  const [mine, theirs] = [['here', text(here)] as const, ['online', text(there)] as const]
  const [from, to] = state === 'online' || state === 'only_online' ? [mine, theirs] : [theirs, mine]
  return patchOf([`${from[0]}/${place}`, `${to[0]}/${place}`], compareLines(from[1], to[1]))
}

const SIGNS = { here: 'changed', new: 'new', online: 'changed', only_online: 'new', gone: 'gone', both: 'warn' } as const

export function show({ site, website, entries, replace, problems }: Compared, { words }: Context): Said {
  const { content: say, sync } = words
  const name = about(nameOf({ site, website }))
  if (problems.length) return [name, problemRows(problems, words)]
  if (!entries.length) return [name, done(sync.noDifference)]
  const all = (...states: Array<(typeof entries)[number]['state']>) => entries.every(({ state }) => states.includes(state))
  return [
    name,
    ...entries.map(({ kind, name: called, file, state, why, patch }) => patchBlock({ head: `${say.kinds[kind]}: ${called}`, state: state === 'both' ? sync.why[why!] : sync.state[state], file, patch, sign: SIGNS[state] })),
    replace ? last(faint(sync.replaceWith(replace, 'content push'))) : all('here', 'new') ? nextIs(words, 'cliux content push') : all('online', 'only_online') && nextIs(words, 'cliux content pull'),
  ]
}
