// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Started, WebsiteStatus } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { bold } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/publish.ts'
import { changesList } from '../project/changes.ts'
import { settle, settledSaid } from '../project/decision.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Published = z.infer<typeof Output>

/**
 * Asks for what is saved to go live. What is listed here is what is asked for:
 * its name goes with the request, and Cliux refuses when something was saved in
 * between, so nobody approves or publishes what nobody has seen.
 */
export async function run({ wait, timeout, open, dryRun, ...named }: z.infer<typeof Input>, context: Context): Promise<Published> {
  const { terminal, words, json } = context
  const session = await sessionOf(context)
  const where = await whereOf(context, session, named, 'publish')
  const params = { siteId: where.siteId, websiteId: where.websiteId }
  const { site, website, changes } = await ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'publish', params })
  if (!changes) throw new Refusal('server_away')
  if (!changes.pages.length && !changes.parts.length) throw new Refusal('nothing_changed')
  const about = { site, website, changes }
  if (dryRun) return { ...about, state: 'dry_run', approval: null, version: null }
  if (!json) terminal.say(`${bold(words.publish.title(website.name, site.name))}\n${changesList(changes, words)}\n`)
  const started = await ask<Started>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/publish', { command: 'publish', params, body: { draft: changes.draft } })
  return { ...about, ...(await settle(context, session, where, started, { command: 'publish', wait, timeout, open })) }
}

export function show(published: Published, context: Context): void {
  const { terminal, words } = context
  if (published.state === 'dry_run') return terminal.result(`${bold(words.publish.title(published.website.name, published.site.name))}\n${changesList(published.changes, words)}`)
  settledSaid(published, context)
}
