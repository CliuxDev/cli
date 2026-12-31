// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { columns } from '../cli/text.ts'
import type { Changes } from '../commands/shapes.ts'
import type { Words } from '../words/index.ts'

type Changed = z.infer<typeof Changes>

const partsOf = ({ parts }: Changed, { changes: say }: Words) => parts.map((part) => (say.parts as Record<string, string>)[part] ?? part).join(', ')

/** What a publish would change, in one line. */
export const changesIn = (changes: Changed, words: Words): string =>
  changes.first ? words.changes.all(changes.pages.length) : [...changes.pages.map(({ name, what }) => `${name} (${words.changes.page[what]})`), partsOf(changes, words)].filter(Boolean).join(', ')

/** The same as a list, one page to a line. */
export function changesList(changes: Changed, words: Words): string {
  const { changes: say } = words
  return columns([...changes.pages.map(({ name, what }) => [name, say.page[what]] as const), ...(changes.first ? [[say.beside, say.rest] as const] : changes.parts.length ? [[say.beside, partsOf(changes, words)] as const] : [])])
}
