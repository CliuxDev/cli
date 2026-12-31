// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, several } from './shapes.ts'

export const STATES = ['waiting', 'sent', 'failed'] as const
export const Delivery = z.object({
  id: z.string(),
  form: named,
  /** `target` is the address without its key. */
  to: z.object({ kind: z.string(), target: z.string(), on: z.boolean() }),
  state: z.enum(STATES),
  tries: z.number(),
  /** The number the receiver answered with. */
  answered: z.number().nullable(),
  why: z.object({ code: z.string(), message: z.string() }).nullable(),
  at: z.string(),
  sentAt: z.string().nullable(),
})
export const input = z.object({
  form: z.string().min(1).max(200).optional(),
  state: z.enum(STATES).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(50),
  site: z.string().min(1).max(200).optional(),
  ...several,
})
export const output = z.object({
  /** The newest first. `more`: there are others, before these. */
  sites: z.array(z.object({ site: named, deliveries: z.array(Delivery), more: z.boolean() })),
  /** Of many: the ones that gave no answer. */
  failed: z.array(z.object({ site: named, reason: z.string(), message: z.string() })),
})

export const deliveriesList = command({
  name: 'deliveries list',
  places: ['form'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found'],
  examples: ['cliux deliveries list', 'cliux deliveries list Contact --state failed', 'cliux deliveries list --all-sites --state failed --json'],
  work: () => import('../work/deliveries-list.ts'),
})
