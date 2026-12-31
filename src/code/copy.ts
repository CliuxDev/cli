// SPDX-License-Identifier: Apache-2.0
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { CodeKind } from './files.ts'
import { isModuleName, isPlainName } from './files.ts'
import type { OnlineFile } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { PROJECT_FILE, type Project } from '../project/file.ts'

/*
  The copy of a website's code in a folder:

    code/masterPage.js          the code of every page
    code/pages/about.js         one page's
    code/public/prices.js       a module the others import
    code/canvas/grid.canvas.js  a script of the editor

  `cliux.json` says which page or module each file is, and goes into Git.
  `.cliux/` says what this computer saw last, and does not.
*/

/** Windows writes other line ends, and some programs a mark before the first letter. Neither is a change. */
export const plain = (code: string): string => code.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
/** The name a text goes by. Cliux makes it the same way. */
export const revOf = (code: string): string => createHash('sha256').update(plain(code)).digest('hex')

/**
 * What `cliux.json` says of a file: whose code it is, and the beginning of the
 * name of the text on Cliux it was made from, when that was written somewhere
 * else than here. A build has nothing but the repository, so it is there that
 * it reads whether what somebody changed in the panel is in its files.
 */
export interface Mapped {
  id: string
  from: string | null
}
const MAPPED = /^(site|(?:page|module):[\w-]{1,64})(?:@([0-9a-f]{16}))?$/

/** Whether a path is one the copy may use. `cliux.json` comes with a repository, and must not name a file outside its folder. */
function isOurs(path: string): boolean {
  if (path === 'code/masterPage.js') return true
  const [, folder, name] = /^code\/(pages|public|canvas)\/([^/]+)$/.exec(path) ?? []
  if (folder === 'pages') return isPlainName(name!) && name!.endsWith('.js')
  return folder ? isModuleName(name!.replace(folder === 'canvas' ? /\.canvas\.js$/ : /\.js$/, '')) && name!.endsWith(folder === 'canvas' ? '.canvas.js' : '.js') : false
}

export function mapOf(code: Record<string, unknown> | undefined, file: string): Map<string, Mapped> {
  const map = new Map<string, Mapped>()
  const ids = new Set<string>()
  for (const [path, value] of Object.entries(code ?? {})) {
    const [, id, from] = MAPPED.exec(String(value)) ?? []
    if (!id || !isOurs(path) || ids.has(id)) throw new Refusal('project_invalid', { file, why: `code, ${path}` })
    ids.add(id)
    map.set(path, { id, from: from ?? null })
  }
  return map
}
export const written = (map: ReadonlyMap<string, Mapped>): Record<string, string> => Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, { id, from }]) => [path, from ? `${id}@${from}` : id]))

const FOLDER: Record<CodeKind, string> = { site: 'code/', page: 'code/pages/', public: 'code/public/', canvas: 'code/canvas/' }

/** Where each file of the website lies here. A page keeps the file it has, whatever its address is by now; a module's file is called what imports call it. */
export function pathsOf(files: readonly OnlineFile[], map: ReadonlyMap<string, Mapped>): Map<string, string> {
  const byId = new Map([...map].map(([path, { id }]) => [id, path]))
  const paths = new Map<string, string>()
  const used = new Set([...map.keys()].map((path) => path.toLowerCase()))
  const seen = new Set<string>()
  for (const file of files) {
    if (file.kind === 'page') continue
    const bare = file.name.replace(file.kind === 'canvas' ? /\.canvas\.js$/ : /\.js$/, '')
    const path = FOLDER[file.kind] + file.name
    // Two names that differ only in their capitals are one file on most computers.
    if (file.kind !== 'site' && (!isModuleName(bare) || seen.has(path.toLowerCase()))) throw new Refusal('unsafe_name', { name: file.name })
    seen.add(path.toLowerCase())
    paths.set(file.id, path)
  }
  for (const { id, kind, address } of files) {
    if (kind !== 'page') continue
    let path = byId.get(id)
    if (!path?.startsWith(FOLDER.page)) {
      const [name, other] = pageNames(address, id.replace(/^page:/, ''))
      path = `${FOLDER.page}${name}.js`
      if (!isPlainName(`${name}.js`) || used.has(path)) path = `${FOLDER.page}${other}.js`
    }
    used.add(path.toLowerCase())
    paths.set(id, path)
  }
  return paths
}

/** What a file about a page is called: by its address, and by its address and its id where that name is taken or is none. */
export function pageNames(address: string | null, id: string): readonly [string, string] {
  const short = id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase()
  const name = address ? address.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('ı', 'i').replace(/[^a-z0-9_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) : 'home'
  const other = `${name || 'page'}-${short}`
  return [name || other, other]
}

/** What this computer saw last of each file of a website, and which commit was checked out then. `asked` is what it will be once a person has said yes. */
export type Seen = Record<string, { rev: string | null; commit: string | null; asked?: string }>
interface SeenFile {
  version: 1
  websites: Record<string, Seen>
}
const OWN = '.cliux'
/** The code and the content are brought and sent by themselves, so each has a file. */
type SeenName = 'seen.json' | 'content.json'

function seenFile(folder: string, name: SeenName): SeenFile {
  try {
    const read = JSON.parse(readFileSync(join(folder, OWN, name), 'utf8')) as SeenFile
    if (read.version === 1 && read.websites) return read
  } catch {
    // Without it the server's own record is asked. Nothing is taken for seen that was not.
  }
  return { version: 1, websites: {} }
}
export const seenOf = (folder: string, website: string, name: SeenName = 'seen.json'): Seen => seenFile(folder, name).websites[website] ?? {}
export function keepSeen(folder: string, website: string, seen: Seen, name: SeenName = 'seen.json'): void {
  const all = seenFile(folder, name)
  all.websites[website] = seen
  own(folder, name, `${JSON.stringify(all)}\n`)
}

/** Into `.cliux/`, which keeps itself out of Git. */
export function own(folder: string, name: string, text: string): void {
  if (!existsSync(join(folder, OWN, '.gitignore'))) writeInside(folder, `${OWN}/.gitignore`, '*\n')
  writeInside(folder, `${OWN}/${name}`, text)
}

/** Writes a file of the folder in one step. No part of its path may be a link: that would write somewhere else. */
export function writeInside(folder: string, path: string, text: string): void {
  const to = join(folder, path)
  const beside = `${to}.${randomUUID().slice(0, 8)}.tmp`
  try {
    refuseLinks(folder, path)
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(beside, text)
    renameSync(beside, to)
  } catch (error) {
    rmSync(beside, { force: true })
    if (error instanceof Refusal) throw error
    throw new Refusal('cannot_write', { file: path, why: (error as Error).message })
  }
}
export function removeInside(folder: string, path: string): void {
  refuseLinks(folder, path)
  rmSync(join(folder, path), { force: true })
}

export function refuseLinks(folder: string, path: string): void {
  const parts = path.split('/')
  for (let count = 1; count <= parts.length; count += 1) {
    const part = parts.slice(0, count).join('/')
    if (lstatSync(join(folder, part), { throwIfNoEntry: false })?.isSymbolicLink()) throw new Refusal('cannot_write', { file: path, why: `${part} -> ?` })
  }
}

export const mapIn = (project: Project): Map<string, Mapped> => mapOf(project.file.code, join(project.folder, PROJECT_FILE))
