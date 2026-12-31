// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, named, plugin, pluginVersion, settled, waiting } from './shapes.ts'

export const input = z.object({ version: pluginVersion.optional(), ...waiting, ...dry, ...plugin })
export const output = z.object({ agency: named, slug: z.string(), version: z.string(), state: z.enum(['dry_run', 'waiting', 'live']), approval: settled.approval })

export const pluginsPublish = command({
  name: 'plugins publish',
  places: ['version'],
  input,
  output,
  approval: 4,
  needs: 'plugins',
  refusals: ['read_only', 'cancelled', 'manifest_invalid', 'not_found', 'not_approved_yet', 'cannot', 'declined', 'not_approved', 'publish_failed', 'wait_timeout'],
  examples: ['cliux plugins publish', 'cliux plugins publish 1.2.0 --wait'],
  work: () => import('../work/plugins-publish.ts'),
})
