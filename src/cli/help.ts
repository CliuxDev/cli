// SPDX-License-Identifier: Apache-2.0
import { takesProfile, type AnyCommand } from '../registry.ts'
import { VERSION } from '../version.ts'
import type { Words } from '../words/index.ts'
import { about, last, page, rows, text, type Block, type Row, type Said } from './blocks.ts'
import { flagsOf, placeName, type Flag } from './input.ts'
import { bold, faint, held } from './text.ts'

/** What belongs together, by the first word of each command: the order somebody meets them in. */
export const GROUPS = {
  start: ['login', 'logout', 'whoami', 'profiles', 'sites', 'link', 'status', 'open'],
  code: ['code', 'dev'],
  content: ['content', 'seo', 'export'],
  live: ['preview', 'publish', 'versions', 'rollback'],
  plugins: ['plugins'],
  records: ['changes', 'deliveries'],
  tools: ['webhooks', 'agents', 'doctor', 'completion', 'commands'],
} as const satisfies Record<string, readonly string[]>
type Group = keyof typeof GROUPS
const firstOf = (command: AnyCommand) => command.name.split(' ')[0]!
const grouped = (commands: readonly AnyCommand[]) => (Object.entries(GROUPS) as Array<[Group, readonly string[]]>).map(([group, first]) => ({ group, those: commands.filter((one) => first.includes(firstOf(one))) })).filter(({ those }) => those.length)

const aboutIt = (command: AnyCommand, words: Words) => words.commands[command.name as keyof Words['commands']]
export const summaryOf = (command: AnyCommand, words: Words): string => aboutIt(command, words).summary
/** What has to be known before it is used and is not seen from its flags; null for most. */
export const moreOf = (command: AnyCommand, words: Words): string | null => (aboutIt(command, words) as { about?: string }).about ?? null
export const meaningOf = (command: AnyCommand, flag: Flag, words: Words): string => (aboutIt(command, words).input as Record<string, string>)[flag.key] ?? ''

const typedAs = (flag: Flag, words?: Words) => `${flag.short ? `-${flag.short}, ` : ''}--${flag.name}${flag.kind === 'switch' ? '' : ` <${flag.choices?.join('|') ?? words?.help.value ?? 'value'}>`}`
const placeAs = (flag: Flag, words?: Words) => {
  const name = `${words ? placeName(flag.name, words) : flag.name}${flag.kind === 'list' ? '...' : ''}`
  return flag.required ? `<${name}>` : `[${name}]`
}

const list = (commands: readonly AnyCommand[], words: Words, width = 0): Row[] => commands.map((one) => [one.name.padEnd(width), summaryOf(one, words)])
const shared = (words: Words, profile = false): Block => {
  const { help } = words
  return rows([...(profile ? [[`--profile <${placeName('name', words)}>`, help.shared.profile] as const] : []), ['-h, --help', help.shared.help], ['--json', help.shared.json], ['--lang <en|tr>', help.shared.lang], ['-v, --version', help.shared.version]], { head: help.everywhere })
}

/** All there is, with a line about each. */
export function everything(commands: readonly AnyCommand[], words: Words): Said {
  const { help } = words
  const width = Math.max(...commands.map(({ name }) => name.length))
  return [about(''), page([text(help.about), text(`${help.usage} cliux <${help.command}> [${help.flags}]`), ...grouped(commands).map(({ group, those }) => rows(list(those, words, width), { head: help.groups[group] })), shared(words), text(faint(help.more))])]
}

/** The same for somebody at a window, who has to find the one they need: it stays on one screen. */
export function overview(commands: readonly AnyCommand[], words: Words): Said {
  const { help } = words
  // `code pull`, `code push`: the word they share is said once.
  const named = (those: readonly AnyCommand[]) =>
    [...Map.groupBy(those, firstOf)].map(([first, ones]) => held([first, ones.map((one) => one.name.slice(first.length + 1)).join(', ')].filter(Boolean).join(' '))).join('   ')
  return [
    { ...about(''), more: VERSION } as Block,
    text(help.about),
    page([text(`${help.usage} cliux <${help.command}> [${help.flags}]`), rows(grouped(commands).map(({ group, those }) => [bold(help.groups[group]), named(those)])), last(`${help.list}\n${help.more}`, 'result')]),
  ]
}

export const groupHelp = (group: string, commands: readonly AnyCommand[], words: Words): Said => [about(group), page([text(`${words.help.usage} cliux ${group} <${words.help.command}>`), rows(list(commands, words))])]

/** How it is typed, with all it takes, in one line. The same in every language. */
export const usageOf = (command: AnyCommand): string => {
  const flags = flagsOf(command)
  return ['cliux', command.name, ...flags.filter((flag) => flag.place).map((flag) => placeAs(flag)), ...flags.filter((flag) => !flag.place).map((flag) => (flag.required ? typedAs(flag) : `[${typedAs(flag)}]`))].join(' ')
}

const fallbackOf = (flag: Flag, words: Words) => (flag.fallback === undefined || flag.kind === 'switch' || String(flag.fallback) === '' ? '' : `(${words.help.unless} ${String(flag.fallback)})`)
/** What it takes, as it is typed, and what each means. */
export const takesOf = (command: AnyCommand, words: Words): Array<[typed: string, meaning: string]> =>
  flagsOf(command)
    .sort((a, b) => Number(!!b.place) - Number(!!a.place))
    .map((flag) => [flag.place ? placeAs(flag, words) : typedAs(flag, words), [meaningOf(command, flag, words), fallbackOf(flag, words)].filter(Boolean).join(' ')])

export function commandHelp(command: AnyCommand, words: Words): Said {
  const { help } = words
  const flags = flagsOf(command)
  const places = flags.filter((flag) => flag.place)
  const named = flags.filter((flag) => !flag.place)
  const meaning = (flag: Flag) => {
    const fallback = fallbackOf(flag, words)
    return meaningOf(command, flag, words) + (fallback && ` ${faint(fallback)}`)
  }
  const more = moreOf(command, words)
  return [
    about(command.name),
    page([
      text(summaryOf(command, words)),
      more && text(more),
      text(`${help.usage} ${['cliux', command.name, ...places.map((flag) => placeAs(flag, words)), named.length ? `[${help.flags}]` : ''].filter(Boolean).join(' ')}`),
      places.length > 0 && rows(places.map((flag) => [placeAs(flag, words), meaning(flag)])),
      named.length > 0 && rows(named.map((flag) => [typedAs(flag, words), meaning(flag)]), { head: help.flagsTitle }),
      shared(words, takesProfile(command)),
      rows(command.examples.map((one) => [one, '']), { head: help.examples }),
    ]),
  ]
}
