// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { KINDS, SENT_KINDS } from '../content/kinds.ts'
import { command } from '../registry.ts'
import { contentProblem, contentWhy, named, settled, waiting } from './shapes.ts'

export const input = z.object({
  what: z.array(z.string().min(1)).default([]),
  replaceOnline: z.string().regex(/^[0-9a-f]{12}$/).optional(),
  allowLive: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  yes: z.boolean().default(false),
  ...waiting,
})
const entry = { kind: z.enum(SENT_KINDS), id: z.string().nullable(), name: z.string(), file: z.string() }
export const output = z.object({
  /** `waiting`: a person has to approve some of it. `live`: they did. */
  state: z.enum(['dry_run', 'stopped', 'sent', 'waiting', 'live']),
  site: named,
  /** Not published: nobody sees any of it yet, whatever `when` says. */
  website: named.extend({ published: z.boolean() }),
  entries: z.array(
    z.object({
      ...entry,
      what: z.enum(['changed', 'new']),
      /** When visitors see it: at once, with the next publish, once it is approved, or not before it is published on Cliux. */
      when: z.enum(['now', 'publish', 'approval', 'draft']),
      did: z.enum(['sent', 'waits', 'not_sent']),
    })
  ),
  /** What Cliux did not take, with its own sentence. */
  refused: z.array(z.object({ ...entry, code: z.string(), message: z.string(), field: z.string().nullable() })),
  /** Changed on Cliux and not here: nothing to send, and `content pull` brings them. */
  behind: z.array(z.string()),
  blocked: z.array(z.object({ ...entry, why: contentWhy })),
  same: z.number(),
  approvals: z.array(settled.approval.unwrap()),
  /** What `--replace-online` takes to send the blocked entries all the same. */
  replace: z.string().nullable(),
  /** Files under `content/` that are of no kind. */
  ignored: z.array(z.string()),
  without: z.array(z.enum(KINDS)),
  problems: z.array(contentProblem),
})

export const contentPush = command({
  name: 'content push',
  places: ['what'],
  input,
  output,
  approval: 4,
  needs: 'write',
  refusals: ['cancelled', 'not_linked', 'project_invalid', 'not_found', 'folder_missing', 'site_unconfirmed', 'read_only', 'place_closed', 'check_failed', 'changed_online', 'older_commit', 'history_needed', 'live_change', 'partly_sent', 'too_large', 'unsupported_page', 'declined', 'not_approved', 'publish_failed', 'wait_timeout', 'cannot', 'cannot_write'],
  examples: ['cliux content push', 'cliux content push posts --yes', 'cliux content push content/products/loaf.json --allow-live', 'cliux content push --dry-run --json'],
  work: () => import('../work/content-push.ts'),
})
