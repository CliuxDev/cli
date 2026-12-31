// SPDX-License-Identifier: Apache-2.0
import { Refusal } from '../cli/refusal.ts'
import { bold, columns, faint } from '../cli/text.ts'
import type { Checked, Finding } from '../commands/plugins-check.ts'
import { folderAt, lookAt } from '../plugin/checker.ts'
import type { Context } from '../registry.ts'

export async function run(input: { folder: string; slug?: string | undefined; after?: string | undefined }, { terminal }: Context): Promise<Checked> {
  const { checked } = await lookAt(folderAt(terminal.cwd, input.folder), { ...(input.slug ? { slug: input.slug } : {}), ...(input.after ? { after: input.after } : {}) })
  if (!checked.taken) throw new Refusal('check_failed', { count: checked.errors.length }, { data: checked })
  return checked
}

/** Left out of every zip, and nobody wonders why. */
const EXPECTED = new Set(['.git', '.gitignore', '.cliux', 'cliux.json', '.DS_Store', 'node_modules'])

export function show(checked: Checked, { terminal, words }: Context): void {
  const say = words.check
  const part = (title: string, items: Finding[]) => {
    if (items.length) terminal.result(`${bold(title)}\n${columns(items.map((one) => [one.code, `${one.path ? `${one.path}: ` : ''}${say.finding(one.what)}`] as const))}\n`)
  }
  part(say.errors, checked.errors)
  part(say.warnings, checked.warnings)
  part(say.advice, checked.advice)
  const left = checked.leftOut.filter((name) => !EXPECTED.has(name))
  if (left.length) terminal.result(faint(say.leftOut(left.join(', '))))
  if (checked.taken) terminal.result(say.taken(checked.name ?? '', checked.version ?? '', checked.files, Math.ceil(checked.bytes / 1024)))
}
