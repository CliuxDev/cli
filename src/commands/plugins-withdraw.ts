// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, moved, plugin, pluginVersion } from './shapes.ts'

export const input = z.object({ version: pluginVersion.optional(), ...dry, yes: z.boolean().default(false), ...plugin })
export const output = moved

export const pluginsWithdraw = command({
  name: 'plugins withdraw',
  places: ['version'],
  input,
  output,
  approval: 2,
  needs: 'plugins',
  refusals: ['read_only', 'cancelled', 'manifest_invalid', 'not_found', 'cannot'],
  examples: ['cliux plugins withdraw', 'cliux plugins withdraw 1.2.0 --yes'],
  work: () => import('../work/plugins-withdraw.ts'),
})
