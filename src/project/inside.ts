// SPDX-License-Identifier: Apache-2.0
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Refusal } from '../cli/refusal.ts'

/*
  Everything this program writes into somebody's folder is written here. The
  folder may be one they were sent or cloned, and a link in it leads wherever
  whoever made it wanted: over a file of theirs that has nothing to do with it.
*/

/** What this computer keeps for itself in a folder. */
export const OWN = '.cliux'

/** Into `.cliux/`, which keeps itself out of Git. */
export function own(folder: string, name: string, text: string): void {
  if (!existsSync(join(folder, OWN, '.gitignore'))) writeInside(folder, `${OWN}/.gitignore`, '*\n')
  writeInside(folder, `${OWN}/${name}`, text)
}

/** Writes a file of the folder in one step. No part of its path may be a link: that would write somewhere else. */
export function writeInside(folder: string, path: string, text: string | Uint8Array): void {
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
