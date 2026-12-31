// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named } from './shapes.ts'

export const input = z.object({
  change: z.string().min(1).max(64),
  allowLive: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  yes: z.boolean().default(false),
  site: z.string().min(1).max(200).optional(),
})
export const output = z.object({
  state: z.enum(['dry_run', 'undone', 'stopped']),
  site: named,
  what: z.string(),
  about: z.string().nullable(),
  /** How many things went back, or would. */
  back: z.number(),
  /** How many are left as they are: they were changed after it. */
  left: z.number(),
  /** Those things by name, the first 20: what each says now, and what it was. */
  lines: z.array(z.object({ name: z.string(), was: z.string().nullable(), now: z.string().nullable() })),
  /** It takes effect without a publish. */
  seenAtOnce: z.boolean(),
})

export const changesUndo = command({
  name: 'changes undo',
  places: ['change'],
  input,
  output,
  approval: 3,
  needs: 'write',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'already_undone', 'changed_since', 'cannot', 'live_change', 'site_unconfirmed'],
  examples: ['cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11', 'cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11 --dry-run', 'cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11 --yes --allow-live'],
  work: () => import('../work/changes-undo.ts'),
})
