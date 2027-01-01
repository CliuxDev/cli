// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Me } from '../api/types.ts'
import { facts, type Said } from '../cli/blocks.ts'
import { dayOf } from '../cli/when.ts'
import type { output as Output } from '../commands/whoami.ts'
import type { Context } from '../registry.ts'

type Who = z.infer<typeof Output>

export async function run(_input: object, context: Context): Promise<Who> {
  const session = await sessionOf(context)
  return { ...(await ask<Me>(context, session, 'GET /me', { command: 'whoami' })), profile: session.profile }
}

export function show(who: Who, { words: { whoami: say } }: Context): Said {
  const may = [say.reads, who.canWrite && say.writes, who.mayPublish && say.publishes].filter(Boolean).join(', ')
  return [
    facts(
      [
        [say.account, who.email],
        [who.signedInWith === 'key' ? say.key : say.computer, who.name],
        ...(who.profile && who.profile !== who.email ? [[say.profile, who.profile] as const] : []),
        [say.may, may],
        [say.until, say.day(dayOf(who.endsAt))],
        [say.sites, who.sites.map((one) => one.name).join(', ') || say.none],
        [say.agencies, who.agencies.map((one) => `${one.name} (${[one.allSites && say.allSites, one.plugins && say.itsPlugins].filter(Boolean).join(', ')})`).join(', ') || say.none],
      ],
      { indent: 0 }
    ),
  ]
}
