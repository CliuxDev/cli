// SPDX-License-Identifier: Apache-2.0
import fastStringWidth from 'fast-string-width'

/*
  Everything that reaches the terminal passes `shown`. A site's name, a file's
  name or a server's sentence may hold characters a terminal obeys: they move
  the cursor, rewrite lines above, or turn the reading direction around. None
  of them is let through. Our own bold and colour are written with marks
  that become codes only here, after the cleaning. They are code points that
  stand for no letter. Something from outside that holds one all the same
  colours itself at most: what it opens is closed where its text ends.
*/
const OBEYED = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g
const MARKS = { bold: '\ufdd0', faint: '\ufdd1', bad: '\ufdd2', good: '\ufdd4', changed: '\ufdd5', brand: '\ufdd6', picked: '\ufdd7', end: '\ufdd3' }
const ANY_MARK = /[\ufdd0-\ufdd7]/g
/** A space a line does not end at: a command or a date is read, and copied, as one. */
const HELD = '\ufdd8'
export const held = (text: string): string => text.replaceAll(' ', HELD)
/*
  The colours are the terminal's own, so they fit whatever background somebody
  chose. Only the brand has one of its own, as near as the terminal can come.
*/
/** A command in a faint sentence is not faint: bold ends that first. */
const CODES: Record<string, string> = { [MARKS.bold]: '22;1', [MARKS.faint]: '2', [MARKS.bad]: '31', [MARKS.good]: '32', [MARKS.changed]: '33', [MARKS.brand]: '95', [MARKS.picked]: '7', [MARKS.end]: '0' }
const BRAND: Record<number, string> = { 8: '38;5;201', 24: '38;2;255;0;243' }
/** How many bits of colour are shown; `true` for the sixteen every terminal has. */
export type Colour = boolean | 4 | 8 | 24

/** One inside another ends where it ends, and the outer one goes on. */
const marked = (mark: string) => (text: string) => `${mark}${text.replaceAll(MARKS.end, MARKS.end + mark)}${MARKS.end}`
export const bold = marked(MARKS.bold)
export const faint = marked(MARKS.faint)
export const bad = marked(MARKS.bad)
export const good = marked(MARKS.good)
export const changed = marked(MARKS.changed)
export const brand = marked(MARKS.brand)
/** The line somebody is on, in a list they move through. */
export const picked = marked(MARKS.picked)
/** What can be typed as it stands, in the middle of a sentence. */
export const typed = (command: string): string => bold(held(command))

const secrets = new Set<string>()
/** From here on this value is never printed, wherever it turns up. */
export function hide(secret: string): void {
  if (secret.length >= 6) secrets.add(secret)
}

/** Shapes of keys we know, for the ones nobody told us about. */
const KEYS = /\b(?:cxwh_[\w-]{8,}|(?:sk|rk|pk|ak|whsec)_(?:live_|test_)?[\w-]{12,}|gh[pousr]_\w{20,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]{6,})/g

export function withoutSecrets(text: string): string {
  for (const secret of secrets) text = text.replaceAll(secret, '[hidden]')
  return text.replace(KEYS, '[hidden]')
}

/** As it is on screen: what a terminal obeys taken out, a tab as wide as it is counted. */
const clean = (text: string): string => text.replace(/\r\n/g, '\n').replace(OBEYED, '')
/** With nothing left open at its end. */
const closed = (text: string): string => (/[\ufdd0-\ufdd7]/.test(text) && text.match(ANY_MARK)!.at(-1) !== MARKS.end ? text + MARKS.end : text)
export const unmarked = (text: string): string => text.replace(ANY_MARK, '').replaceAll(HELD, ' ')

export function shown(text: string, colour: Colour): string {
  return withoutSecrets(closed(clean(text)).replaceAll(HELD, ' ')).replace(ANY_MARK, (mark) => (colour === false ? '' : `\u001b[${(mark === MARKS.brand && BRAND[Number(colour)]) || CODES[mark]!}m`))
}

/** The width of a text on screen. */
export const widthOf = (text: string): number => fastStringWidth(unmarked(clean(text)))
export const padded = (text: string, width: number): string => text + ' '.repeat(Math.max(0, width - widthOf(text)))

