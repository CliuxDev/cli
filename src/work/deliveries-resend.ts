// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Deliveries, Resent } from '../api/types.ts'
import { about, beside, done, onTheWay, rows, text, title, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/deliveries-resend.ts'
import { upTo } from '../project/many.ts'
import { couldBeSure, siteOf, sure } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { rowOf } from './deliveries-list.ts'

type Done = z.infer<typeof Output>
const COMMAND = 'deliveries resend'
/** How many one request takes, and how many failed ones are looked through. */
const AT_ONCE = 50
const MOST = 1000

/** Sends again what did not get through. What a receiver has already is never sent to it a second time from here. */
export async function run({ deliveries: typed, allFailed, form, site: siteNamed, dryRun, yes }: z.infer<typeof Input>, context: Context): Promise<Done> {
  const { usage } = context.words
  if (allFailed && typed.length) throw new Refusal('usage', { what: usage.notTogether('--all-failed', typed[0]!) })
  if (!allFailed && !typed.length) throw new Refusal('usage', { what: usage.missing('--all-failed') }, { next: 'cliux deliveries list --state failed' })
  if (form && typed.length) throw new Refusal('usage', { what: usage.notTogether('--form', typed[0]!) })
  const session = await sessionOf(context)
  const siteId = await siteOf(context, session, siteNamed, COMMAND)
  const { first, all: failed } = await upTo(MOST, (after) => ask<Deliveries>(context, session, 'GET /sites/[siteId]/deliveries', { command: COMMAND, params: { siteId }, query: { form, state: 'failed', after } }), ({ deliveries }) => deliveries)
  const { site } = first
  const ids = allFailed ? failed.map(({ id }) => id) : [...new Set(typed)]
  const known = failed.filter(({ id }) => ids.includes(id))
  const told = (results: Resent['results']): Done['results'] =>
    results.map(({ id, outcome }) => {
      const one = known.find((each) => each.id === id)
      return { id, form: one?.form ?? null, target: one?.to.target ?? null, outcome }
    })
  if (dryRun && known.length) couldBeSure(context, session, site)
  if (dryRun || !ids.length) return { state: dryRun ? 'dry_run' : 'done', site, results: told(ids.map((id) => ({ id, outcome: known.some((one) => one.id === id) ? 'again' : 'not_failed' }))) }

  if (known.length) context.paper.tell(onTheWay([title(site.name), rows(known.map((one) => rowOf(one, context)))]))
  await sure(context, session, site, { yes, question: context.words.deliveries.question(ids.length) })
  const results: Resent['results'] = []
  for (let from = 0; from < ids.length; from += AT_ONCE) results.push(...(await ask<Resent>(context, session, 'POST /sites/[siteId]/deliveries/resend', { command: COMMAND, params: { siteId }, body: { deliveries: ids.slice(from, from + AT_ONCE) } })).results)
  return { state: 'done', site, results: told(results) }
}

export function show({ state, site, results }: Done, { words: { deliveries: say } }: Context): Said {
  if (!results.length) return [about(site.name), beside(say.noneFailed)]
  const again = results.filter(({ outcome }) => outcome === 'again')
  const left = results.filter(({ outcome }) => outcome !== 'again')
  return [
    about(site.name),
    state === 'dry_run' && again.length > 0 && rows(again.map(({ id, form, target }) => [id, [form?.name, target].filter(Boolean).join('  '), 'waits'] as const)),
    state === 'dry_run' ? again.length > 0 && text(say.wouldGo(again.length)) : done(say.again(again.length)),
    left.length > 0 && rows(left.map(({ id, outcome }) => [id, outcome === 'not_found' ? say.notHere : say.notFailed, 'off'] as const), { to: 'say' }),
  ]
}
