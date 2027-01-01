// SPDX-License-Identifier: Apache-2.0
import { parseArgs } from 'node:util'
import type { AnyCommand } from '../registry.ts'
import type { Words } from '../words/index.ts'
import { Refusal } from './refusal.ts'

/** The flags every command takes. They may stand anywhere, before the command too. */
export const SHARED = ['help', 'json', 'lang', 'version', 'profile'] as const
export interface Shared {
  help: boolean
  json: boolean
  version: boolean
  lang: string | null
  /** Only for a command that asks Cliux something. */
  profile: string | null
}

export interface Flag {
  key: string
  /** As it is typed, without the dashes: 'settings-file'. */
  name: string
  short: string | null
  kind: 'switch' | 'value' | 'list'
  /** The values it takes, when they are few. */
  choices: string[] | null
  required: boolean
  fallback: unknown
  place: boolean
}

type Schema = { type: string; element?: Schema; def: { innerType?: Schema; defaultValue?: unknown; entries?: Record<string, string> } }

export const kebab = (key: string): string => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** What a command takes, read off its schema: the one place its flags are written down. */
export function flagsOf(command: AnyCommand): Flag[] {
  return Object.entries(command.input.shape as unknown as Record<string, Schema>).map(([key, field]) => {
    let schema = field
    let required = true
    let fallback: unknown
    while (schema.def.innerType) {
      required = false
      if (schema.type === 'default') fallback = schema.def.defaultValue
      schema = schema.def.innerType
    }
    return {
      key,
      name: kebab(key),
      short: command.short?.[key] ?? null,
      kind: schema.type === 'boolean' ? 'switch' : schema.type === 'array' ? 'list' : 'value',
      choices: schema.type === 'enum' ? Object.values(schema.def.entries ?? {}) : null,
      required: required && schema.type !== 'boolean',
      fallback,
      place: command.places?.includes(key) ?? false,
    }
  })
}

/** What a place on the line is called where a person reads it. */
export const placeName = (name: string, words: Words): string => words.help.places[name]!

/** Takes the shared flags out, wherever they stand, and parts the words from the flags of the command. */
export function splitWords(typed: readonly string[]): { words: string[]; shared: Shared; rest: string[] } {
  const shared: Shared = { help: false, json: false, version: false, lang: null, profile: null }
  const words: string[] = []
  const rest: string[] = []
  for (let i = 0; i < typed.length; i += 1) {
    const one = typed[i]!
    if (one === '--') {
      rest.push(...typed.slice(i))
      break
    }
    if (one === '--help' || one === '-h') shared.help = true
    else if (one === '--json') shared.json = true
    else if ((one === '--version' || one === '-v') && !words.length) shared.version = true
    else if (one === '--lang') shared.lang = typed[(i += 1)] ?? ''
    else if (one.startsWith('--lang=')) shared.lang = one.slice('--lang='.length)
    else if (one === '--profile') shared.profile = typed[(i += 1)] ?? ''
    else if (one.startsWith('--profile=')) shared.profile = one.slice('--profile='.length)
    else if (one.startsWith('-') && one !== '-') rest.push(one)
    else if (rest.length) rest.push(one)
    else words.push(one)
  }
  return { words, shared, rest }
}

/** What was typed, as the command's own input. Anything that does not fit is a `usage` refusal that names the flag. */
export function readInput(command: AnyCommand, left: string[], rest: string[], words: Words): Record<string, unknown> {
  const flags = flagsOf(command)
  const named = flags.filter((flag) => !flag.place)
  const options = Object.fromEntries(
    named.map((flag) => [flag.name, { type: flag.kind === 'switch' ? ('boolean' as const) : ('string' as const), ...(flag.kind === 'list' ? { multiple: true } : {}), ...(flag.short ? { short: flag.short } : {}) }])
  )
  const usage = (what: string, next?: string) => new Refusal('usage', { what }, next ? { next } : {})

  let parsed: { values: Record<string, unknown>; positionals: string[] }
  try {
    parsed = parseArgs({ args: [...left, ...rest], options, allowPositionals: true, strict: true }) as typeof parsed
  } catch (error) {
    const flag = /'(-[^' <]+)/.exec((error as Error).message)?.[1]?.split(',')[0] ?? ''
    if ((error as { code?: string }).code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') {
      const close = nearest(flag.replace(/^-+/, ''), [...named.map((one) => one.name), ...SHARED])
      throw usage(words.usage.unknownFlag(flag, close ? `--${close}` : null))
    }
    throw usage(words.usage.flagValue(flag))
  }

  const raw: Record<string, unknown> = {}
  for (const flag of named) if (parsed.values[flag.name] !== undefined) raw[flag.key] = parsed.values[flag.name]
  const places = flags.filter((flag) => flag.place)
  places.forEach((flag, at) => {
    const said = flag.kind === 'list' ? parsed.positionals.slice(at) : parsed.positionals[at]
    if (said !== undefined && said.length) raw[flag.key] = said
  })
  const most = places.some((flag) => flag.kind === 'list') ? Infinity : places.length
  if (parsed.positionals.length > most) throw usage(words.usage.tooMany(parsed.positionals[places.length]!))

  const read = command.input.safeParse(raw)
  if (read.success) return read.data
  const issue = read.error.issues[0]!
  const flag = flags.find((one) => one.key === issue.path[0])
  const name = flag ? (flag.place ? `<${placeName(flag.name, words)}>` : `--${flag.name}`) : String(issue.path[0] ?? '')
  if (flag && raw[flag.key] === undefined) throw usage(words.usage.missing(name))
  throw usage(flag?.choices ? words.usage.oneOf(name, flag.choices.join(', ')) : words.usage.badValue(name, String(raw[flag?.key ?? ''] ?? '')))
}

/** How many letters have to change to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

/** The known word that was most likely meant, or null. */
export function nearest(said: string, known: readonly string[]): string | null {
  const best = known.map((one) => ({ one, far: distance(said, one) })).sort((a, b) => a.far - b.far)[0]
  return best && best.far <= Math.max(1, Math.floor(said.length / 3)) ? best.one : null
}
