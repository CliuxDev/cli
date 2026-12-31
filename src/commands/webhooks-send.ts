// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ url: z.string().min(1), body: z.string().min(1).optional(), dryRun: z.boolean().default(false) })
export const output = z.object({ url: z.string(), sent: z.boolean(), status: z.number().nullable(), milliseconds: z.number().nullable(), headers: z.record(z.string(), z.string()), body: z.unknown() })

export const webhooksSend = command({
  name: 'webhooks send',
  places: ['url'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'not_local', 'no_answer', 'receiver_refused'],
  examples: ['CLIUX_WEBHOOK_SECRET=... cliux webhooks send http://localhost:3000/hook', 'cliux webhooks send http://localhost:3000/hook --body answers.json --dry-run'],
  work: () => import('../work/webhooks-send.ts'),
})
