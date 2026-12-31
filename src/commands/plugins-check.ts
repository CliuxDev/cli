// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { finding } from './shapes.ts'

export const checked = z.object({
  taken: z.boolean(),
  slug: z.string().nullable(),
  name: z.string().nullable(),
  version: z.string().nullable(),
  files: z.number(),
  bytes: z.number(),
  errors: z.array(finding),
  warnings: z.array(finding),
  /** What the upload does not look at, and a visitor will. */
  notes: z.array(finding),
  leftOut: z.array(z.string()),
})
export type Checked = z.infer<typeof checked>
export type Finding = z.infer<typeof finding>

/** What the upload compares a version with, for whoever knows it. */
export const against = {
  slug: z.string().min(1).optional(),
  after: z.string().regex(/^\d+\.\d+\.\d+$/).optional(),
}

export const input = z.object({ folder: z.string().min(1).default('.'), ...against })

export const pluginsCheck = command({
  name: 'plugins check',
  places: ['folder'],
  input,
  output: checked,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'folder_missing', 'check_failed', 'check_unavailable'],
  examples: ['cliux plugins check', 'cliux plugins check price-list --after 1.0.0'],
  work: () => import('../work/plugins-check.ts'),
})
