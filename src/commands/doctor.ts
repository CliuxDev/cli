// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({})
export const output = z.object({ healthy: z.boolean(), checks: z.array(z.object({ name: z.string(), ok: z.boolean(), found: z.string() })) })

export const doctor = command({
  name: 'doctor',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['not_healthy'],
  examples: ['cliux doctor'],
  work: () => import('../work/doctor.ts'),
})
