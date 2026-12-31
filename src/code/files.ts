// SPDX-License-Identifier: Apache-2.0
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import page from '../../contract/page.json' with { type: 'json' }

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
export function codeFiles(folder: string): { files: CodeText[]; links: string[] } {
  const root = codeRoot(folder)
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

const KEPT_BY_WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i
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
