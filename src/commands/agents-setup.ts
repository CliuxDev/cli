// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({})
export const output = z.object({
  /** The address an AI app connects to, once Cliux takes them. */
  connector: z.string().nullable(),
  /** The repository of skills, once it is there. */
  skills: z.string().nullable(),
  /** What to type, and where: `shell` is a terminal, `chat` the program of that name. */
  steps: z.array(z.object({ app: z.string(), where: z.enum(['shell', 'chat']), run: z.string() })),
})

export const agentsSetup = command({
  name: 'agents setup',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['cli_closed', 'upgrade_required', 'offline', 'server_away', 'rate_limited'],
  examples: ['cliux agents setup', 'cliux agents setup --json'],
  work: () => import('../work/agents-setup.ts'),
})
