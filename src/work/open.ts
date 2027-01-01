// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteStatus } from '../api/types.ts'
import { address, type Said } from '../cli/blocks.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/open.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Opened = z.infer<typeof Output>

export async function run({ what, ...named }: z.infer<typeof Input>, context: Context): Promise<Opened> {
  const session = await sessionOf(context)
  const { siteId, websiteId } = await whereOf(context, session, named, 'open')
  const { website, links } = await ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'open', params: { siteId, websiteId } })
  const url = what === 'site' ? website.address : what === 'editor' ? links.editor : links.console
  if (!url) throw new Refusal(what === 'site' ? 'not_published' : 'not_found', { what: 'page', website: website.name })
  if (!context.json && !context.terminal.env.CI) openUrl(url)
  return { url }
}

export const show = ({ url }: Opened): Said => [address(url)]
