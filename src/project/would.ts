// SPDX-License-Identifier: Apache-2.0
import { last, text, type Said } from '../cli/blocks.ts'
import { faint } from '../cli/text.ts'
import type { Words } from '../words/index.ts'

/** What `--dry-run` found: the one thing that would be done, and that it was not. */
export const wouldBe = ({ would }: Words, what: string): Said => [text(what), last(faint(would.nothing))]
