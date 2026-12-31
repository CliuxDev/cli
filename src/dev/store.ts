// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import { OWN, own, refuseLinks } from '../project/inside.ts'
import { Refused, type Scope } from './bridge.ts'

type Kept = {
  settings: { widget: Record<string, unknown>; installation: Record<string, unknown> }
  storage: Record<Scope, Record<string, unknown>>
}
const nothing = (): Kept => ({ settings: { widget: {}, installation: {} }, storage: { public: {}, console: {} } })
const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value))

/** Text the real storage cannot hold: half a letter pair, or a NUL. */
const holds = (value: unknown): boolean =>
  typeof value === 'string' ? value.isWellFormed() && !value.includes('\0') : value === null || typeof value !== 'object' || Object.entries(value).flat().every(holds)

const FILE = 'dev.json'

/**
 * What the plugin was given and what it saved, kept in `.cliux/dev.json` of its
 * own folder so it is there again tomorrow. The upload leaves that folder out.
 */
export class DevStore {
  readonly #folder: string
  readonly #kept: Kept

  constructor(folder: string) {
    this.#folder = folder
    this.#kept = nothing()
    // Before it is read: what lies behind a link would be told to the plugin.
    refuseLinks(folder, `${OWN}/${FILE}`)
    try {
      const read = JSON.parse(readFileSync(join(folder, OWN, FILE), 'utf8')) as Partial<Kept>
      Object.assign(this.#kept.settings, read.settings)
      Object.assign(this.#kept.storage, read.storage)
    } catch {
      // None yet, or one that was broken by hand: we start empty.
    }
  }

  get settings(): Kept['settings'] {
    return this.#kept.settings
  }
  get storage(): Kept['storage'] {
    return this.#kept.storage
  }

  saveSettings(of: keyof Kept['settings'], values: Record<string, unknown>): void {
    this.#kept.settings[of] = values
    this.#write()
  }

  set(scope: Scope, key: string, value: unknown): void {
    if (!holds(value)) throw new Refused('bad-params', 'value cannot contain a NUL character or an unpaired surrogate')
    const { maxKeys, maxBytes } = platform.storage[scope]
    const others = Object.entries(this.#kept.storage[scope]).filter(([one]) => one !== key)
    if (others.length >= maxKeys) throw new Refused('quota-exceeded', `This scope holds at most ${maxKeys} keys.`)
    if (others.reduce((sum, [, one]) => sum + bytesOf(one), bytesOf(value)) > maxBytes) throw new Refused('quota-exceeded', `This scope holds at most ${maxBytes / 1024} KiB.`)
    this.#kept.storage[scope] = { ...this.#kept.storage[scope], [key]: value }
    this.#write()
  }

  delete(scope: Scope, key: string): void {
    delete this.#kept.storage[scope][key]
    this.#write()
  }

  clear(): void {
    this.#kept.storage = nothing().storage
    this.#write()
  }

  #write(): void {
    own(this.#folder, FILE, `${JSON.stringify(this.#kept, null, 2)}\n`)
  }
}
