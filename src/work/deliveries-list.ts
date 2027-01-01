// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Deliveries } from '../api/types.ts'
import { beside, last, rows, title, type Row, type Said } from '../cli/blocks.ts'
import { bad, faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { Delivery, input as Input, output as Output } from '../commands/deliveries-list.ts'
import { askEach, manyOf, upTo } from '../project/many.ts'
import { siteOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>
const COMMAND = 'deliveries list'

export async function run({ form, state, limit, ...given }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  const session = await sessionOf(context)
  const listOf = async (siteId: string) => {
    const { first, all, more } = await upTo(limit, (after) => ask<Deliveries>(context, session, 'GET /sites/[siteId]/deliveries', { command: COMMAND, params: { siteId }, query: { form, state, after } }), ({ deliveries }) => deliveries)
    return { site: first.site, deliveries: all, more }
  }
  const many = await manyOf(context, session, given, COMMAND)
  if (!many) return { sites: [await listOf(await siteOf(context, session, given.site, COMMAND))], failed: [] }
  // A form is of a site, whichever of its websites it is on.
  const once = many.filter(({ site }, i) => many.findIndex((other) => other.site.id === site.id) === i)
  const { told, failed } = await askEach(context, once, ({ site }) => listOf(site.id))
  return { sites: told, failed: failed.map(({ site, reason, message }) => ({ site, reason, message })) }
}

export function rowOf({ id, form, to, state, tries, why, at }: z.infer<typeof Delivery>, { words: { deliveries: say }, language }: Context): Row {
  const told = state === 'failed' ? bad(say.failed(tries)) : state === 'sent' ? say.sent : tries ? say.trying(tries) : say.waiting
  return [id, [form.name, `${say.kinds[to.kind as keyof typeof say.kinds] ?? to.kind} ${to.target}`, `${told}${why ? `. ${why.message}` : ''}`, faint(when(at, language))].join('  '), state === 'failed' ? 'bad' : state === 'sent' ? 'good' : 'waits']
}

export function show({ sites, failed }: Listed, context: Context): Said {
  const say = context.words.deliveries
  const some = sites.filter(({ deliveries }) => deliveries.length)
  const alone = sites.length + failed.length === 1
  return [
    ...some.flatMap(({ site, deliveries, more }) => [alone && title(site.name), rows(deliveries.map((one) => rowOf(one, context)), alone ? {} : { head: site.name }), more && last(say.more)]),
    ...failed.map(({ site, message }) => rows([[bad(message), '', 'bad']], { head: site.name })),
    !some.length && !failed.length ? beside(say.none) : sites.length > some.length && beside(say.noneIn(sites.length - some.length)),
  ]
}
