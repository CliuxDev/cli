// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, named, place } from './shapes.ts'

export const input = z.object({ page: z.string().min(1).max(200).optional(), days: z.coerce.number().int().min(1).max(90).default(7), ...dry, yes: z.boolean().default(false), ...place })
/** The link, the page it opens at and until when; null each where none was made. */
export const output = z.object({ state: z.enum(['dry_run', 'done']), site: named, website: named, url: z.string().nullable(), page: named.nullable(), until: z.string().nullable() })

export const preview = command({
  name: 'preview',
  places: ['page'],
  short: { yes: 'y' },
  input,
  output,
  approval: 2,
  needs: 'write',
  refusals: ['cancelled', 'not_linked', 'project_invalid', 'site_unconfirmed', 'not_found'],
  examples: ['cliux preview', 'cliux preview about --days 30 --yes'],
  work: () => import('../work/preview.ts'),
})
