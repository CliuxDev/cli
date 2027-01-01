// SPDX-License-Identifier: Apache-2.0
import { reportCrash } from './cli/crash.ts'
import { onTheWay, silentOn, type Said } from './cli/blocks.ts'
import { commandHelp, everything, groupHelp, overview } from './cli/help.ts'
import { nearest, readInput, splitWords } from './cli/input.ts'
import { nextOf, REASONS, Refusal, sentenceOf } from './cli/refusal.ts'
import type { Terminal } from './cli/terminal.ts'
import { faint, held, unmarked, wrapped } from './cli/text.ts'
import { isNewer, toldToday, updateOf } from './cli/update.ts'
import { VERSION } from './version.ts'
import { takesProfile, type AnyCommand, type Context } from './registry.ts'
import { isLanguage, LANGUAGES, languageOf, wordsOf } from './words/index.ts'

/** One line of JSON when others follow it, a readable document when it stands alone. What we mark bold with is data like any other here, and is written so that nothing takes it for a mark. */
const json = (value: unknown, line: boolean) => JSON.stringify(value, null, line ? undefined : 2).replace(/[\ufdd0-\ufdef]/g, (one) => `\\u${one.charCodeAt(0).toString(16)}`)

export interface Program {
  commands: readonly AnyCommand[]
  /** How the next command is typed by whoever ran this one. */
  typedAs: string
  /** Where the program lies, by which it is known how it was installed. */
  path?: string
}

/** Runs what was typed and answers with the exit code. Nothing in here ends the process. */
export async function run(typed: readonly string[], terminal: Terminal, program: Program): Promise<number> {
  const { commands } = program
  const { words: typedWords, shared, rest } = splitWords(typed)
  const language = languageOf(shared.lang, terminal.env)
  const words = wordsOf(language)
  const paper = shared.json ? silentOn(terminal) : terminal.paper(words)
  /** What is asked about the program itself is for a person, whatever else is on the line. */
  const beside = shared.json ? terminal.paper(words) : paper
  const help = (said: Said): number => {
    beside.tell(said)
    beside.close()
    return 0
  }
  let told = 0
  let newest: string | null = null
  /** For a person who looks at the window, after everything else: it is never in the way of a program or of an answer. */
  const speakOfNewest = () => {
    if (newest === null || !terminal.window || !isNewer(newest, VERSION) || toldToday(terminal.env)) return
    terminal.window.write(`\n${wrapped(faint(words.newer(newest, held(context.update))), Math.min(terminal.window.columns, 100) - 1).join('\n')}\n`)
  }
  const context: Context = {
    terminal,
    words,
    language,
    typedAs: program.typedAs,
    json: shared.json,
    profile: shared.profile,
    paper,
    update: updateOf(program.path ?? process.argv[1] ?? ''),
    newest: (version) => void (newest = version),
    event(name, data = {}) {
      told += 1
      if (shared.json) terminal.result(json({ event: name, ...data }, true))
    },
  }

  if (shared.version) {
    terminal.result(VERSION)
    return 0
  }

  let chosen: AnyCommand | null = null
  try {
    if (shared.lang !== null && !isLanguage(shared.lang)) throw new Refusal('usage', { what: words.usage.oneOf('--lang', LANGUAGES.join(', ')) })
    const found = commandIn(typedWords, commands)
    if (!found) {
      if (!typedWords.length && !rest.length) {
        const { window } = terminal
        if (window?.keyboard && terminal.asks && !shared.json && !shared.help) {
          const { fits, home } = await import('./home/index.ts')
          const flags = [...(shared.lang === null ? [] : ['--lang', shared.lang]), ...(shared.profile === null ? [] : ['--profile', shared.profile])]
          if (fits(window)) {
            const exit = await home(context, window, (typed) => run(typed, terminal, program), flags)
            speakOfNewest()
            return exit
          }
        }
        return help(window ? overview(commands, words) : everything(commands, words))
      }
      const group = commands.filter((one) => one.name.startsWith(`${typedWords[0]} `))
      if (group.length && typedWords.length === 1) {
        if (shared.help) return help(groupHelp(typedWords[0]!, group, words))
        beside.tell(onTheWay(groupHelp(typedWords[0]!, group, words)))
        throw new Refusal('usage', { what: words.usage.groupAlone(typedWords[0]!) })
      }
      throw unknownCommand(typedWords, commands, words)
    }
    chosen = found.command
    if (shared.help) return help(commandHelp(chosen, words))
    if (shared.profile !== null && !takesProfile(chosen)) throw new Refusal('usage', { what: words.usage.unknownFlag('--profile', null) })
    if (shared.profile === '') throw new Refusal('usage', { what: words.usage.flagValue('--profile') })
    const input = readInput(chosen, found.left, rest, words)
    const work = await chosen.work()
    const data = chosen.output.parse(await work.run(input, context))
    if (shared.json) terminal.result(json({ status: 'ok', data }, told > 0))
    else {
      paper.tell(work.show?.(data, context) ?? [])
      paper.close()
      speakOfNewest()
    }
    return 0
  } catch (error) {
    const refusal = error instanceof Refusal ? error : new Refusal('unexpected', { report: reportCrash(error, chosen?.name ?? null, terminal.env) })
    const { exit, retryable } = REASONS[refusal.reason]
    const message = sentenceOf(refusal, words)
    const next = refusal.next ?? (refusal.reason === 'usage' && chosen ? `cliux ${chosen.name} --help` : null)
    if (shared.json) {
      terminal.result(json({ status: 'failed', reason: refusal.reason, message: unmarked(message), next, retryable, requestId: null, ...(refusal.data === undefined ? {} : { data: refusal.data }) }, told > 0))
    } else {
      if (refusal.data !== undefined && chosen) paper.tell((await chosen.work()).show?.(refusal.data as never, context) ?? [])
      // A program is told only what was worked out for this very case.
      paper.fail({ message, next: next ?? (refusal.reason === 'upgrade_required' ? context.update : nextOf(refusal)), stopped: refusal.reason === 'cancelled' })
      paper.close()
      speakOfNewest()
    }
    return exit
  }
}

/** The command with the longest name that what was typed starts with, and the words after it. */
function commandIn(typed: readonly string[], commands: readonly AnyCommand[]): { command: AnyCommand; left: string[] } | null {
  for (let count = Math.min(typed.length, 3); count > 0; count -= 1) {
    const command = commands.find((one) => one.name === typed.slice(0, count).join(' '))
    if (command) return { command, left: typed.slice(count) }
  }
  return null
}

function unknownCommand(typed: readonly string[], commands: readonly AnyCommand[], words: Context['words']): Refusal {
  const said = typed.slice(0, 2).join(' ')
  const names = commands.map((one) => one.name)
  const close = nearest(said, names) ?? nearest(typed[0] ?? '', names)
  return new Refusal('usage', { what: words.usage.unknownCommand(typed.length ? said : '') }, { next: close ? `cliux ${close} --help` : 'cliux --help' })
}
