// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, plugin } from './shapes.ts'

export const input = z.object({ agency: plugin.agency })
export const output = z.object({ agencies: z.array(z.object({ agency: named, terms: z.object({ accepted: z.boolean(), page: z.string() }), plugins: z.array(z.object({ slug: z.string(), name: z.string(), state: z.string(), live: z.string().nullable(), latest: z.object({ version: z.string(), state: z.string() }).nullable(), page: z.string() })) })) })

export const pluginsList = command({
  name: 'plugins list',
  input,
  output,
  approval: 1,
  needs: 'plugins',
  refusals: [],
  examples: ['cliux plugins list', 'cliux plugins list --json'],
  work: () => import('../work/plugins-list.ts'),
})
