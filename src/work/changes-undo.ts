// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Undone } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/changes-undo.ts'
import { siteOf, sure } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Done = z.infer<typeof Output>
const COMMAND = 'changes undo'

/** Puts back what one command changed, where nobody has changed it since. It is tried on Cliux first, so what is asked about is what will happen. */
export async function run({ change, allowLive, dryRun, yes, site }: z.infer<typeof Input>, context: Context): Promise<Done> {
  const session = await sessionOf(context)
  const siteId = await siteOf(context, session, site, COMMAND)
  const undo = (dry: boolean) => ask<Undone>(context, session, 'POST /sites/[siteId]/changes/[changeId]/undo', { command: COMMAND, params: { siteId, changeId: change }, body: { dry } })
  const would = await undo(true)
  if (dryRun) return { state: 'dry_run', ...would }
  const { terminal, words, json } = context
  if (!json) terminal.say(said({ state: 'dry_run', ...would }, context))
  if (would.seenAtOnce && !allowLive) {
    if (json || !terminal.asks) throw new Refusal('live_change', { count: would.back }, { data: { state: 'stopped', ...would } })
    await agree(context, { flag: '--allow-live', question: words.undo.questionLive })
  }
  await sure(context, session, would.site, { yes, question: words.undo.question })
  return { state: 'undone', ...(await undo(false)) }
}

const said = ({ state, what, about, back, left }: Done, { words: { undo: say } }: Context): string => [`${about ? `${what}: ${about}` : what}. ${state === 'undone' ? say.back(back) : say.wouldGo(back)}`, left ? say.left(left) : ''].filter(Boolean).join(' ')

export const show = (done: Done, context: Context): void => context.terminal.result(said(done, context))
