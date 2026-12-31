// SPDX-License-Identifier: Apache-2.0
import { takesProfile, type AnyCommand } from '../registry.ts'
import type { Words } from '../words/index.ts'
import { flagsOf, type Flag } from './input.ts'
import { bold, columns, faint } from './text.ts'

const about = (command: AnyCommand, words: Words) => words.commands[command.name as keyof Words['commands']]
export const summaryOf = (command: AnyCommand, words: Words): string => about(command, words).summary
/** What has to be known before it is used and is not seen from its flags; null for most. */
export const moreOf = (command: AnyCommand, words: Words): string | null => (about(command, words) as { about?: string }).about ?? null
export const meaningOf = (command: AnyCommand, flag: Flag, words: Words): string => (about(command, words).input as Record<string, string>)[flag.key] ?? ''

const typedAs = (flag: Flag) => `${flag.short ? `-${flag.short}, ` : ''}--${flag.name}${flag.kind === 'switch' ? '' : ` <${flag.choices?.join('|') ?? 'value'}>`}`
const placeAs = (flag: Flag) => {
  const name = flag.kind === 'list' ? `${flag.name}...` : flag.name
  return flag.required ? `<${name}>` : `[${name}]`
}

const list = (commands: readonly AnyCommand[], words: Words) => columns(commands.map((one) => [bold(one.name), summaryOf(one, words)] as const))
const shared = (words: Words, profile = false) => columns([
  ...(profile ? [['--profile <name>', words.help.shared.profile] as const] : []),
  ['-h, --help', words.help.shared.help],
  ['--json', words.help.shared.json],
  ['--lang <en|tr>', words.help.shared.lang],
  ['-v, --version', words.help.shared.version],
])

export function overview(commands: readonly AnyCommand[], words: Words): string {
  return [
    words.help.about,
    '',
    `${words.help.usage} cliux <${words.help.command}> [${words.help.flags}]`,
    '',
    words.help.commands,
    list(commands, words),
    '',
    words.help.everywhere,
    shared(words),
    '',
    faint(words.help.more),
  ].join('\n')
}

export const groupHelp = (group: string, commands: readonly AnyCommand[], words: Words): string =>
  [`${words.help.usage} cliux ${group} <${words.help.command}>`, '', list(commands, words)].join('\n')

/** How it is typed, with all it takes, in one line. */
export const usageOf = (command: AnyCommand): string => {
  const flags = flagsOf(command)
  return ['cliux', command.name, ...flags.filter((flag) => flag.place).map(placeAs), ...flags.filter((flag) => !flag.place).map((flag) => (flag.required ? typedAs(flag) : `[${typedAs(flag)}]`))].join(' ')
}

const fallbackOf = (flag: Flag, words: Words) => (flag.fallback === undefined || flag.kind === 'switch' || String(flag.fallback) === '' ? '' : `(${words.help.unless} ${String(flag.fallback)})`)
/** What it takes, as it is typed, and what each means. */
export const takesOf = (command: AnyCommand, words: Words): Array<[typed: string, meaning: string]> =>
  flagsOf(command)
    .sort((a, b) => Number(!!b.place) - Number(!!a.place))
    .map((flag) => [flag.place ? placeAs(flag) : typedAs(flag), [meaningOf(command, flag, words), fallbackOf(flag, words)].filter(Boolean).join(' ')])

export function commandHelp(command: AnyCommand, words: Words): string {
  const flags = flagsOf(command)
  const places = flags.filter((flag) => flag.place)
  const named = flags.filter((flag) => !flag.place)
  const meaning = (flag: Flag) => {
    const fallback = fallbackOf(flag, words)
    return meaningOf(command, flag, words) + (fallback && ` ${faint(fallback)}`)
  }
  const more = moreOf(command, words)
  return [
    summaryOf(command, words),
    ...(more ? ['', more] : []),
    '',
    `${words.help.usage} cliux ${[command.name, ...places.map(placeAs), named.length ? `[${words.help.flags}]` : ''].filter(Boolean).join(' ')}`,
    ...(places.length ? ['', columns(places.map((flag) => [placeAs(flag), meaning(flag)] as const))] : []),
    ...(named.length ? ['', words.help.flagsTitle, columns(named.map((flag) => [typedAs(flag), meaning(flag)] as const))] : []),
    '',
    words.help.everywhere,
    shared(words, takesProfile(command)),
    '',
    words.help.examples,
    ...command.examples.map((one) => `  ${one}`),
  ].join('\n')
}
