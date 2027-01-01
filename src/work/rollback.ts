// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Started, Versions } from '../api/types.ts'
import { last, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/rollback.ts'
import { settle, settledSaid } from '../project/decision.ts'
import { whereOf } from '../project/where.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type RolledBack = z.infer<typeof Output>

export async function run({ version, wait, timeout, open, dryRun, ...named }: z.infer<typeof Input>, context: Context): Promise<RolledBack> {
  const session = await sessionOf(context)
  const where = await whereOf(context, session, named, 'rollback')
  const params = { siteId: where.siteId, websiteId: where.websiteId }
  if (dryRun) {
    const { versions } = await ask<Versions>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/versions', { command: 'rollback', params })
    if (!versions.some((one) => one.version === version)) throw new Refusal('version_gone', {}, { next: 'cliux versions list' })
    return { to: version, state: 'dry_run', approval: null, version: null }
  }
  const started = await ask<Started>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/rollback', { command: 'rollback', params, body: { version } })
  return { to: version, ...(await settle(context, session, where, started, { command: 'rollback', wait, timeout, open })) }
}

export const show = (done: RolledBack, context: Context): Said => [
  ...(done.state === 'dry_run' ? wouldBe(context.words, context.words.would.rollback(done.to)) : settledSaid(done, context)),
  // The one surprise of going back, said while there is time to do something about it.
  last(faint(context.words.rollback.draftStays)),
]
