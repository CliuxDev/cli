// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { beside, rows, type Said } from '../cli/blocks.ts'
import { bold, faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/sites-list.ts'
import { allSites } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof Output>

export async function run({ search }: z.infer<typeof Input>, context: Context): Promise<Listed> {
  return { sites: await allSites(context, await sessionOf(context), 'sites list', search) }
}

export const show = ({ sites }: Listed, { words: { sites: say } }: Context): Said =>
  sites.length
    ? sites.map((site) =>
        rows(site.websites.map(({ name, published, address }) => [name, published ? (address ?? '') : say.notPublished, published ? 'on' : 'off'] as const), {
          head: `${bold(site.name)}  ${faint([site.agency, site.canWrite ? null : say.readOnly, site.id].filter(Boolean).join(', '))}`,
        })
      )
    : [beside(say.none)]
