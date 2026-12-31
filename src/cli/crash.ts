// SPDX-License-Identifier: Apache-2.0
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { VERSION } from '../version.ts'
import { stateFolder } from './places.ts'
import type { Terminal } from './terminal.ts'
import { withoutSecrets } from './text.ts'

/**
 * Writes what went wrong into a file on this computer and says where. It is
 * sent nowhere: the person reads it and decides. The command is named without
 * what was typed after it, and the home folder without its owner's name.
 */
export function reportCrash(error: unknown, command: string | null, env: Terminal['env']): string {
  const lines = [
    `cliux ${VERSION}, Node ${process.version}, ${process.platform} ${process.arch}`,
    `command: ${command ?? 'none'}`,
    '',
    error instanceof Error ? (error.stack ?? error.message) : String(error),
  ]
  const file = join(stateFolder(env), `crash-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`)
  try {
    mkdirSync(stateFolder(env), { recursive: true, mode: 0o700 })
    writeFileSync(file, `${withoutSecrets(lines.join('\n')).replaceAll(homedir(), '~')}\n`, { mode: 0o600 })
    return file
  } catch {
    return '-'
  }
}
