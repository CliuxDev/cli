// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Preview, WebsiteStatus } from '../api/types.ts'
import { bold, faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/preview.ts'
import { sure, whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Made = z.infer<typeof Output>

export async function run({ page, days, yes, ...named }: z.infer<typeof Input>, context: Context): Promise<Made> {
  const session = await sessionOf(context)
  const { siteId, websiteId } = await whereOf(context, session, named, 'preview')
  const params = { siteId, websiteId }
  const { site, website } = await ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'preview', params })
  await sure(context, session, site, { yes, question: context.words.preview.question(website.name, days) })
  return ask<Preview>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/preview', { command: 'preview', params, body: { ...(page === undefined ? {} : { page }), days } })
}

export function show({ url, page, until }: Made, { terminal, words, language }: Context): void {
  terminal.result(bold(url))
  terminal.say(faint(words.preview.about(page.name, when(until, language))))
}
