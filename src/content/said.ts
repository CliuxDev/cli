// SPDX-License-Identifier: Apache-2.0
import { rows, type Block } from '../cli/blocks.ts'
import type { Words } from '../words/index.ts'
import type { Problem } from './files.ts'

/** What keeps files from being read, a line for each. */
export const problemRows = (problems: readonly Problem[], { content: { rules } }: Words): Block =>
  rows(problems.map(({ file, line, rule, facts }) => [line === null ? file : `${file}:${line}`, (rules as Record<string, (facts: Problem['facts']) => string>)[rule]!(facts), 'bad'] as const))
