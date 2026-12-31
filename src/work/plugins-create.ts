// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { PluginMade } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-create.ts'
import { folderAt } from '../plugin/checker.ts'
import { agencyOf, pluginIn } from '../plugin/here.ts'
import { wouldSay } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Created = z.infer<typeof Output>

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Created> {
  // What the folder says stands, and a flag says otherwise. With both flags no folder is needed.
  const here = input.slug && input.name ? { slug: input.slug, name: input.name } : pluginIn(context, folderAt(context.terminal.cwd, input.folder))
  const [slug, name] = [input.slug ?? here.slug, input.name ?? here.name]
  if (!name) throw new Refusal('usage', { what: context.words.usage.missing('--name') })
  const session = await sessionOf(context)
  const agency = await agencyOf(context, session, input.agency, 'plugins create')
  if (input.dryRun) return { agency, slug, name, state: 'dry_run', url: null }
  return { agency, state: 'draft', ...(await ask<PluginMade>(context, session, 'POST /agencies/[agencyId]/plugins', { command: 'plugins create', params: { agencyId: agency.id }, body: { slug, name } })) }
}

export function show({ agency, slug, name, url }: Created, context: Context): void {
  const { terminal, words } = context
  if (!url) return wouldSay(context, words.would.create(name, slug, agency.name))
  terminal.result(`${words.plugins.created(name, slug, agency.name)}\n${url}`)
  terminal.say(faint(words.plugins.listingThere))
}
