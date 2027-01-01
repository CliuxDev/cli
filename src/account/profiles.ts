// SPDX-License-Identifier: Apache-2.0
import { join } from 'node:path'
import { configFolder } from '../cli/places.ts'
import type { Terminal } from '../cli/terminal.ts'
import { readSettings, writeSettings } from './files.ts'
import type { Place } from './key-store.ts'

/** One account on this computer. The key is not in here, only where it lies. */
export interface Profile {
  email: string
  /** The server it was made at. Its key is sent to no other. */
  server: string
  /** What the person called this computer when they agreed. */
  device: string
  kept: Place
  /** When it ends whatever happens, as the server said. */
  endsAt: string
}

interface Settings {
  version: 1
  current: string | null
  profiles: Record<string, Profile>
  /** Sites something was changed on from here before, by profile: the first time asks. */
  known: Record<string, string[]>
}

const fileOf = (env: Terminal['env']) => join(configFolder(env), 'accounts.json')
/** A profile is named by a person, and `constructor` is a name: only what was written down is there. */
const named = <T>(written: Record<string, T> = {}): Record<string, T> => Object.assign(Object.create(null), written)

export function settingsOf(env: Terminal['env']): Settings {
  const settings = readSettings<Settings>(fileOf(env)) ?? { version: 1, current: null, profiles: {}, known: {} }
  return { ...settings, profiles: named(settings.profiles), known: named(settings.known) }
}

export function change(env: Terminal['env'], work: (settings: Settings) => void): void {
  const settings = settingsOf(env)
  work(settings)
  writeSettings(fileOf(env), settings)
}
