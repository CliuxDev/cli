// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'
import { raw, type Said } from '../cli/blocks.ts'
import { flagsOf } from '../cli/input.ts'
import { commandHelp, groupHelp, meaningOf, moreOf, overview, summaryOf, usageOf } from '../cli/help.ts'
import { Refusal, REASONS } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/commands.ts'
import { COMMANDS } from '../commands/index.ts'
import { refusalsOf, takesProfile, type AnyCommand, type Context } from '../registry.ts'
import { VERSION } from '../version.ts'
import { wordsOf } from '../words/index.ts'

type Listed = z.infer<typeof Output>

/** The command of this name, or those that begin with it: `content` is three of them. */
const namedBy = (said: string): AnyCommand[] => COMMANDS.filter(({ name }) => name === said || name.startsWith(`${said} `))

/**
 * The list alone, or all about what was named. A program that reads all of it
 * at once has read more than it can use, so it is given that only when it asks.
 * In English whatever the person speaks.
 */
export async function run({ name, full }: z.infer<typeof Input>, { words }: Context): Promise<Listed> {
  const said = name.join(' ')
  const wanted = said ? namedBy(said) : COMMANDS
  if (!wanted.length) throw new Refusal('usage', { what: words.usage.unknownCommand(said) }, { next: 'cliux commands' })
  const english = wordsOf('en')
  return {
    version: VERSION,
    approvals: Object.fromEntries(Object.entries(english.help.approval)),
    commands: wanted.map((one) => ({ name: one.name, summary: summaryOf(one, english), usage: usageOf(one), approval: one.approval, needs: one.needs, ...(said || full ? wholeOf(one) : {}) })),
  }
}

function wholeOf(one: AnyCommand): Partial<Listed['commands'][number]> {
  const english = wordsOf('en')
  const input = z.toJSONSchema(one.input, { io: 'input' }) as { properties?: Record<string, { description?: string }>; $schema?: string }
  for (const flag of flagsOf(one)) {
    const field = input.properties?.[flag.key]
    if (field) field.description = `${flag.place ? `<${flag.name}>` : `--${flag.name}`}: ${meaningOf(one, flag, english)}`
  }
  const { $schema: _in, ...typed } = input
  const { $schema: _out, ...output } = z.toJSONSchema(one.output) as Record<string, unknown>
  return {
    about: moreOf(one, english),
    takesProfile: takesProfile(one),
    places: [...(one.places ?? [])],
    input: typed,
    output,
    refusals: refusalsOf(one).map((reason) => ({ reason, ...REASONS[reason] })),
    examples: [...one.examples],
  }
}

export function show({ commands }: Listed, { words }: Context): Said {
  if (commands.length === COMMANDS.length) return [raw(overview(COMMANDS, words))]
  const shown = COMMANDS.filter(({ name }) => commands.some((one) => one.name === name))
  return [raw(shown.length === 1 ? commandHelp(shown[0]!, words) : groupHelp(shown[0]!.name.split(' ')[0]!, shown, words))]
}
