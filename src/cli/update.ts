// SPDX-License-Identifier: Apache-2.0
import { existsSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { readSettings, writeSettings } from '../account/files.ts'
import { stateFolder } from './places.ts'
import type { Terminal } from './terminal.ts'

/*
  Cliux says with each answer which version is the newest. Nothing is asked for
  it, nothing is fetched, and the program never updates itself: a person is told
  once a day what to type, by the way it came onto this computer.
*/
const PACKAGE = '@cliux/cli@latest'
/** The folders each of them installs into, as they stand in a path. */
const WAYS: ReadonlyArray<readonly [folder: string, typed: string]> = [
  ['/Cellar/cliux/', 'brew upgrade cliuxcom/tap/cliux'],
  ['/_npx/', `npx ${PACKAGE}`],
  ['/pnpm/', `pnpm add --global ${PACKAGE}`],
  ['/.bun/install/global/', `bun add --global ${PACKAGE}`],
  ['/yarn/global/', `yarn global add ${PACKAGE}`],
]

/** What gets the newest version, for the program that lies at `path`. */
export function updateOf(path: string): string {
  const at = real(path).replaceAll('\\', '/')
  // A package of a project stands in the `node_modules` beside its package.json, and is updated there.
  const [, project] = /^(.*)\/node_modules\/@cliux\/cli\//.exec(at) ?? []
  const way = WAYS.find(([folder]) => at.includes(folder))
  if (way) return way[1]
  return project && existsSync(join(project, 'package.json')) ? `npm install ${PACKAGE}` : `npm install --global ${PACKAGE}`
}
function real(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/
/** Whether `said` is a version, and newer than `ours`. It came from outside, so it may be anything. */
export function isNewer(said: string, ours: string): boolean {
  if (!VERSION.test(said)) return false
  const [a, b] = [said, ours].map((version) => version.split('.').map(Number)) as [number[], number[]]
  const at = a.findIndex((n, i) => n !== b[i])
  return at >= 0 && a[at]! > b[at]!
}

const DAY = 24 * 60 * 60 * 1000
/** Whether somebody was told within a day. If not, they are now; where that cannot be remembered they count as told, so nobody hears it with every command. */
export function toldToday(env: Terminal['env'], now = Date.now()): boolean {
  const file = join(stateFolder(env), 'update.json')
  try {
    const { at = 0 } = readSettings<{ at?: number }>(file) ?? {}
    if (now - at < DAY && at <= now) return true
  } catch {
    // Whatever was in it is written anew.
  }
  try {
    writeSettings(file, { at: now })
    return false
  } catch {
    return true
  }
}
