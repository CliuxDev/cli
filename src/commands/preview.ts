// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, place } from './shapes.ts'

export const input = z.object({ page: z.string().min(1).max(200).optional(), days: z.coerce.number().int().min(1).max(90).default(7), yes: z.boolean().default(false), ...place })
export const output = z.object({ url: z.string(), page: named, until: z.string() })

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
