// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { dry, finding, named, plugin } from './shapes.ts'

export const input = z.object({ source: z.string().min(1).default('.'), ...dry, ...plugin })
export const output = z.object({
  /** Null when it was stopped here, before Cliux was asked. */
  agency: named.nullable(),
  slug: z.string(),
  /** Null when it was not taken. */
  version: z.string().nullable(),
  state: z.string().nullable(),
  url: z.string().nullable(),
  errors: z.array(finding),
  warnings: z.array(finding),
  /** Beside the warnings: what the reviewer is told, and what a visitor would notice. */
  notes: z.array(finding),
  leftOut: z.array(z.string()),
  /** What is missing on the page of the plugin before a version can be sent for review. Null when nothing was uploaded. */
  listing: z.object({ missing: z.array(z.string()), url: z.string() }).nullable(),
})

export const pluginsUpload = command({
  name: 'plugins upload',
  places: ['source'],
  input,
  output,
  approval: 1,
  needs: 'plugins',
  refusals: ['read_only', 'folder_missing', 'manifest_invalid', 'check_failed', 'check_unavailable', 'not_found', 'terms_needed', 'upload_refused', 'cannot'],
  examples: ['cliux plugins upload', 'cliux plugins upload price-list-1.2.0.zip'],
  work: () => import('../work/plugins-upload.ts'),
})
