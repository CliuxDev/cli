// SPDX-License-Identifier: Apache-2.0
import type { Checked } from '../commands/plugins-check.ts'
import type { Scope } from './bridge.ts'
import type { Field, Values } from './fields.ts'

type Size = { width: number; height: number }
export interface DevManifest {
  slug: string
  name: string
  version: string
  surfaces: {
    widget?: { entry: string; defaultSize: Size; minSize?: Size; settings?: Field[] }
    consolePage?: { entry: string; title?: string }
  }
  installationSettings?: Field[]
  permissions?: string[]
  network?: { connect?: string[]; img?: string[]; media?: string[] }
}

/** What the page asks for at the start and after each change of a file. */
export interface DevState {
  /** Null while the manifest cannot be read; `checked` says why. */
  manifest: DevManifest | null
  checked: Pick<Checked, 'errors' | 'warnings' | 'advice'>
  /** Where the plugin's files are: another origin, with a path nobody guesses. */
  files: string
  settings: { widget: Values; installation: Values }
  storage: Record<Scope, Record<string, unknown>>
}

/** Ways the real Cliux can answer that are hard to meet on purpose. */
export const MOODS = ['normal', 'slow', 'silent', 'read-only', 'full', 'failing'] as const
export type Mood = (typeof MOODS)[number]
