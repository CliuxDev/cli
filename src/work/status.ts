// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteStatus } from '../api/types.ts'
import { bad, columns, faint, titled as title } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output, Status } from '../commands/status.ts'
import { changesIn } from '../project/changes.ts'
import { askEach, manyOf } from '../project/many.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Told = z.infer<typeof Output>
type One = z.infer<typeof Status>

export async function run({ allSites, sites, ...named }: z.infer<typeof Input>, context: Context): Promise<Told> {
  const session = await sessionOf(context)
  const statusOf = (siteId: string, websiteId: string) => ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'status', params: { siteId, websiteId } })
  const many = await manyOf(context, session, { allSites, sites, ...named }, 'status')
  if (many) {
    const { told, failed } = await askEach(context, many, ({ site, website }) => statusOf(site.id, website.id))
    return { websites: told, failed }
  }
  const { siteId, websiteId } = await whereOf(context, session, named, 'status')
  return { websites: [await statusOf(siteId, websiteId)], failed: [] }
}

export function show({ websites, failed }: Told, context: Context): void {
  const { terminal, words } = context
  if (websites.length === 1 && !failed.length) return terminal.result(whole(websites[0]!, context))
  if (!websites.length && !failed.length) return terminal.say(words.sites.none)
  terminal.result(
    columns(
      [...websites.map((one) => [title(one), short(one, context)] as const), ...failed.map((one) => [title(one), bad(one.message)] as const)],
      0
    )
  )
}


/** One line for each site: what somebody with thirty of them looks for. */
function short({ website, changes, brokenCode, waiting, publishingNow }: One, { words }: Context): string {
  const say = words.status
  const count = changes ? changes.pages.length + changes.parts.length : 0
  return [
    website.published ? say.live : say.neverLive,
    publishingNow && say.publishingNow,
    changes === null ? say.unknown : website.published && (count ? say.waits(count) : say.allLive),
    brokenCode.length > 0 && bad(say.broken(brokenCode.length)),
    waiting.length > 0 && say.toDecide(waiting.length),
  ]
    .filter(Boolean)
    .join(', ')
}

function whole(one: One, { words, language }: Context): string {
  const say = words.status
  const { website, changes } = one
  return [
    `${title(one)}${website.address ? `  ${website.address}` : ''}`,
    columns([
      [say.published, one.publishingNow ? say.publishingNow : website.published && one.lastPublishedAt ? when(one.lastPublishedAt, language) : say.neverLive],
      [say.notLive, changes === null ? say.unknown : changes.pages.length + changes.parts.length ? changesIn(changes, words) : say.nothing],
      ...(one.brokenCode.length ? [[say.code, bad(one.brokenCode.map(({ file, line }) => say.brokenAt(file, line)).join(', '))] as const] : []),
      ...one.domains.map(({ domain, state }, i) => [i ? '' : say.domains, `${domain}: ${(say.domainStates as Record<string, string>)[state] ?? state}`] as const),
      ...one.waiting.map((wait, i) => [i ? '' : say.waiting, `cliux ${wait.command}: ${wait.url}  ${faint(words.publish.openUntil(when(wait.until, language)))}`] as const),
    ]),
  ].join('\n')
}
