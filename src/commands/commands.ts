// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({})
export const output = z.object({
  version: z.string(),
  commands: z.array(
    z.object({
      name: z.string(),
      summary: z.string(),
      approval: z.number(),
      needs: z.string(),
      places: z.array(z.string()),
      input: z.record(z.string(), z.unknown()),
      output: z.record(z.string(), z.unknown()),
      refusals: z.array(z.object({ reason: z.string(), exit: z.number(), retryable: z.boolean() })),
      examples: z.array(z.string()),
    })
  ),
})

export const commandsList = command({
  name: 'commands',
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: [],
  examples: ['cliux commands', 'cliux commands --json'],
  work: () => import('../work/commands.ts'),
})
