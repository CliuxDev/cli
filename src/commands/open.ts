// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { place } from './shapes.ts'

export const input = z.object({ what: z.enum(['console', 'editor', 'site']).default('console'), ...place })
export const output = z.object({ url: z.string() })

export const open = command({
  name: 'open',
  places: ['what'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'not_published'],
  examples: ['cliux open', 'cliux open editor'],
  work: () => import('../work/open.ts'),
})
