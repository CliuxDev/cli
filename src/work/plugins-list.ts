// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Plugins } from '../api/types.ts'
import { bad, bold, columns } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-list.ts'
import { agencies } from '../plugin/here.ts'
import { stateSaid } from '../plugin/states.ts'
import { called } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>

export async function run({ agency }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  const session = await sessionOf(context)
  const all = await agencies(context, session, 'plugins list')
  const listed: Listed = { agencies: [] }
  for (const { id } of agency ? [called(context, all, agency, '--agency', 'cliux whoami')] : all) {
    listed.agencies.push(await ask<Plugins>(context, session, 'GET /agencies/[agencyId]/plugins', { command: 'plugins list', params: { agencyId: id } }))
  }
  return listed
}

export function show({ agencies: all }: Listed, { terminal, words }: Context): void {
  const say = words.plugins
  for (const { agency, terms, plugins } of all) {
    terminal.result(
      [
        bold(agency.name),
        ...(terms.accepted ? [] : [`  ${bad(say.termsWait(terms.page))}`]),
        plugins.length
          ? columns(plugins.map(({ slug, name, state, live, latest }) => [slug, [name, stateSaid(words, 'plugin', state), live && say.liveIs(live), latest && latest.version !== live && `${latest.version} ${stateSaid(words, 'version', latest.state)}`].filter(Boolean).join(', ')] as const))
          : `  ${say.none}`,
      ].join('\n')
    )
  }
}
