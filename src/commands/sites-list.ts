// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ search: z.string().min(1).max(100).optional() })
const Website = z.object({ id: z.string(), name: z.string(), address: z.string().nullable(), published: z.boolean() })
export const output = z.object({
  sites: z.array(z.object({ id: z.string(), name: z.string(), agency: z.string().nullable(), canWrite: z.boolean(), websites: z.array(Website) })),
})

export const sitesList = command({
  name: 'sites list',
  places: ['search'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: [],
  examples: ['cliux sites list', 'cliux sites list bakery --json'],
  work: () => import('../work/sites-list.ts'),
})
