// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { Refusal } from '../cli/refusal.ts'
import { bold, columns, faint } from '../cli/text.ts'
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
export const foundLines = (found: readonly Found[], { code: { rules } }: Words): string =>
  columns(found.map((one) => [`${one.file}:${one.line}:${one.column}`, (rules as unknown as Record<string, (facts: Found['facts']) => string>)[one.rule]!(one.facts)] as const))

export function show(checked: Checked, { terminal, words }: Context): void {
  const say = words.code
  const part = (title: string, found: Found[]) => {
    if (found.length) terminal.result(`${bold(title)}\n${foundLines(found, words)}\n`)
  }
  part(say.errors, checked.errors)
  part(say.warnings, checked.warnings)
  if (!checked.elements && checked.files) terminal.say(faint(say.noElements))
  if (checked.clean) terminal.result(checked.files ? say.clean(checked.files) : say.nothing)
}
