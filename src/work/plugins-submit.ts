// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { VersionMoved } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/plugins-submit.ts'
import { pluginOf, versionIn } from '../plugin/here.ts'
import type { Context } from '../registry.ts'

type Moved = z.infer<typeof Output>

export async function run({ version: named, yes, ...which }: z.infer<typeof Input>, context: Context): Promise<Moved> {
  const { words } = context
  const session = await sessionOf(context)
  const { plugin, at } = await pluginOf(context, session, which, 'plugins submit')
  const version = versionIn(plugin, named, ['draft'])
  if (!version) throw new Refusal('cannot', { why: 'noVersion', message: words.plugins.nothingToSend(plugin.name) }, { next: 'cliux plugins upload' })
  // Said before the question: Cliux would refuse it, and the list is what to do about it.
  if (plugin.listing.missing.length) throw missing(plugin.listing)
  if (!yes) await agree(context, { flag: '--yes', question: words.plugins.submitQuestion(plugin.name, version) })
  try {
    return { agency: plugin.agency, slug: plugin.slug, ...(await ask<VersionMoved>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions/[version]/submit', { command: 'plugins submit', params: { ...at, version } })) }
  } catch (error) {
    throw error instanceof Refusal && error.reason === 'listing_incomplete' ? missing(error.data as Missing) : error
  }
}

type Missing = { missing: string[]; page: string }
const missing = (listing: Missing) => new Refusal('listing_incomplete', { page: listing.page, missing: listing.missing.join('\n  ') }, { data: listing })

export function show(moved: Moved | Missing, { terminal, words }: Context): void {
  if ('version' in moved) terminal.result(`${words.plugins.submitted(moved.slug, moved.version)}\n${moved.page}`)
}
