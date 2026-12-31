// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, plugin } from './shapes.ts'

export const input = z.object({ folder: z.string().min(1).default('.'), slug: plugin.slug, name: z.string().trim().min(1).max(60).optional(), agency: plugin.agency })
export const output = z.object({ agency: named, slug: z.string(), name: z.string(), page: z.string() })

export const pluginsCreate = command({
  name: 'plugins create',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'plugins',
  refusals: ['read_only', 'folder_missing', 'manifest_invalid', 'terms_needed', 'slug_taken', 'cannot'],
  examples: ['cliux plugins create', 'cliux plugins create --slug price-list --name "Price list"'],
  work: () => import('../work/plugins-create.ts'),
})
