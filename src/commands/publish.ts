// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { Changes, named, place, settled, waiting } from './shapes.ts'

export const input = z.object({ ...waiting, dryRun: z.boolean().default(false), ...place })
export const output = z.object({ site: named, website: named.extend({ address: z.string().nullable() }), changes: Changes, ...settled, state: z.enum([...settled.state.options, 'unchanged']) })

export const publish = command({
  name: 'publish',
  input,
  output,
  approval: 4,
  needs: 'write',
  refusals: ['cancelled', 'not_linked', 'project_invalid', 'not_found', 'draft_changed', 'plan_required', 'cannot', 'declined', 'not_approved', 'publish_failed', 'wait_timeout'],
  examples: ['cliux publish', 'cliux publish --wait', 'cliux publish --dry-run --json'],
  work: () => import('../work/publish.ts'),
})
