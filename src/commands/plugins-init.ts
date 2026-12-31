// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const KINDS = ['widget', 'console', 'both'] as const

export const input = z.object({
  folder: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(60).optional(),
  kind: z.enum(KINDS).optional(),
})
export const output = z.object({ folder: z.string(), slug: z.string(), name: z.string(), kind: z.enum(KINDS), files: z.array(z.string()) })

export const pluginsInit = command({
  name: 'plugins init',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'cancelled', 'folder_not_empty', 'cannot_write'],
  examples: ['cliux plugins init', 'cliux plugins init price-list --name "Price list" --kind both'],
  work: () => import('../work/plugins-init.ts'),
})
