// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Undone } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { about, done, onTheWay, rows, text, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, shortly } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/changes-undo.ts'
import { couldBeSure, siteOf, sure } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Done = z.infer<typeof Output>
const COMMAND = 'changes undo'

/** Puts back what one command changed, where nobody has changed it since. It is tried on Cliux first, so what is asked about is what will happen. */
export async function run({ change, allowLive, dryRun, yes, site }: z.infer<typeof Input>, context: Context): Promise<Done> {
  const session = await sessionOf(context)
  const siteId = await siteOf(context, session, site, COMMAND)
  const undo = (dry: boolean) => ask<Undone>(context, session, 'POST /sites/[siteId]/changes/[changeId]/undo', { command: COMMAND, params: { siteId, changeId: change }, body: { dry } })
  const would = await undo(true)
  if (dryRun) {
    couldBeSure(context, session, would.site)
    return { state: 'dry_run', ...would }
  }
  const { terminal, words, json } = context
  context.paper.tell(onTheWay(show({ state: 'dry_run', ...would }, context)))
  if (would.seenAtOnce && !allowLive) {
    if (json || !terminal.asks) throw new Refusal('live_change', { count: would.back }, { data: { state: 'stopped', ...would } })
    await agree(context, { flag: '--allow-live', question: words.undo.questionLive })
  }
  await sure(context, session, would.site, { yes, question: words.undo.question })
  return { state: 'undone', ...(await undo(false)) }
}

/** As many as Cliux names. */
const NAMED = 20
export function show({ state, site, what, about: whom, back, left, lines }: Done, { words: { undo: say } }: Context): Said {
  const first = [`${whom ? `${what}: ${whom}` : what}. ${state === 'undone' ? say.back(back) : say.wouldGo(back)}`, left ? say.left(left) : ''].filter(Boolean).join(' ')
  const to = (value: string | null) => (value === null || value === '' ? say.empty : shortly(value))
  return [about(site.name), state === 'undone' ? done(first) : text(first), lines.length === NAMED && text(say.first(NAMED)), lines.length > 0 && rows(lines.map(({ name, was, now }) => [shortly(name), `${faint(to(now))} -> ${to(was)}`] as const))]
}
