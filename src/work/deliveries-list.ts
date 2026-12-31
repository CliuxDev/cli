// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Deliveries } from '../api/types.ts'
import { bad, bold, columns, faint } from '../cli/text.ts'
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

export function rowOf({ id, form, to, state, tries, why, at }: z.infer<typeof Delivery>, { words: { deliveries: say }, language }: Context): readonly [string, string] {
  const told = state === 'failed' ? bad(say.failed(tries)) : state === 'sent' ? say.sent : tries ? say.trying(tries) : say.waiting
  return [id, [form.name, `${say.kinds[to.kind as keyof typeof say.kinds] ?? to.kind} ${to.target}`, `${told}${why ? `. ${why.message}` : ''}`, faint(when(at, language))].join('  ')]
}

export function show({ sites, failed }: Listed, context: Context): void {
  const { terminal, words } = context
  const say = words.deliveries
  const some = sites.filter(({ deliveries }) => deliveries.length)
  for (const { site, deliveries, more } of some) {
    terminal.result(`${bold(site.name)}\n${columns(deliveries.map((one) => rowOf(one, context)))}`)
    if (more) terminal.say(say.more)
  }
  for (const { site, message } of failed) terminal.result(`${bold(site.name)}\n  ${bad(message)}`)
  if (!some.length && !failed.length) terminal.say(say.none)
  else if (sites.length > some.length) terminal.say(say.noneIn(sites.length - some.length))
}
