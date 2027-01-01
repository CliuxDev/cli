// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Started, WebsiteStatus } from '../api/types.ts'
import { about, done, last, onTheWay, rows, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/publish.ts'
import { changesRows } from '../project/changes.ts'
import { settle, settledSaid } from '../project/decision.ts'
import { unsentIn, unsentSaid } from '../project/unsent.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Published = z.infer<typeof Output>

/**
 * Asks for what is saved to go live. What is listed here is what is asked for:
 * its name goes with the request, and Cliux refuses when something was saved in
 * between, so nobody approves or publishes what nobody has seen. With nothing
 * to publish it is done already, and says that: a build that runs on every
 * commit has not failed because this one changed nothing.
 */
export async function run({ wait, timeout, open, dryRun, ...named }: z.infer<typeof Input>, context: Context): Promise<Published> {
  const { words, paper } = context
  const session = await sessionOf(context)
  const where = await whereOf(context, session, named, 'publish')
  const params = { siteId: where.siteId, websiteId: where.websiteId }
  const [{ site, website, changes }, unsent] = await Promise.all([ask<WebsiteStatus>(context, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'publish', params }), unsentIn(context, session, where.websiteId)])
  if (!changes) throw new Refusal('server_away')
  const what = { site, website, changes, unsent }
  const unchanged: Published = { ...what, state: 'unchanged', approval: null, version: null }
  if (!changes.pages.length && !changes.parts.length) return unchanged
  if (dryRun) return { ...what, state: 'dry_run', approval: null, version: null }
  paper.tell([about(nameOf({ site, website })), ...onTheWay([rows(changesRows(changes, words), { head: words.publish.title(website.name, site.name) }), ...unsentSaid(unsent, words, { next: false })])])
  const started = await ask<Started>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/publish', { command: 'publish', params, body: { draft: changes.draft } }).catch((error) => {
    // Somebody else published the same, a moment ago.
    if (error instanceof Refusal && error.reason === 'nothing_changed') return null
    throw error
  })
  if (!started) return unchanged
  return { ...what, ...(await settle(context, session, where, started, { command: 'publish', wait, timeout, open })) }
}

export function show(published: Published, context: Context): Said {
  const { words } = context
  const { state, site, website, changes, unsent } = published
  const name = about(nameOf(published))
  if (state === 'dry_run') return [name, rows(changesRows(changes, words), { head: words.publish.title(website.name, site.name) }), ...unsentSaid(unsent, words, { next: false }), last(faint(words.would.nothing))]
  return [name, ...(state === 'unchanged' ? [done(words.publish.unchanged(website.name)), ...unsentSaid(unsent, words, { next: true })] : settledSaid({ ...published, state }, context))]
}
