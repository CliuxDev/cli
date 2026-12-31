// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { found } from './shapes.ts'

export type Found = z.infer<typeof found>

export const input = z.object({ folder: z.string().min(1).default('.') })
export const output = z.object({ clean: z.boolean(), files: z.number(), errors: z.array(found), warnings: z.array(found), elements: z.boolean() })

export const codeCheck = command({
  name: 'code check',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'folder_missing', 'check_failed'],
  examples: ['cliux code check', 'cliux code check client-site --json'],
  work: () => import('../work/code-check.ts'),
})
