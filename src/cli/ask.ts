// SPDX-License-Identifier: Apache-2.0
import type { Context } from '../registry.ts'
import type { Area } from './blocks.ts'
import { keysOf, type Key } from './keys.ts'
import { Refusal } from './refusal.ts'
import { bad, bold, cut, faint, picked, widthOf, wrapped } from './text.ts'

/** Nobody answers a question in a script, so there the missing flag is named instead. */
function mustBeAsked({ terminal, json, words }: Context, flag: string): void {
  if (json || !terminal.asks) throw new Refusal('usage', { what: words.usage.missing(flag) })
}

interface Drawn<T> {
  /** What is on screen now: the question and what is below it. */
  lines(area: Area): string[]
  /** What a key does. An answer ends it. */
  key(key: Key): { answer: T; said: string } | undefined
}
const ASKS = '?'

/** One question at a time, answered with keys where it is drawn and with a line where it is not. */
async function put<T>(context: Context, one: { flag: string; question: string }, drawn: Drawn<T>, line: (typed: (prompt: string) => Promise<string>) => Promise<T>): Promise<T> {
  mustBeAsked(context, one.flag)
  return context.paper.aside(async (area) => {
    const keyboard = area?.window.keyboard
    if (!area || !keyboard) {
      const { typed } = context.terminal
      if (!typed) throw new Refusal('usage', { what: context.words.usage.missing(one.flag) })
      return line(async (prompt) => {
        const said = await typed(`${prompt} `)
        if (said === null) throw new Refusal('cancelled')
        return said.trim()
      })
    }
    const question = (said = '') => wrapped(`${bold(one.question)}${said && `  ${said}`}`, area.width)
    const paint = () => area.paint(bold(ASKS), [...question(), ...drawn.lines(area)])
    return new Promise<T>((answered, failed) => {
      const quiet = area.window.onResize(paint)
      const over = (said: string) => {
        quiet()
        silence()
        area.stay(faint(ASKS), question(said))
      }
      const silence = keysOf(keyboard, (key) => {
        if (key.name === 'stop' || key.name === 'escape') {
          over(faint(context.words.asked.left))
          return failed(new Refusal('cancelled'))
        }
        const given = drawn.key(key)
        if (!given) return paint()
        over(given.said)
        answered(given.answer)
      })
      paint()
    })
  })
}

/** A few words somebody writes. */
export function ask(context: Context, one: { flag: string; question: string; example?: string; wrong: (text: string) => string | null }): Promise<string> {
  const { asked: say } = context.words
  let [before, after]: [string[], string[]] = [[], []]
  let wrong: string | null = null
  const all = () => [...before, ...after].join('').trim()
  return put(
    context,
    one,
    {
      lines: ({ width }) => [
        before.length || after.length ? wrapped(`${before.join('')}${picked(after[0] ?? ' ')}${after.slice(1).join('')}`, width).join('\n') : `${picked(' ')}${one.example ? faint(cut(one.example, width - 1)) : ''}`,
        ...(wrong === null ? ['', faint(cut(say.write, width))] : ['', ...wrapped(bad(wrong), width)]),
      ],
      key({ name, text }) {
        if (name === 'return') {
          wrong = one.wrong(all())
          return wrong === null ? { answer: all(), said: all() } : undefined
        }
        wrong = null
        if (text) before.push(...text)
        else if (name === 'backspace') before.pop()
        else if (name === 'delete') after.shift()
        else if (name === 'clear') before = []
        else if (name === 'left' && before.length) after.unshift(before.pop()!)
        else if (name === 'right' && after.length) before.push(after.shift()!)
        else if (name === 'home') [before, after] = [[], [...before, ...after]]
        else if (name === 'end') [before, after] = [[...before, ...after], []]
        return undefined
      },
    },
    async (typed) => {
      for (;;) {
        const said = await typed(`${one.question}${one.example ? ` (${one.example})` : ''}`)
        const why = one.wrong(said)
        if (why === null) return said
        context.terminal.say(why)
      }
    }
  )
}

