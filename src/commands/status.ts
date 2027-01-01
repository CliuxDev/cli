// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { Changes, named, place, several, unanswered } from './shapes.ts'

export const input = z.object({ ...place, ...several })
export const Status = z.object({
  site: named,
  website: named.extend({ published: z.boolean(), address: z.string().nullable() }),
  lastPublishedAt: z.string().nullable(),
  publishingNow: z.boolean(),
  /** Null when Cliux could not tell now. */
  changes: Changes.nullable(),
  brokenCode: z.array(z.object({ file: z.string(), line: z.number() })),
  domains: z.array(z.object({ domain: z.string(), main: z.boolean(), state: z.string() })),
  waiting: z.array(z.object({ id: z.string(), command: z.string(), url: z.string(), until: z.string() })),
  links: z.object({ console: z.string(), editor: z.string().nullable() }),
})
export const output = z.object({
  websites: z.array(Status),
  /** Of many: the ones that gave no answer. */
  failed: z.array(unanswered),
  /** Files of this folder that were changed and not sent to Cliux: none of what is said above is about them. Only of one website, in its folder, and never in a build. */
  unsent: z.array(z.string()),
})

export const status = command({
  name: 'status',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found'],
  examples: ['cliux status', 'cliux status --all-sites', 'cliux status --sites Bakery,Clinic', 'cliux status --site "Bakery" --json'],
  work: () => import('../work/status.ts'),
})
