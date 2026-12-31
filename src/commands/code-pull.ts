// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, onlineChange, why } from './shapes.ts'

export const input = z.object({ overwrite: z.boolean().default(false) })
export const output = z.object({
  site: named,
  website: named,
  files: z.array(z.object({ file: z.string(), did: z.enum(['written', 'removed', 'kept', 'same', 'conflict']), was: z.string().nullable(), why: why.nullable(), changed: onlineChange.nullable() })),
  /** Pages that have no code yet, by the file it would be in. */
  empty: z.array(z.object({ file: z.string(), page: z.string() })),
  /** Whether `code check` knows the names of the elements now. */
  elements: z.boolean(),
})

export const codePull = command({
  name: 'code pull',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'local_changes', 'unsafe_name', 'unsupported_page', 'cannot_write'],
  examples: ['cliux code pull', 'cliux code pull --json'],
  work: () => import('../work/code-pull.ts'),
})
