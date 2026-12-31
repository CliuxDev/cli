// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named } from './shapes.ts'

export const input = z.object({
  deliveries: z.array(z.string().min(1).max(64)).default([]),
  allFailed: z.boolean().default(false),
  form: z.string().min(1).max(200).optional(),
  site: z.string().min(1).max(200).optional(),
  dryRun: z.boolean().default(false),
  yes: z.boolean().default(false),
})
export const output = z.object({
  state: z.enum(['dry_run', 'done']),
  site: named,
  /** `not_failed`: it is sent already, or is still being tried. */
  results: z.array(z.object({ id: z.string(), form: named.nullable(), target: z.string().nullable(), outcome: z.enum(['again', 'not_failed', 'not_found']) })),
})

export const deliveriesResend = command({
  name: 'deliveries resend',
  places: ['deliveries'],
  input,
  output,
  approval: 2,
  needs: 'write',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'site_unconfirmed'],
  examples: ['cliux deliveries resend 0b7c1f52-5a35-4a0e-9d0c-3f1d7f1f7a10', 'cliux deliveries resend --all-failed --form Contact', 'cliux deliveries resend --all-failed --dry-run'],
  work: () => import('../work/deliveries-resend.ts'),
})
