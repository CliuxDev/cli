// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { KINDS } from '../content/kinds.ts'
import { command } from '../registry.ts'
import { contentProblem, contentWhy, named } from './shapes.ts'

export const input = z.object({ what: z.array(z.string().min(1)).default([]) })
export const output = z.object({
  site: named,
  website: named,
  entries: z.array(
    z.object({
      kind: z.enum(KINDS),
      id: z.string().nullable(),
      name: z.string(),
      file: z.string(),
      state: z.enum(['here', 'new', 'online', 'only_online', 'both', 'gone']),
      why: contentWhy.nullable(),
      /** From what is on Cliux to what is here; the other way round where only Cliux has something new. */
      patch: z.string(),
    })
  ),
  replace: z.string().nullable(),
  problems: z.array(contentProblem),
})

export const contentDiff = command({
  name: 'content diff',
  places: ['what'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'folder_missing', 'check_failed', 'unsupported_page'],
  examples: ['cliux content diff', 'cliux content diff posts', 'cliux content diff content/products/loaf.json --json'],
  work: () => import('../work/content-diff.ts'),
})
