// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ all: z.boolean().default(false) })
export const output = z.object({ signedOut: z.array(z.object({ profile: z.string(), closedOnCliux: z.boolean() })) })

export const logout = command({
  name: 'logout',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  takesProfile: true,
  refusals: ['not_signed_in'],
  examples: ['cliux logout', 'cliux logout --all'],
  work: () => import('../work/logout.ts'),
})
