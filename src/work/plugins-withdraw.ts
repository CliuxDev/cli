// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { VersionMoved } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { address, done, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/plugins-withdraw.ts'
import { pluginOf, versionIn } from '../plugin/here.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Moved = z.infer<typeof Output>

export async function run({ version: named, yes, dryRun, ...which }: z.infer<typeof Input>, context: Context): Promise<Moved> {
  const { words } = context
  const session = await sessionOf(context)
  const { plugin, at } = await pluginOf(context, session, which, 'plugins withdraw')
  const version = versionIn(plugin, named, ['in_review'])
  if (!version) throw new Refusal('cannot', { why: 'noVersion', message: words.plugins.noneInReview(plugin.name) }, { next: 'cliux plugins status' })
  if (dryRun) return { agency: plugin.agency, slug: plugin.slug, version, state: 'dry_run', url: plugin.url }
  if (!yes) await agree(context, { flag: '--yes', question: words.plugins.withdrawQuestion(plugin.name, version) })
  return { agency: plugin.agency, slug: plugin.slug, ...(await ask<VersionMoved>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions/[version]/withdraw', { command: 'plugins withdraw', params: { ...at, version } })) }
}

export const show = ({ slug, version, state, url }: Moved, { words }: Context): Said => (state === 'dry_run' ? wouldBe(words, words.would.withdraw(slug, version)) : [done(words.plugins.withdrawn(slug, version)), address(url)])
