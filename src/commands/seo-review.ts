// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named, place, several, unanswered } from './shapes.ts'

const Found = z.object({ code: z.string(), message: z.string() })
export const input = z.object({ ...place, ...several })
export const output = z.object({
  websites: z.array(
    z.object({
      site: named,
      website: named,
      /** How many pages were looked at. */
      reviewed: z.number(),
      /** What is true of the whole website. */
      whole: z.array(Found),
      /** The pages with something to put right. */
      pages: z.array(named.extend({ address: z.string(), found: z.array(Found) })),
    })
  ),
  /** Of many: the ones that gave no answer. */
  failed: z.array(unanswered),
})

export const seoReview = command({
  name: 'seo review',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'unsupported_page'],
  examples: ['cliux seo review', 'cliux seo review --all-sites', 'cliux seo review --sites Bakery,Clinic --json'],
  work: () => import('../work/seo-review.ts'),
})
