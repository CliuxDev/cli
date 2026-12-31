// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'

/** The two flags that name a website in place of the folder a command is run in. */
export const place = { site: z.string().min(1).max(200).optional(), website: z.string().min(1).max(200).optional() }
export const named = z.object({ id: z.string(), name: z.string() })
export const Changes = z.object({
  first: z.boolean(),
  pages: z.array(z.object({ id: z.string(), name: z.string(), what: z.enum(['new', 'changed', 'removed']) })),
  parts: z.array(z.string()),
})
/** For a command that a person has to let happen. */
export const waiting = {
  wait: z.boolean().default(false),
  timeout: z.coerce.number().int().min(1).max(1440).default(10),
  open: z.boolean().default(false),
}
export const settled = {
  state: z.enum(['dry_run', 'waiting', 'running', 'live']),
  approval: z.object({ id: z.string(), approveAt: z.string(), until: z.string() }).nullable(),
  version: z.number().nullable(),
}
