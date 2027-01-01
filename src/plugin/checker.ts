// SPDX-License-Identifier: Apache-2.0
import { statSync } from 'node:fs'
import { resolve } from 'node:path'
import { assetUrl } from '../assets.ts'
import { Refusal } from '../cli/refusal.ts'
import type { Checked, Finding } from '../commands/plugins-check.ts'
import { PROJECT_FILE } from '../project/file.ts'

export interface PluginFile {
  path: string
  bytes: Buffer
}
type Manifest = { slug: string; name: string; version: string }
interface Told {
  code: string
  path?: string
  what: string
}
interface Checker {
  checkFiles(files: PluginFile[], against: { slug?: string; after?: string }): { errors: Told[]; warnings: Told[]; advice: Told[]; manifest: Manifest | null }
  readFolder(folder: string): { files: PluginFile[]; left: string[] }
  packZip(files: PluginFile[]): Buffer
}

/**
 * Written in another repository of ours and copied here byte for byte
 * (assets/check-plugin/source.json): a rule of the upload is written down once.
 */
export const checker = async (): Promise<Checker> => {
  try {
    return (await import(assetUrl('check-plugin/check-plugin.mjs').href)) as Checker
  } catch (error) {
    throw new Refusal('check_unavailable', { why: (error as Error).message })
  }
}

/** What it found, in the words every other command uses for it. */
const asHere = ({ code, path, what }: Told): Finding => ({ code, message: what, ...(path ? { file: path } : {}) })

export function folderAt(cwd: string, folder: string): string {
  const path = resolve(cwd, folder)
  if (!statSync(path, { throwIfNoEntry: false })?.isDirectory()) throw new Refusal('folder_missing', { folder })
  return path
}

/** The folder as the upload would see it, and what the upload would say. */
export async function lookAt(folder: string, against: { slug?: string; after?: string }): Promise<{ files: PluginFile[]; checked: Checked }> {
  const { readFolder, checkFiles } = await checker()
  let read: ReturnType<Checker['readFolder']>
  try {
    read = readFolder(folder)
    // Which site it is tried on is this folder's business and no part of the plugin.
    if (read.files.some(({ path }) => path === PROJECT_FILE)) read = { files: read.files.filter(({ path }) => path !== PROJECT_FILE), left: [...read.left, PROJECT_FILE] }
  } catch (error) {
    throw new Refusal('check_unavailable', { why: (error as Error).message })
  }
  const { manifest, errors, warnings, advice } = checkFiles(read.files, against)
  return {
    files: read.files,
    checked: {
      taken: !errors.length,
      slug: manifest?.slug ?? null,
      name: manifest?.name ?? null,
      version: manifest?.version ?? null,
      files: read.files.length,
      bytes: read.files.reduce((sum, file) => sum + file.bytes.length, 0),
      errors: errors.map(asHere),
      warnings: warnings.map(asHere),
      notes: advice.map(asHere),
      leftOut: read.left,
    },
  }
}
