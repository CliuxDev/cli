// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import type { Paper, Said } from './cli/blocks.ts'
import type { Terminal } from './cli/terminal.ts'
import type { Reason } from './cli/refusal.ts'
import type { Language, Words } from './words/index.ts'

/**
 * How much of a yes a command needs. The server asks the same; a flag here
 * only keeps an accident from happening.
 *   1 reads, or changes only a draft or this computer
 *   2 changes many things at once: the difference is shown, `--yes` or `y`
 *   3 is seen by visitors at once: `--allow-live` as well
 *   4 is confirmed by a person on a page of Cliux
 */
export type Approval = 1 | 2 | 3 | 4
/** What the account behind the command has to be allowed. */
export type Needs = 'nothing' | 'read' | 'write' | 'plugins'

export interface Context {
  terminal: Terminal
  words: Words
  language: Language
  /** `cliux`, or how it is reached by somebody who has not installed it. */
  typedAs: string
  json: boolean
  /** The account named with `--profile`, for a command that takes one. */
  profile: string | null
  /** Where things are said while the command is at work, and what it is waiting for. What came of it is said by `show`. */
  paper: Paper
  /** When nobody waits for the answers any more. */
  stopped?: AbortSignal
  /** What gets the newest version of this program, by the way it was installed. */
  update: string
  /** An answer of Cliux said which version is the newest. */
  newest(version: string): void
  /** With `--json`, one line for each thing that happens in a command that keeps running. */
  event(name: string, data?: Record<string, unknown>): void
}

export interface CommandSpec<Input extends z.ZodObject = z.ZodObject, Output extends z.ZodType = z.ZodType> {
  /** What is typed after `cliux`: 'plugins check'. */
  name: string
  /** The words without a dash, in order. The last may take several. */
  places?: ReadonlyArray<keyof z.infer<Input> & string>
  /** One letter for a flag that is typed often. */
  short?: Readonly<Partial<Record<keyof z.infer<Input> & string, string>>>
  input: Input
  output: Output
  approval: Approval
  needs: Needs
  /** It takes `--profile` though it asks nothing of an account. */
  takesProfile?: boolean
  /** Its own. Those of every command that asks Cliux are added in `refusalsOf`. */
  refusals: readonly Reason[]
  examples: readonly string[]
  /** Loaded when the command runs, so the others cost nothing. */
  work: () => Promise<{ run(input: z.infer<Input>, context: Context): Promise<z.infer<Output>>; show?(result: z.infer<Output>, context: Context): Said }>
}

export const command = <I extends z.ZodObject, O extends z.ZodType>(spec: CommandSpec<I, O>): CommandSpec<I, O> => spec
export type AnyCommand = CommandSpec<z.ZodObject, z.ZodType>

export const takesProfile = (one: AnyCommand): boolean => one.takesProfile === true || one.needs !== 'nothing'
const OF_CLIUX: readonly Reason[] = ['usage', 'not_signed_in', 'access_denied', 'place_not_allowed', 'place_closed', 'cli_closed', 'upgrade_required', 'rate_limited', 'busy', 'offline', 'server_away', 'outcome_unknown', 'refused']
export const refusalsOf = (one: AnyCommand): readonly Reason[] => (one.needs === 'nothing' ? one.refusals : [...new Set([...one.refusals, ...(one.needs === 'write' ? (['read_only'] as const) : []), ...OF_CLIUX])])
