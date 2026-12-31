// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, place, settled, waiting } from './shapes.ts'

export const input = z.object({ version: z.coerce.number().int().positive(), ...waiting, ...dry, ...place })
export const output = z.object({ to: z.number(), ...settled })

export const rollback = command({
  name: 'rollback',
  places: ['version'],
  input,
  output,
  approval: 4,
  needs: 'write',
  refusals: ['cancelled', 'not_linked', 'project_invalid', 'not_found', 'version_gone', 'plan_required', 'cannot', 'declined', 'not_approved', 'publish_failed', 'wait_timeout'],
  examples: ['cliux rollback 12', 'cliux rollback 12 --wait'],
  work: () => import('../work/rollback.ts'),
})