/** A yes or a no. A no ends the command as Ctrl+C does. */
export async function agree(context: Context, one: { flag: string; question: string }): Promise<void> {
  const { yes, no, asked: say } = context.words
  const letters = (word: string, english: string) => new Set([word[0]!.toLowerCase(), english])
  const [yesses, noes] = [letters(yes, 'y'), letters(no, 'n')]
  let on = false
  const answer = (agreed: boolean) => ({ answer: agreed, said: agreed ? yes : no })
  const agreed = await put(
    context,
    one,
    {
      lines: ({ width, window: { signs } }) => [[yes, no].map((word, at) => (on === !at ? bold(`${signs.on} ${word}`) : faint(`${signs.off} ${word}`))).join('    '), '', faint(cut(say.agree([...yesses][0]!, [...noes][0]!), width))],
      key({ name, text }) {
        if (name === 'return') return answer(on)
        const letter = text.toLowerCase()
        if (yesses.has(letter)) return answer(true)
        if (noes.has(letter)) return answer(false)
        if (['left', 'right', 'up', 'down', 'tab', 'space'].includes(name)) on = !on
        return undefined
      },
    },
    async (typed) => yesses.has((await typed(`${one.question} (${[...yesses][0]}/${[...noes][0]!.toUpperCase()})`)).slice(0, 1).toLowerCase())
  )
  if (!agreed) throw new Refusal('cancelled')
}

/** This many are shown at once. */
const SHOWN = 8

/** One of several. Of many, those are left that hold what is written. */
export function choose<Value extends string>(context: Context, one: { flag: string; question: string; options: ReadonlyArray<{ value: Value; label: string }> }): Promise<Value> {
  const { asked: say } = context.words
  const finds = one.options.length > SHOWN
  let [at, search] = [0, '']
  const plain = (text: string) => text.toLocaleLowerCase(context.language)
  const fitting = () => one.options.filter(({ label }) => plain(label).includes(plain(search)))
  return put(
    context,
    one,
    {
      lines({ width, window: { signs } }) {
        const fit = fitting()
        const from = Math.max(0, Math.min(at - (SHOWN >> 1), fit.length - SHOWN))
        const left = fit.length - from - SHOWN
        return [
          ...(finds ? [`${faint(say.search)} ${search}${picked(' ')}`] : []),
          ...fit.slice(from, from + SHOWN).map(({ label }, i) => (from + i === at ? bold(`${signs.at} ${cut(label, width - 2, signs.more)}`) : `  ${cut(label, width - 2, signs.more)}`)),
          ...(fit.length ? [] : [faint(say.nothing)]),
          ...(left > 0 ? [faint(`  ${say.more(left)}`)] : []),
          '',
          faint(cut(finds ? say.find : say.choose, width)),
        ]
      },
      key({ name, text }) {
        const fit = fitting()
        if (name === 'return') {
          const one = fit[at]
          return one && { answer: one.value, said: one.label }
        }
        const step = name === 'down' || (!finds && text === 'j') ? 1 : name === 'up' || (!finds && text === 'k') ? -1 : 0
        if (step) at = (at + step + fit.length) % Math.max(1, fit.length)
        else if (finds && (text || name === 'backspace' || name === 'clear')) [at, search] = [0, name === 'clear' ? '' : text ? search + text : [...search].slice(0, -1).join('')]
        return undefined
      },
    },
    async (typed) => {
      context.terminal.say(one.options.map(({ label }, i) => `${String(i + 1).padStart(widthOf(String(one.options.length)))}  ${label}`).join('\n'))
      for (;;) {
        const chosen = one.options[Number(await typed(`${one.question} (1-${one.options.length})`)) - 1]
        if (chosen) return chosen.value
      }
    }
  )
}
