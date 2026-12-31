// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Versions } from '../api/types.ts'
import { bad, bold, columns, faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/versions-list.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>

export async function run(named: z.infer<typeof Input>, context: Context): Promise<Listed> {
  const session = await sessionOf(context)
  const { siteId, websiteId } = await whereOf(context, session, named, 'versions list')
  return ask<Versions>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/versions', { command: 'versions list', params: { siteId, websiteId } })
}

export function show({ versions }: Listed, { terminal, words, language }: Context): void {
  const { versions: say } = words
  if (!versions.length) return terminal.say(say.none)
  terminal.result(
    columns(
      versions.map(({ version, at, what, result, why, current }) => {
        const told = current ? bold(say.current) : result === 'running' ? say.running : result === 'failed' ? bad(say.failed(why?.message ?? '')) : ''
        return [String(version), [when(at, language), say.what[what], told].filter(Boolean).join(faint('  '))] as const
      }),
      0
    )
  )
}
