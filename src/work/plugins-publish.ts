// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Started } from '../api/types.ts'
import { about, done, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/plugins-publish.ts'
import { pluginOf, versionIn } from '../plugin/here.ts'
import { decisionSaid, isDone, toApprove, whenSettled } from '../project/decision.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Published = z.infer<typeof Output>

/** Asks for an approved version to go live. A person always says yes to it on Cliux: no key of a build does this alone. */
export async function run({ version: named, wait, timeout, open, dryRun, ...which }: z.infer<typeof Input>, context: Context): Promise<Published> {
  const session = await sessionOf(context)
  const { plugin, at } = await pluginOf(context, session, which, 'plugins publish')
  const version = versionIn(plugin, named, ['approved'])
  if (!version) throw new Refusal('not_approved_yet', {}, { next: 'cliux plugins status' })
  if (dryRun) return { agency: plugin.agency, slug: plugin.slug, version, state: 'dry_run', approval: null }
  const { approval } = await ask<Started>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions/[version]/publish', { command: 'plugins publish', params: { ...at, version } })
  const about = { agency: plugin.agency, slug: plugin.slug, version, approval: toApprove(context, approval!, { wait, open }) }
  if (!wait) return { ...about, state: 'waiting' }
  await whenSettled(context, { minutes: timeout, status: 'cliux plugins status' }, () => isDone(context, session, approval!.id, 'plugins publish'))
  return { ...about, state: 'live' }
}

export function show({ slug, version, state, approval }: Published, { words, language }: Context): Said {
  if (state === 'dry_run') return wouldBe(words, words.would.publishPlugin(slug, version))
  return state === 'live' ? [about(slug), done(words.plugins.live(slug, version))] : decisionSaid([approval!], words, language)
}
