// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { finding, named, plugin } from './shapes.ts'

export const input = z.object({ ...plugin })
export const output = z.object({
  agency: named,
  slug: z.string(),
  name: z.string(),
  state: z.string(),
  stopped: z.string().nullable(),
  live: z.string().nullable(),
  page: z.string(),
  versions: z.array(z.object({ version: z.string(), state: z.string(), uploadedAt: z.string(), note: z.string().nullable(), warnings: z.array(finding), triedOn: z.array(named), page: z.string() })),
  listing: z.object({ missing: z.array(z.string()), page: z.string() }),
  waiting: z.array(z.object({ id: z.string(), command: z.string(), approveAt: z.string(), until: z.string() })),
})

export const pluginsStatus = command({
  name: 'plugins status',
  input,
  output,
  approval: 1,
  needs: 'plugins',
  refusals: ['manifest_invalid', 'not_found'],
  examples: ['cliux plugins status', 'cliux plugins status --slug price-list --json'],
  work: () => import('../work/plugins-status.ts'),
})
