// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteStatus } from '../api/types.ts'
import { beside, facts, nextIs, rows, title, type Said, type Sign } from '../cli/blocks.ts'
import { bad, faint, nameOf, titled } from '../cli/text.ts'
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

export function show({ websites, failed }: Told, context: Context): Said {
  const [first] = websites
  if (first && websites.length === 1 && !failed.length) return whole(first, context)
  if (!first && !failed.length) return [beside(context.words.sites.none)]
  return [rows([...websites.map((one) => [titled(one), short(one, context), signFor(one)] as const), ...failed.map((one) => [titled(one), bad(one.message), 'bad'] as const)], { indent: 0 })]
}

const DOMAIN_SIGNS: Record<string, Sign> = { working: 'good', expiring: 'warn', grace: 'warn', error: 'bad', expired: 'bad', suspended: 'bad' }
/** What is most worth knowing about a website, in one sign. */
export const signFor = ({ website, changes, brokenCode, waiting, publishingNow }: One): Sign =>
  brokenCode.length ? 'bad' : waiting.length || publishingNow ? 'waits' : !website.published ? 'off' : changes === null ? 'warn' : changes.pages.length + changes.parts.length ? 'changed' : 'on'

/** One line for each site: what somebody with thirty of them looks for. */
export function short({ website, changes, brokenCode, waiting, publishingNow }: One, { words }: Context): string {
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

function whole(one: One, { words, language }: Context): Said {
  const say = words.status
  const { website, changes } = one
  const unseen = changes ? changes.pages.length + changes.parts.length : 0
  return [
    title(nameOf(one), website.address ?? ''),
    facts([
      [say.published, one.publishingNow ? say.publishingNow : website.published && one.lastPublishedAt ? when(one.lastPublishedAt, language) : say.neverLive, one.publishingNow ? 'waits' : website.published ? 'on' : 'off'],
      [say.notLive, changes === null ? say.unknown : unseen ? changesIn(changes, words) : say.nothing, changes === null ? 'warn' : unseen ? 'changed' : 'good'],
      ...(one.brokenCode.length ? [[say.code, bad(one.brokenCode.map(({ file, line }) => say.brokenAt(file, line)).join(', ')), 'bad'] as const] : []),
      ...one.domains.map(({ domain, state }, i) => [i ? '' : say.domains, `${domain}: ${(say.domainStates as Record<string, string>)[state] ?? state}`, DOMAIN_SIGNS[state] ?? 'waits'] as const),
      ...one.waiting.map((wait, i) => [i ? '' : say.waiting, `cliux ${wait.command}: ${wait.url}  ${faint(words.publish.openUntil(when(wait.until, language)))}`, 'waits'] as const),
    ]),
    unseen > 0 && !one.waiting.length && !one.publishingNow && nextIs(words, 'cliux publish'),
  ]
}
