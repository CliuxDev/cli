// SPDX-License-Identifier: Apache-2.0
import { columns } from '../cli/text.ts'
import type { Context } from '../registry.ts'
import type { Problem } from './files.ts'

/** What keeps files from being read, a line for each. */
export const problemsSaid = (problems: readonly Problem[], { words }: Context): string =>
  columns(problems.map(({ file, line, rule, facts }) => [line === null ? file : `${file}:${line}`, (words.content.rules as Record<string, (facts: Problem['facts']) => string>)[rule]!(facts)] as const))
