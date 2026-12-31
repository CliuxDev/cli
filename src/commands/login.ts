// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ port: z.coerce.number().int().min(0).max(65535).optional() })
export const output = z.object({
  profile: z.string(),
  email: z.string(),
  device: z.string(),
  canWrite: z.boolean(),
  mayPlugins: z.boolean(),
  endsAt: z.string(),
  keptIn: z.enum(['keychain', 'secret-service', 'windows', 'file']),
})

export const login = command({
  name: 'login',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  takesProfile: true,
  refusals: ['login_cancelled', 'code_expired', 'port_in_use', 'cli_closed', 'upgrade_required', 'offline', 'server_away'],
  examples: ['cliux login', 'cliux login --profile work'],
  work: () => import('../work/login.ts'),
})
