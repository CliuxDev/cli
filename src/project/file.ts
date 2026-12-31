// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Refusal } from '../cli/refusal.ts'

/**
 * Which website a folder is for. It goes into Git with the files, so everybody
 * who has the folder works on the same one. It names a place and nothing else:
 * no server, no account, no key.
 */
export interface ProjectFile {
  version: 1
  site: string
  website: string
  /** Which page or module each file of the code is, by its path in this folder. Written by `code pull`. */
  code?: Record<string, string>
}
export interface Project {
  folder: string
  file: ProjectFile
}

export const PROJECT_FILE = 'cliux.json'

/** The project the folder is in: its own `cliux.json`, or that of a folder above it up to the top of the Git repository. */
export function projectAt(cwd: string): Project | null {
  for (let folder = cwd; ; folder = dirname(folder)) {
    if (existsSync(join(folder, PROJECT_FILE))) return { folder, file: readProject(join(folder, PROJECT_FILE)) }
    if (existsSync(join(folder, '.git')) || dirname(folder) === folder) return null
  }
}

function readProject(path: string): ProjectFile {
  let read: ProjectFile
  try {
    read = JSON.parse(readFileSync(path, 'utf8')) as ProjectFile
  } catch (error) {
    throw new Refusal('project_invalid', { file: path, why: (error as Error).message })
  }
  const text = (value: unknown) => typeof value === 'string' && /^[\w-]{1,64}$/.test(value)
  if (read?.version !== 1 || !text(read.site) || !text(read.website)) throw new Refusal('project_invalid', { file: path, why: 'version, site, website' })
  return read
}

export function writeProject({ folder, file }: Project): void {
  const path = join(folder, PROJECT_FILE)
  try {
    writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`)
  } catch (error) {
    throw new Refusal('cannot_write', { file: path, why: (error as Error).message })
  }
}
