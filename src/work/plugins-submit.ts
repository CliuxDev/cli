// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { VersionMoved } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { address, done, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/plugins-submit.ts'
import { pluginOf, versionIn } from '../plugin/here.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Moved = z.infer<typeof Output>

export async function run({ version: named, yes, dryRun, ...which }: z.infer<typeof Input>, context: Context): Promise<Moved> {
  const { words } = context
  const session = await sessionOf(context)
  const { plugin, at } = await pluginOf(context, session, which, 'plugins submit')
  const version = versionIn(plugin, named, ['draft'])
  if (!version) throw new Refusal('cannot', { why: 'noVersion', message: words.plugins.nothingToSend(plugin.name) }, { next: 'cliux plugins upload' })
  // Said before the question: Cliux would refuse it, and the list is what to do about it.
  if (plugin.listing.missing.length) throw missing(plugin.listing)
  if (dryRun) return { agency: plugin.agency, slug: plugin.slug, version, state: 'dry_run', url: plugin.url }
  if (!yes) await agree(context, { flag: '--yes', question: words.plugins.submitQuestion(plugin.name, version) })
  try {
    return { agency: plugin.agency, slug: plugin.slug, ...(await ask<VersionMoved>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions/[version]/submit', { command: 'plugins submit', params: { ...at, version } })) }
  } catch (error) {
    throw error instanceof Refusal && error.reason === 'listing_incomplete' ? missing(error.data as Missing) : error
  }
}

type Missing = { missing: string[]; url: string }
const missing = (listing: Missing) => new Refusal('listing_incomplete', { url: listing.url, missing: listing.missing.join('\n  ') }, { data: listing })

export function show(moved: Moved | Missing, { words }: Context): Said {
  if (!('version' in moved)) return []
  const { slug, version, state, url } = moved
  return state === 'dry_run' ? wouldBe(words, words.would.submit(slug, version)) : [done(words.plugins.submitted(slug, version)), address(url)]
}
