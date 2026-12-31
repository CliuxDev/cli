// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, named, place, plugin, pluginVersion } from './shapes.ts'

export const input = z.object({ version: pluginVersion.optional(), site: place.site, remove: z.boolean().default(false), ...dry, yes: z.boolean().default(false), ...plugin })
export const output = z.object({ state: z.enum(['dry_run', 'done']), agency: named, slug: z.string(), version: z.string(), site: named, on: z.boolean(), url: z.string() })

export const pluginsTest = command({
  name: 'plugins test',
  places: ['version'],
  input,
  output,
  approval: 2,
  needs: 'plugins',
  refusals: ['read_only', 'cancelled', 'manifest_invalid', 'project_invalid', 'not_found', 'site_unconfirmed', 'not_your_site', 'cannot'],
  examples: ['cliux plugins test --site "Our demo"', 'cliux plugins test 1.2.0 --site "Our demo" --yes', 'cliux plugins test --site "Our demo" --remove'],
  work: () => import('../work/plugins-test.ts'),
})
