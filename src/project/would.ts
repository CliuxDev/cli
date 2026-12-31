// SPDX-License-Identifier: Apache-2.0
import { faint } from '../cli/text.ts'
import type { Context } from '../registry.ts'

/** What `--dry-run` found: the one thing that would be done, and that it was not. */
export function wouldSay({ terminal, words }: Context, what: string): void {
  terminal.result(what)
  terminal.say(faint(words.would.nothing))
}
