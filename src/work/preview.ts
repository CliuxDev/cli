// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Preview, WebsiteStatus } from '../api/types.ts'
import { about, address, last, type Said } from '../cli/blocks.ts'
import { faint, nameOf } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/preview.ts'
import { couldBeSure, sure, whereOf } from '../project/where.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Made = z.infer<typeof Output>

export async function run({ page, days, yes, dryRun, ...named }: z.infer<typeof Input>, context: Context): Promise<Made> {
  const session = await sessionOf(context)
  const { siteId, websiteId } = await whereOf(context, session, named, 'preview')
  const params = { siteId, websiteId }
  const { site, website } = await ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'preview', params })
  const about = { site: { id: site.id, name: site.name }, website: { id: website.id, name: website.name } }
  if (dryRun) {
    couldBeSure(context, session, site)
    return { state: 'dry_run', ...about, url: null, page: null, until: null }
  }
  await sure(context, session, site, { yes, question: context.words.preview.question(website.name, days) })
  return { state: 'done', ...about, ...(await ask<Preview>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/preview', { command: 'preview', params, body: { ...(page === undefined ? {} : { page }), days } })) }
}

export function show(made: Made, { words, language }: Context): Said {
  const { website, url, page, until } = made
  return [about(nameOf(made)), ...(url ? [address(url), last(faint(words.preview.about(page!.name, when(until!, language))))] : wouldBe(words, words.would.preview(website.name)))]
}
