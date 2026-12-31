// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import type * as z from 'zod'
import { Refusal } from '../cli/refusal.ts'
import { bold } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-pack.ts'
import { checker, folderAt, lookAt } from '../plugin/checker.ts'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import type { Context } from '../registry.ts'
import { show as showChecked } from './plugins-check.ts'

type Packed = z.infer<typeof Output>

export async function run(input: z.infer<typeof Input>, { terminal, words }: Context): Promise<Packed> {
  const folder = folderAt(terminal.cwd, input.folder)
  const { files, checked } = await lookAt(folder, { ...(input.slug ? { slug: input.slug } : {}), ...(input.after ? { after: input.after } : {}) })
  const refused = (data: Packed) => new Refusal('check_failed', { count: data.errors.length }, { data })
  if (!checked.taken) throw refused({ ...checked, zip: null, zipBytes: null })

  const bytes = (await checker()).packZip(files)
  if (bytes.length > platform.limits.zipBytes) {
    const errors = [{ code: 'zip', message: `the zip is over ${platform.limits.zipBytes / 1024 / 1024} MiB` }]
    throw refused({ ...checked, taken: false, errors, zip: null, zipBytes: bytes.length })
  }
  const inside = (path: string) => path === folder || path.startsWith(folder + sep)
  // Beside the folder when that is where we stand: a zip in it would go into the next one.
  const zip = input.out ? resolve(terminal.cwd, input.out) : join(inside(terminal.cwd) ? dirname(folder) : terminal.cwd, `${checked.slug}-${checked.version}.zip`)
  if (!/\.zip$/i.test(zip)) throw new Refusal('usage', { what: words.pack.needsZip })
  if (inside(zip)) throw new Refusal('usage', { what: words.pack.notInside })
  if (existsSync(zip) && readFileSync(zip).subarray(0, 2).toString('latin1') !== 'PK') throw new Refusal('cannot_write', { file: relative(terminal.cwd, zip), why: words.pack.otherFile })
  try {
    writeFileSync(zip, bytes)
  } catch (error) {
    throw new Refusal('cannot_write', { file: relative(terminal.cwd, zip), why: (error as Error).message })
  }
  return { ...checked, zip, zipBytes: bytes.length }
}

export function show(packed: Packed, context: Context): void {
  showChecked(packed, context)
  if (packed.zip) context.terminal.result(`${context.words.pack.done} ${bold(relative(context.terminal.cwd, packed.zip))}`)
}
