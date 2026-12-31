// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, moved, plugin, pluginVersion } from './shapes.ts'

export const input = z.object({ version: pluginVersion.optional(), ...dry, yes: z.boolean().default(false), ...plugin })
export const output = moved

export const pluginsSubmit = command({
  name: 'plugins submit',
  places: ['version'],
  input,
  output,
  approval: 2,
  needs: 'plugins',
  refusals: ['read_only', 'cancelled', 'manifest_invalid', 'not_found', 'terms_needed', 'listing_incomplete', 'cannot'],
  examples: ['cliux plugins submit', 'cliux plugins submit 1.2.0 --yes'],
  work: () => import('../work/plugins-submit.ts'),
})
