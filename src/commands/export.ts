// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { KINDS } from '../content/kinds.ts'
import { command } from '../registry.ts'
import { named, place } from './shapes.ts'

export const input = z.object({ folder: z.string().min(1).optional(), ...place })
export const output = z.object({
  folder: z.string(),
  site: named,
  website: named,
  at: z.string(),
  /** `file` is null for a page whose design cannot be written into a file. */
  pages: z.array(named.extend({ address: z.string(), file: z.string().nullable() })),
  code: z.array(z.string()),
  content: z.array(z.object({ kind: z.enum(KINDS), count: z.number() })),
  /** What this website has in a way the command line cannot work with, so it is not in the archive. */
  without: z.array(z.enum(['code', ...KINDS])),
  /** An archive is to be read and kept. Nothing puts it back. */
  restorable: z.literal(false),
})

export const exportSite = command({
  name: 'export',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'not_found', 'folder_not_empty', 'cannot_write', 'unsafe_name'],
  examples: ['cliux export', 'cliux export backup/december', 'cliux export --site "Bakery" --json'],
  work: () => import('../work/export.ts'),
})
