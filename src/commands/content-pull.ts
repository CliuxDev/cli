// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { KINDS } from '../content/kinds.ts'
import { command } from '../registry.ts'
import { contentProblem, contentWhy, named } from './shapes.ts'

export const input = z.object({ kinds: z.array(z.enum(KINDS)).default([]), overwrite: z.boolean().default(false) })
export const output = z.object({
  site: named,
  website: named,
  entries: z.array(z.object({ kind: z.enum(KINDS), id: z.string().nullable(), name: z.string(), file: z.string(), did: z.enum(['written', 'removed', 'kept', 'same', 'conflict']), why: contentWhy.nullable() })),
  /** Kinds this website has in a way the command line cannot work with. */
  without: z.array(z.enum(KINDS)),
  problems: z.array(contentProblem),
})

export const contentPull = command({
  name: 'content pull',
  places: ['kinds'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'check_failed', 'local_changes', 'unsupported_page', 'cannot_write'],
  examples: ['cliux content pull', 'cliux content pull posts products', 'cliux content pull --json'],
  work: () => import('../work/content-pull.ts'),
})
