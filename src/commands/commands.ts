// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { command } from '../registry.ts'

export const input = z.object({ name: z.array(z.string().min(1)).default([]), full: z.boolean().default(false) })
export const output = z.object({
  version: z.string(),
  /** What the number under `approval` means. */
  approvals: z.record(z.string(), z.string()),
  commands: z.array(
    z.object({
      name: z.string(),
      summary: z.string(),
      usage: z.string(),
      approval: z.number(),
      needs: z.string(),
      /** The rest is there for a command that was named, and with `--full`. */
      about: z.string().nullable().optional(),
      takesProfile: z.boolean().optional(),
      places: z.array(z.string()).optional(),
      input: z.record(z.string(), z.unknown()).optional(),
      output: z.record(z.string(), z.unknown()).optional(),
      refusals: z.array(z.object({ reason: z.string(), exit: z.number(), retryable: z.boolean() })).optional(),
      examples: z.array(z.string()).optional(),
    })
  ),
})

export const commandsList = command({
  name: 'commands',
  places: ['name'],
  input,
  output,
  approval: 1,
  needs: 'nothing',
  refusals: ['usage'],
  examples: ['cliux commands', 'cliux commands --json', 'cliux commands content push --json', 'cliux commands --json --full'],
  work: () => import('../work/commands.ts'),
})
