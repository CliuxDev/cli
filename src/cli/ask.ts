// SPDX-License-Identifier: Apache-2.0
import type { Context } from '../registry.ts'
import { Refusal } from './refusal.ts'

/** Nobody answers a question in a script, so there the missing flag is named instead. */
function mustBeAsked({ terminal, json, words }: Context, flag: string): void {
  if (json || !terminal.asks) throw new Refusal('usage', { what: words.usage.missing(flag) })
}

export async function ask(context: Context, one: { flag: string; question: string; example?: string; wrong: (text: string) => string | null }): Promise<string> {
  mustBeAsked(context, one.flag)
  const { text, isCancel } = await import('@clack/prompts')
  const said = await text({ message: one.question, ...(one.example ? { placeholder: one.example } : {}), validate: (value) => one.wrong(value ?? '') ?? undefined, output: process.stderr })
  if (isCancel(said)) throw new Refusal('cancelled')
  return said
}

/** A yes or a no. A no ends the command as Ctrl+C does. */
export async function agree(context: Context, one: { flag: string; question: string }): Promise<void> {
  mustBeAsked(context, one.flag)
  const { confirm, isCancel } = await import('@clack/prompts')
  const said = await confirm({ message: one.question, initialValue: false, active: context.words.yes, inactive: context.words.no, output: process.stderr })
  if (isCancel(said) || !said) throw new Refusal('cancelled')
}

export async function choose<Value extends string>(context: Context, one: { flag: string; question: string; options: Array<{ value: Value; label: string }> }): Promise<Value> {
  mustBeAsked(context, one.flag)
  const { select, isCancel } = await import('@clack/prompts')
  const said = await select<string>({ message: one.question, options: one.options, output: process.stderr })
  if (isCancel(said)) throw new Refusal('cancelled')
  return said as Value
}