/**
 * A text in lines no wider than `width`. Each keeps the indent of the line it
 * came from, a word is cut only when it fits no line, and bold or colour that
 * reaches over an end goes on after it.
 */
export function wrapped(text: string, width: number): string[] {
  return clean(text)
    .replaceAll('\t', '  ')
    .split('\n')
    .flatMap((line) => wrappedLine(line, Math.max(1, width)))
}

/** What is cut can neither be opened nor copied, so an address or a path is left whole for the terminal to fold. */
const WHOLE = /^["(]?(?:https?:\/\/|\/\w|[A-Za-z]:\\)/
function wrappedLine(line: string, width: number, whole = WHOLE): string[] {
  const indent = /^ */.exec(unmarked(line))![0].slice(0, Math.floor(width / 2))
  const room = width - indent.length
  const lines: string[] = []
  let [now, wide, on] = ['', 0, '']
  const end = () => {
    lines.push(now.replace(/ +(?=[\ufdd0-\ufdd7]*$)/, '') + (on && MARKS.end))
    now = indent + on
    wide = indent.length
  }
  const put = (part: string, more: number) => {
    now += part
    wide += more
  }
  const parts = (text: string): string[] => (text.match(/[\ufdd0-\ufdd7]| +|[^ \ufdd0-\ufdd7]+/g) ?? []).flatMap((part) => (part.includes(HELD) && widthOf(part) > room ? parts(part.replaceAll(HELD, ' ')) : [part]))
  for (const part of parts(line)) {
    const more = widthOf(part)
    if (part in CODES) {
      on = part === MARKS.end ? '' : part
      now += part
    } else if (wide + more <= width) put(part, more)
    // A space at an end is the end.
    else if (part[0] === ' ') end()
    else {
      if (wide > indent.length) end()
      for (const letter of more > room && !whole.test(part) ? lettersOf(part) : [part]) {
        const one = widthOf(letter)
        if (wide + one > width && wide > indent.length) end()
        put(letter, one)
      }
    }
  }
  return [...lines, now + (on && MARKS.end)]
}
/** As somebody counts them: a flag or a family is one. */
const lettersOf = (text: string): string[] => Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)

/** As much of it as fits on one line, with a sign where it goes on. */
export function cut(text: string, width: number, sign = '...'): string {
  const line = clean(text).replace(/\s+/g, ' ').trim()
  if (widthOf(line) <= width) return closed(line)
  const [first = ''] = wrappedLine(line.replaceAll(' ', '\u00a0'), Math.max(1, width - widthOf(sign)), /^$/)
  return first.replaceAll('\u00a0', ' ').replace(/\ufdd3?$/, '') + sign + (/[\ufdd0-\ufdd7]/.test(first) ? MARKS.end : '')
}

/** The beginning of a text that may be long, on one line. */
export function shortly(text: string, most = 60): string {
  const letters = [...text.replace(/\s+/g, ' ').trim()]
  return letters.length > most ? `${letters.slice(0, most - 3).join('')}...` : letters.join('')
}

/** Two columns, the first as wide as its widest. */
export function columns(rows: ReadonlyArray<readonly [string, string]>, indent = 2): string {
  const width = Math.max(0, ...rows.filter(([, right]) => right).map(([left]) => widthOf(left)))
  return rows.map(([left, right]) => `${' '.repeat(indent)}${right ? `${padded(left, width)}  ${right}` : left}`).join('\n')
}

/** Over a list: bold, unless it says itself what of it is. */
export const headed = (text: string): string => (unmarked(text) === text ? bold(text) : text)

/** A website by the names it goes by: its site's, and its own where that is another. */
export const nameOf = ({ site, website }: { site: { name: string }; website: { name: string } }): string => (site.name === website.name ? site.name : `${site.name} / ${website.name}`)
/** The same, with the one of the site in front. */
export const titled = (one: { site: { name: string }; website: { name: string } }): string => nameOf(one).replace(one.site.name, () => bold(one.site.name))
