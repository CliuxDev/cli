// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named } from './shapes.ts'

export const input = z.object({ limit: z.coerce.number().int().min(1).max(1000).default(50), site: z.string().min(1).max(200).optional() })
export const output = z.object({
  site: named,
  /** The newest first, of the last thirty days. */
  changes: z.array(
    z.object({
      id: z.string(),
      what: z.string(),
      about: z.string().nullable(),
      command: z.string(),
      mine: z.boolean(),
      /** Your computer or key it came from. Nobody else's is named. */
      from: z.string().nullable(),
      at: z.string(),
      until: z.string(),
      takenBackAt: z.string().nullable(),
      seenAtOnce: z.boolean(),
    })
  ),
  more: z.boolean(),
})

export const changesList = command({
  name: 'changes list',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid'],
  examples: ['cliux changes list', 'cliux changes list --site "Bakery" --json'],
  work: () => import('../work/changes-list.ts'),
})
