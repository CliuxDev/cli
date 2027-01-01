// SPDX-License-Identifier: Apache-2.0
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type * as z from 'zod'
import { assetPath } from '../assets.ts'
import { ask, choose } from '../cli/ask.ts'
import { done, rows, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { typed } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-init.ts'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import type { Context } from '../registry.ts'

type Started = z.infer<typeof Output>

/** Letters that no Unicode decomposition turns into plain ones. */
const PLAIN: Record<string, string> = { ı: 'i', İ: 'i', ß: 'ss', æ: 'ae', ø: 'o', ł: 'l' }

/** The id a name gives: 'Fiyat Listesi' is 'fiyat-listesi'. Null when nothing usable is left. */
export function slugOf(name: string): string | null {
  const slug = name
    .replace(/[ıİßæøł]/g, (letter) => PLAIN[letter]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 48)
    .replace(/^-+|-+$/g, '')
  return slug.length >= 3 && !platform.reservedSlugs.includes(slug) ? slug : null
}

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Started> {
  const { terminal, words } = context
  const say = words.init
  const name = input.name ?? (await ask(context, { flag: '--name', question: say.name, example: say.nameExample, wrong: (text) => (text.trim().length < 2 || text.trim().length > 60 ? say.nameLength : null) }))
  const kind = input.kind ?? (await choose(context, { flag: '--kind', question: say.kind, options: [{ value: 'both', label: say.kinds.both }, { value: 'widget', label: say.kinds.widget }, { value: 'console', label: say.kinds.console }] }))
  const slug = slugOf(name)
  if (!slug) throw new Refusal('usage', { what: say.noSlug(name) })

  const folder = resolve(terminal.cwd, input.folder ?? slug)
  const there = (() => {
    try {
      return readdirSync(folder).filter((one) => one !== '.git' && one !== '.DS_Store')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw new Refusal('cannot_write', { file: input.folder ?? slug, why: (error as Error).message })
    }
  })()
  if (there.length) throw new Refusal('folder_not_empty', { folder: relative(terminal.cwd, folder) || '.' })

  const from = assetPath(`starters/${kind}`)
  const files: string[] = []
  try {
    mkdirSync(folder, { recursive: true })
    for (const file of readdirSync(from).sort()) {
      const text = readFileSync(join(from, file), 'utf8')
      writeFileSync(join(folder, file), file === 'manifest.json' ? named(text, slug, name.trim()) : text, { flag: 'wx' })
      files.push(file)
    }
    writeFileSync(join(folder, '.gitignore'), '.cliux/\n*.zip\n', { flag: 'wx' })
  } catch (error) {
    throw new Refusal('cannot_write', { file: relative(terminal.cwd, folder) || '.', why: (error as Error).message })
  }
  return { folder, slug, name: name.trim(), kind, files }
}

/** The starter's manifest under the new name; everything else in it stays as its author wrote it. */
const named = (manifest: string, slug: string, name: string) =>
  manifest.replace(/("slug": )"[^"]*"/, (_, key: string) => key + JSON.stringify(slug)).replace(/("(?:name|title)": )"[^"]*"/g, (_, key: string) => key + JSON.stringify(name))

export function show(started: Started, { terminal, words, typedAs }: Context): Said {
  const folder = relative(terminal.cwd, started.folder)
  const steps = [folder && `cd ${/^[\w./-]+$/.test(folder) ? folder : JSON.stringify(folder)}`, `${typedAs} plugins dev`, `${typedAs} plugins pack`].filter(Boolean)
  return [done(words.init.done(started.name, folder || '.')), rows(steps.map((one) => [typed(one), ''] as const), { head: words.init.next, to: 'say' })]
}
