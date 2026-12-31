// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ folder: z.string().min(1).default('.'), port: z.coerce.number().int().min(0).max(65535).optional(), open: z.boolean().default(false) })
export const output = z.object({ url: z.string() })

export const pluginsDev = command({
  name: 'plugins dev',
  places: ['folder'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage', 'folder_missing', 'manifest_invalid', 'port_in_use'],
  examples: ['cliux plugins dev', 'cliux plugins dev price-list --port 4700 --open'],
  work: () => import('../work/plugins-dev.ts'),
})
