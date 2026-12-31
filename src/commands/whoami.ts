// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({})
export const output = z.object({
  email: z.string(),
  signedInWith: z.enum(['computer', 'key']),
  name: z.string(),
  profile: z.string().nullable(),
  canWrite: z.boolean(),
  mayPlugins: z.boolean(),
  mayPublish: z.boolean(),
  endsAt: z.string(),
  sites: z.array(z.object({ id: z.string(), name: z.string() })),
  agencies: z.array(z.object({ id: z.string(), name: z.string(), allSites: z.boolean() })),
})

export const whoami = command({
  name: 'whoami',
  input,
  output,
  approval: 1,
  needs: 'read',
  refusals: [],
  examples: ['cliux whoami', 'cliux whoami --json'],
  work: () => import('../work/whoami.ts'),
})
