// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { found, named, onlineChange, why } from './shapes.ts'

export const input = z.object({
  files: z.array(z.string().min(1)).default([]),
  sites: z.array(z.string().min(1)).default([]),
  deleteModule: z.array(z.string().min(1)).default([]),
  replaceOnline: z.string().regex(/^[0-9a-f]{12}$/).optional(),
  unchecked: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  yes: z.boolean().default(false),
})
export const output = z.object({
  state: z.enum(['dry_run', 'sent', 'stopped']),
  websites: z.array(
    z.object({
      site: named,
      website: named,
      /** Sent, or what would be. */
      files: z.array(z.object({ file: z.string(), what: z.enum(['changed', 'new', 'deleted']), added: z.number(), removed: z.number() })),
      /** Changed on Cliux and not here: nothing to send, and `code pull` brings them. */
      behind: z.array(z.string()),
      blocked: z.array(z.object({ file: z.string(), why, changed: onlineChange.nullable() })),
      same: z.number(),
    })
  ),
  /** Of `--sites`: the ids of the websites that were not reached. */
  left: z.array(z.string()),
  /** What `--replace-online` takes to send the blocked files all the same. */
  replace: z.string().nullable(),
  problems: z.array(found),
})

export const codePush = command({
  name: 'code push',
  places: ['files'],
  input,
  output,
  approval: 2,
  needs: 'write',
  refusals: ['cancelled', 'not_linked', 'project_invalid', 'not_found', 'folder_missing', 'site_unconfirmed', 'read_only', 'place_closed', 'check_failed', 'changed_online', 'older_commit', 'history_needed', 'module_in_use', 'too_large', 'unsafe_name', 'unsupported_page', 'stopped_at', 'cannot', 'cannot_write'],
  examples: ['cliux code push', 'cliux code push code/pages/about.js --yes', 'cliux code push code/public/prices.js --sites Bakery,Clinic', 'cliux code push --dry-run --json'],
  work: () => import('../work/code-push.ts'),
})
