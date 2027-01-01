// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { beside, done, rows, text, type Block, type Said, type Sign } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import { checkCode } from '../code/check.ts'
import { codeFiles, elementsOf } from '../code/files.ts'
import type { output as Output, Found } from '../commands/code-check.ts'
import { folderAt } from '../plugin/checker.ts'
import type { Context } from '../registry.ts'
import type { Words } from '../words/index.ts'

type Checked = z.infer<typeof Output>

export async function run(input: { folder: string }, { terminal }: Context): Promise<Checked> {
  const folder = folderAt(terminal.cwd, input.folder)
  const { files, links } = codeFiles(folder)
  const elements = elementsOf(folder)
  const { errors, warnings } = checkCode(files, elements)
  warnings.push(...links.map((file) => ({ rule: 'link', file, line: 1, column: 1, facts: {} })))
  const checked = { clean: !errors.length, files: files.length, errors, warnings, elements: elements !== null }
  if (errors.length) throw new Refusal('check_failed', { count: errors.length }, { data: checked })
  return checked
}

/** Where each stands and what it is. */
export const foundRows = (found: readonly Found[], { code: { rules } }: Words, sign: Sign, head = ''): Block =>
  rows(found.map((one) => [`${one.file}:${one.line}:${one.column}`, (rules as unknown as Record<string, (facts: Found['facts']) => string>)[one.rule]!(one.facts), sign] as const), { head })

export const show = ({ errors, warnings, elements, files, clean }: Checked, { words }: Context): Said => [
  errors.length > 0 && foundRows(errors, words, 'bad', words.code.errors),
  warnings.length > 0 && foundRows(warnings, words, 'warn', words.code.warnings),
  !elements && files > 0 && beside(faint(words.code.noElements)),
  clean && (files ? done(words.code.clean(files)) : text(words.code.nothing)),
]
