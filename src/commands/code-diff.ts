// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, onlineChange, why } from './shapes.ts'

export const input = z.object({ files: z.array(z.string().min(1)).default([]) })
export const output = z.object({
  site: named,
  website: named,
  files: z.array(
    z.object({
      file: z.string(),
      state: z.enum(['here', 'new', 'online', 'only_online', 'both', 'gone', 'no_page']),
      why: why.nullable(),
      changed: onlineChange.nullable(),
      /** From what is on Cliux to what is here; the other way round where only Cliux has something new. */
      patch: z.string(),
    })
  ),
  replace: z.string().nullable(),
})

export const codeDiff = command({
  name: 'code diff',
  places: ['files'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'unsafe_name', 'unsupported_page'],
  examples: ['cliux code diff', 'cliux code diff code/pages/about.js', 'cliux code diff --json'],
  work: () => import('../work/code-diff.ts'),
})
