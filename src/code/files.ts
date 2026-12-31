// SPDX-License-Identifier: Apache-2.0
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import page from '../../contract/page.json' with { type: 'json' }
import { Refusal } from '../cli/refusal.ts'
import type { Context } from '../registry.ts'

/** What a file is to a website: which code it may name, and where it runs. */
export type CodeKind = 'site' | 'page' | 'public' | 'canvas'
export interface CodeText {
  /** From the folder that was named, with `/` on every system. */
  file: string
  kind: CodeKind
  code: string
  bytes: number
}

/** The folder that holds the code: `code/` of a website's folder, or the folder itself. */
export const codeRoot = (folder: string): string => (existsSync(join(folder, 'code')) ? 'code/' : '')

/** `public/` and `canvas/` are what they are called; `masterPage.js` is the site's; any other script is a page's. */
function kindOf(inside: string): CodeKind {
  if (inside === 'masterPage.js') return 'site'
  if (inside.startsWith('public/')) return 'public'
  return inside.startsWith('canvas/') ? 'canvas' : 'page'
}

/** Every script of a website's folder. A link is not followed: it could name any file of this computer. */
export function codeFiles(folder: string, root = codeRoot(folder)): { files: CodeText[]; links: string[] } {
  const files: CodeText[] = []
  const links: string[] = []
  const walk = (under: string) => {
    for (const { name } of readdirSync(join(folder, root, under), { withFileTypes: true })) {
      if (name.startsWith('.') || name === 'node_modules' || name === 'backend') continue
      const inside = under + name
      const found = lstatSync(join(folder, root, inside))
      if (found.isSymbolicLink()) links.push(root + inside)
      else if (found.isDirectory()) walk(`${inside}/`)
      else if (/\.js$/i.test(name)) {
        const bytes = readFileSync(join(folder, root, inside))
        files.push({ file: root + inside, kind: kindOf(inside), code: bytes.toString('utf8').replace(/^\ufeff/, ''), bytes: bytes.length })
      }
    }
  }
  walk('')
  return { files: files.sort((a, b) => (a.file < b.file ? -1 : 1)), links: links.sort() }
}

/** The copy `code pull` made: only what lies in `code/`, so no other script of the repository is taken for a page's. */
export const localCode = (folder: string): ReturnType<typeof codeFiles> => (lstatSync(join(folder, 'code'), { throwIfNoEntry: false })?.isDirectory() ? codeFiles(folder, 'code/') : { files: [], links: [] })

const KEPT_BY_WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i
/** A file name every system can write, and none that hides. */
export const isPlainName = (name: string): boolean => !/[<>:"/\\|?*\u0000-\u001f]|^\.|[. ]$/.test(name) && name.length <= 120 && !KEPT_BY_WINDOWS.test(name)
/** Whether a module can be kept under this name, `public/prices.js`: one plain file name every system can write. */
export const isModuleName = (name: string): boolean => /^[A-Za-z0-9_][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/.test(name) && name.length <= page.moduleNameLongest && !KEPT_BY_WINDOWS.test(name)

/** The names of the elements of each page, as the last `code pull` left them; null when there was none. */
export function elementsOf(folder: string): Record<string, string[]> | null {
  try {
    const kept = JSON.parse(readFileSync(join(folder, '.cliux', 'elements.json'), 'utf8')) as { version: number; pages: Record<string, string[]> }
    return kept.version === 1 ? kept.pages : null
  } catch {
    return null
  }
}

/** The files that were named, from the folder one is in, from the top of the project or from `code/`. A folder stands for all that is in it. */
export function chosen({ terminal, words }: Context, folder: string, typed: readonly string[], paths: readonly string[]): Set<string> {
  const found = new Set<string>()
  for (const one of typed) {
    const plainly = one.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '')
    const ways = [relative(folder, resolve(terminal.cwd, one)).replaceAll('\\', '/'), plainly, `code/${plainly}`]
    const fits = ways.map((way) => paths.filter((path) => path === way || path.startsWith(`${way}/`))).find((some) => some.length)
    if (!fits) throw new Refusal('usage', { what: words.sync.noFile(one) })
    for (const path of fits) found.add(path)
  }
  return found
}
