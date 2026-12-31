// SPDX-License-Identifier: Apache-2.0
import { homedir } from 'node:os'
import { join } from 'node:path'

type Env = Readonly<Record<string, string | undefined>>

/** The person's own settings: never in a project, so a cloned folder cannot bring any. */
export function configFolder(env: Env): string {
  if (env.CLIUX_CONFIG_DIR) return env.CLIUX_CONFIG_DIR
  if (process.platform === 'win32') return join(env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'cliux')
  return join(env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'cliux')
}

/** What the program leaves for itself: reports of a crash. */
export function stateFolder(env: Env): string {
  if (env.CLIUX_CONFIG_DIR) return join(env.CLIUX_CONFIG_DIR, 'state')
  if (process.platform === 'win32') return join(env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'cliux')
  return join(env.XDG_STATE_HOME ?? join(homedir(), '.local', 'state'), 'cliux')
}
