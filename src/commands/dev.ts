// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { named } from './shapes.ts'

export const input = z.object({ port: z.coerce.number().int().min(0).max(65535).optional(), open: z.boolean().default(false) })
export const output = z.object({ url: z.string(), site: named, website: named })

export const dev = command({
  name: 'dev',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: ['not_linked', 'project_invalid', 'folder_missing', 'not_found', 'unsafe_name', 'unsupported_page', 'port_in_use'],
  examples: ['cliux dev', 'cliux dev --open', 'cliux dev --port 4700 --json'],
  work: () => import('../work/dev.ts'),
})
