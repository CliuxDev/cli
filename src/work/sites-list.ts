// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SitesPage } from '../api/types.ts'
import { bold, columns, faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/sites-list.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>

/** Every page of the list: an agency with two hundred sites is asked for once. */
export async function run({ search }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  const session = await sessionOf(context)
  const sites: Listed['sites'] = []
  let after: string | undefined
  do {
    const page: SitesPage = await ask<SitesPage>(context, session, 'GET /sites', { command: 'sites list', query: { search, after } })
    sites.push(...page.sites)
    after = page.next ?? undefined
  } while (after)
  return { sites }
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
