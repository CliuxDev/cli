// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteCode } from '../api/types.ts'
import { about, done, last, nextIs, patch as patchBlock, type Said } from '../cli/blocks.ts'
import { compareLines, patchOf } from '../cli/diff.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import { compare, isReplaceable, wordFor, type One } from '../code/compare.ts'
import { mapIn, plain, seenOf } from '../code/copy.ts'
import { chosen, localCode } from '../code/files.ts'
import { gitAt } from '../code/git.ts'
import type { input as Input, output as Output } from '../commands/code-diff.ts'
import { projectAt } from '../project/file.ts'
import type { Context } from '../registry.ts'

type Compared = z.infer<typeof Output>

export async function run({ files }: z.infer<typeof Input>, context: Context): Promise<Compared> {
  const session = await sessionOf(context)
  const project = projectAt(context.terminal.cwd)
  if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  const { folder, file } = project
  const code = await ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: 'code diff', doing: context.words.doing.reading, params: { siteId: file.site, websiteId: file.website } })
  const all = await compare(code, localCode(folder).files, { map: mapIn(project), seen: session.profile === null ? null : seenOf(folder, file.website), git: await gitAt(folder) })
  const wanted = files.length ? chosen(context, folder, files, all.map(({ path }) => path)) : null
  const ones = all.filter(({ path, state }) => state !== 'same' && (!wanted || wanted.has(path)))
  const blocked = ones.filter((one) => (one.state === 'both' || one.state === 'gone') && isReplaceable(one))
  return {
    site: code.site,
    website: code.website,
    files: ones.map((one) => ({ file: one.path, state: one.state as Exclude<One['state'], 'same'>, why: one.state === 'only_online' ? null : one.why, changed: one.online?.changed ?? null, patch: patchFor(one) })),
    replace: blocked.length ? wordFor(blocked.map((one) => ({ website: file.website, one }))) : null,
  }
}

function patchFor({ path, here, online, state }: One): string {
  const there = ['online', plain(online?.code ?? '')] as const
  const mine = ['here', here ?? ''] as const
  const [from, to] = state === 'online' || state === 'only_online' ? [mine, there] : [there, mine]
  return patchOf([`${from[0]}/${path}`, `${to[0]}/${path}`], compareLines(from[1], to[1]))
}

const SIGNS = { here: 'changed', new: 'new', online: 'changed', only_online: 'new', gone: 'gone', both: 'warn', no_page: 'warn' } as const

export function show({ site, website, files, replace }: Compared, { words, language }: Context): Said {
  const say = words.sync
  const name = about(nameOf({ site, website }))
  if (!files.length) return [name, done(say.noDifference)]
  const all = (...states: Array<(typeof files)[number]['state']>) => files.every(({ state }) => states.includes(state))
  return [
    name,
    ...files.map(({ file, state, why, changed, patch }) => {
      const who = changed && (state === 'online' || state === 'both') ? say.changedBy(when(changed.at, language), changed.by, changed.from) : ''
      return patchBlock({ head: file, state: `${state === 'both' ? say.why[why!] : say.state[state]}${who && `. ${who}`}`, patch, sign: SIGNS[state] })
    }),
    replace ? last(faint(say.replaceWith(replace))) : all('here', 'new') ? nextIs(words, 'cliux code push') : all('online', 'only_online') && nextIs(words, 'cliux code pull'),
  ]
}
