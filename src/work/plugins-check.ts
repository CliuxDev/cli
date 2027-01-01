// SPDX-License-Identifier: Apache-2.0
import { done, rows, text, type Block, type Said, type Sign } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import type { Checked } from '../commands/plugins-check.ts'
import { folderAt, lookAt } from '../plugin/checker.ts'
import type { Context } from '../registry.ts'
import type { Words } from '../words/index.ts'

export async function run(input: { folder: string; slug?: string | undefined; after?: string | undefined }, { terminal }: Context): Promise<Checked> {
  const { checked } = await lookAt(folderAt(terminal.cwd, input.folder), { ...(input.slug ? { slug: input.slug } : {}), ...(input.after ? { after: input.after } : {}) })
  if (!checked.taken) throw new Refusal('check_failed', { count: checked.errors.length }, { data: checked })
  return checked
}

/** Left out of every zip, and nobody wonders why. */
const EXPECTED = new Set(['.git', '.gitignore', '.cliux', 'cliux.json', '.DS_Store', 'node_modules'])

/** What was found in a plugin, each by the name of its rule. */
export const findingRows = (head: string, found: ReadonlyArray<{ code: string; message: string; file?: string | undefined }>, { check }: Words, sign: Sign | null): Block | false =>
  found.length > 0 && rows(found.map(({ code, file, message }) => [code, `${file ? `${file}: ` : ''}${check.finding(message)}`, sign] as const), { head })

export function show({ errors, warnings, notes, leftOut, taken, name, version, files, bytes }: Checked, { words }: Context): Said {
  const say = words.check
  const left = leftOut.filter((one) => !EXPECTED.has(one))
  return [
    findingRows(say.errors, errors, words, 'bad'),
    findingRows(say.warnings, warnings, words, 'warn'),
    findingRows(say.notes, notes, words, 'warn'),
    left.length > 0 && text(faint(say.leftOut(left.join(', ')))),
    taken && done(say.taken(name ?? '', version ?? '', files, Math.ceil(bytes / 1024))),
  ]
}
