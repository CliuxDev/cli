// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Started } from '../api/types.ts'
import { faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/rollback.ts'
import { settle, settledSaid } from '../project/decision.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type RolledBack = z.infer<typeof Output>

export async function run({ version, wait, timeout, open, ...named }: z.infer<typeof Input>, context: Context): Promise<RolledBack> {
  const session = await sessionOf(context)
  const where = await whereOf(context, session, named, 'rollback')
  const started = await ask<Started>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/rollback', { command: 'rollback', params: { siteId: where.siteId, websiteId: where.websiteId }, body: { version } })
  return { to: version, ...(await settle(context, session, where, started, { command: 'rollback', wait, timeout, open })) }
}

export function show(done: RolledBack, context: Context): void {
  settledSaid(done, context)
  // The one surprise of going back, said while there is time to do something about it.
  context.terminal.say(faint(context.words.rollback.draftStays))
}
