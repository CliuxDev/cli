// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'
import { against, checked } from './plugins-check.ts'

export const input = z.object({ folder: z.string().min(1).default('.'), out: z.string().min(1).optional(), ...against })
export const output = checked.extend({ zip: z.string().nullable(), zipBytes: z.number().nullable() })

export const pluginsPack = command({
  name: 'plugins pack',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'folder_missing', 'check_failed', 'check_unavailable', 'cannot_write'],
  examples: ['cliux plugins pack', 'cliux plugins pack price-list --out price-list.zip'],
  work: () => import('../work/plugins-pack.ts'),
})
