// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ signature: z.string().min(1), body: z.string().min(1).default('-'), tolerance: z.coerce.number().int().min(0).default(300) })
export const output = z.object({ valid: z.boolean(), why: z.enum(['valid', 'not_a_signature', 'other_secret_or_body', 'too_old', 'from_the_future']), ageSeconds: z.number().nullable() })

export const webhooksVerify = command({
  name: 'webhooks verify',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'signature_mismatch'],
  examples: ['CLIUX_WEBHOOK_SECRET=... cliux webhooks verify --signature "t=1767200000,v1=..." --body body.json'],
  work: () => import('../work/webhooks-verify.ts'),
})
