// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SearchReview } from '../api/types.ts'
import { bad, columns, faint, titled } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/seo-review.ts'
import { askEach, manyOf } from '../project/many.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Reviewed = z.infer<typeof Output>
const COMMAND = 'seo review'

export async function run(given: z.infer<typeof Input>, context: Context): Promise<Reviewed> {
  const session = await sessionOf(context)
  const reviewOf = (siteId: string, websiteId: string) => ask<SearchReview>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/search', { command: COMMAND, params: { siteId, websiteId } })
  const many = await manyOf(context, session, given, COMMAND)
  if (many) {
    const { told, failed } = await askEach(context, many, ({ site, website }) => reviewOf(site.id, website.id))
    return { websites: told, failed }
  }
  const { siteId, websiteId } = await whereOf(context, session, given, COMMAND)
  return { websites: [await reviewOf(siteId, websiteId)], failed: [] }
}

export function show({ websites, failed }: Reviewed, { terminal, words }: Context): void {
  const { seo: say } = words
  if (!websites.length && !failed.length) return terminal.say(words.sites.none)
  for (const one of websites) {
    // The home page has a name of its own, and an address nobody would look for.
    const rows = [...one.whole.map(({ message }) => [say.whole, message] as const), ...one.pages.flatMap(({ name, address, found }) => found.map(({ message }, i) => [i ? '' : `${name}  ${faint(address)}`, message] as const))]
    terminal.result(`${titled(one)}  ${faint(say.reviewed(one.reviewed))}\n${rows.length ? columns(rows) : `  ${say.fine}`}`)
  }
  for (const one of failed) terminal.result(`${titled(one)}\n  ${bad(one.message)}`)
}
