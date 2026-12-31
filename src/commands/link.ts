// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, place } from './shapes.ts'

export const input = z.object(place)
export const output = z.object({ site: named, website: named, canWrite: z.boolean(), file: z.string() })

export const link = command({
  name: 'link',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['cancelled', 'linked_elsewhere', 'project_invalid', 'cannot_write'],
  examples: ['cliux link', 'cliux link --site "Bakery" --website "Main website"'],
  work: () => import('../work/link.ts'),
})
