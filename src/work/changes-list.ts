// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SiteChanges } from '../api/types.ts'
import { beside, last, rows, title, type Said } from '../cli/blocks.ts'
import { faint } from '../cli/text.ts'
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

export const show = ({ site, changes, more }: Listed, { words: { undo: say }, language }: Context): Said =>
  changes.length
    ? [
        title(site.name),
        rows(changes.map(({ id, what, about, mine, from, at, takenBackAt }) => [id, [about ? `${what}: ${about}` : what, takenBackAt && say.takenBack, faint(`${when(at, language)}, ${mine ? from : say.somebody}`)].filter(Boolean).join('  '), takenBackAt ? 'off' : 'on'] as const)),
        more && last(say.more),
      ]
    : [beside(say.none)]
