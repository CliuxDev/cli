// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { flagsOf } from '../cli/input.ts'
import { meaningOf, overview, summaryOf } from '../cli/help.ts'
import { REASONS } from '../cli/refusal.ts'
import type { output as Output } from '../commands/commands.ts'
import { COMMANDS } from '../commands/index.ts'
import { refusalsOf, takesProfile, type Context } from '../registry.ts'
import { VERSION } from '../version.ts'
import { wordsOf } from '../words/index.ts'

type Listed = z.infer<typeof Output>

/** For programs, so in English whatever the person speaks. */
export async function run(): Promise<Listed> {
  const words = wordsOf('en')
  return {
    version: VERSION,
    commands: COMMANDS.map((one) => {
      const input = z.toJSONSchema(one.input, { io: 'input' }) as { properties?: Record<string, { description?: string }>; $schema?: string }
      for (const flag of flagsOf(one)) {
        const field = input.properties?.[flag.key]
        if (field) field.description = `${flag.place ? `<${flag.name}>` : `--${flag.name}`}: ${meaningOf(one, flag, words)}`
      }
      const { $schema: _in, ...typed } = input
      const { $schema: _out, ...output } = z.toJSONSchema(one.output) as Record<string, unknown>
      return {
        name: one.name,
        summary: summaryOf(one, words),
        approval: one.approval,
        needs: one.needs,
        places: [...(one.places ?? [])],
        input: typed,
        output,
        takesProfile: takesProfile(one),
        refusals: refusalsOf(one).map((reason) => ({ reason, ...REASONS[reason] })),
        examples: [...one.examples],
      }
    }),
  }
}

export const show = (_listed: Listed, { terminal, words }: Context): void => terminal.result(overview(COMMANDS, words))
