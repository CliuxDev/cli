// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SiteChanges } from '../api/types.ts'
import { bold, columns, faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/changes-list.ts'
import { upTo } from '../project/many.ts'
import { siteOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>
const COMMAND = 'changes list'

export async function run({ limit, site }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  const session = await sessionOf(context)
  const siteId = await siteOf(context, session, site, COMMAND)
  const { first, all, more } = await upTo(limit, (after) => ask<SiteChanges>(context, session, 'GET /sites/[siteId]/changes', { command: COMMAND, params: { siteId }, query: { after } }), ({ changes }) => changes)
  return { site: first.site, changes: all, more }
}

export function show({ site, changes, more }: Listed, { terminal, words: { undo: say }, language }: Context): void {
  if (!changes.length) return terminal.say(say.none)
  terminal.result(
    `${bold(site.name)}\n${columns(
      changes.map(({ id, what, about, mine, from, at, takenBackAt }) => [id, [about ? `${what}: ${about}` : what, takenBackAt && say.takenBack, faint(`${when(at, language)}, ${mine ? from : say.somebody}`)].filter(Boolean).join('  ')] as const)
    )}`
  )
  if (more) terminal.say(say.more)
}
