// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { place } from './shapes.ts'

export const input = z.object(place)
export const output = z.object({
  versions: z.array(
    z.object({
      version: z.number(),
      at: z.string(),
      what: z.enum(['publish', 'rollback', 'unpublish']),
      result: z.enum(['live', 'failed', 'running']),
      why: z.object({ code: z.string(), message: z.string() }).nullable(),
      /** What visitors see now. */
      current: z.boolean(),
    })
  ),
})

export const versionsList = command({
  name: 'versions list',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found'],
  examples: ['cliux versions list'],
  work: () => import('../work/versions-list.ts'),
})
