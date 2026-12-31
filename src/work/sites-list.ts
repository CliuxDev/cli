// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { bold, columns, faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/sites-list.ts'
import { allSites } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>

export async function run({ search }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  return { sites: await allSites(context, await sessionOf(context), 'sites list', search) }
}

export function show({ sites }: Listed, { terminal, words }: Context): void {
  if (!sites.length) return terminal.say(words.sites.none)
  terminal.result(
    sites
      .map((site) => {
        const head = `${bold(site.name)}  ${faint([site.agency, site.canWrite ? null : words.sites.readOnly, site.id].filter(Boolean).join(', '))}`
        return [head, ...(site.websites.length ? [columns(site.websites.map((one) => [one.name, one.published ? (one.address ?? '') : words.sites.notPublished] as const))] : [])].join('\n')
      })
      .join('\n')
  )
}
