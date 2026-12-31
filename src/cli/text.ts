// SPDX-License-Identifier: Apache-2.0

/*
  Everything that reaches the terminal passes `shown`. A site's name, a file's
  name or a server's sentence may hold characters a terminal obeys: they move
  the cursor, rewrite lines above, or turn the reading direction around. None
  of them is let through. Our own bold and colour are written with four marks
  that become codes only here, after the cleaning.
*/
const OBEYED = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g
const MARKS = { bold: '\ue000', faint: '\ue001', bad: '\ue002', end: '\ue003' }
const CODES: Record<string, string> = { [MARKS.bold]: '\u001b[1m', [MARKS.faint]: '\u001b[2m', [MARKS.bad]: '\u001b[31m', [MARKS.end]: '\u001b[0m' }

const marked = (mark: string) => (text: string) => `${mark}${text}${MARKS.end}`
export const bold = marked(MARKS.bold)
export const faint = marked(MARKS.faint)
export const bad = marked(MARKS.bad)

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

export function shown(text: string, colour: boolean): string {
  return withoutSecrets(text.replace(/\r\n/g, '\n').replace(OBEYED, '')).replace(/[\ue000-\ue003]/g, (mark) => (colour ? CODES[mark]! : ''))
}

/** The width of a text on screen, near enough to line up a list. */
export const widthOf = (text: string): number => [...text.replace(/[\ue000-\ue003]/g, '')].length
export const padded = (text: string, width: number): string => text + ' '.repeat(Math.max(0, width - widthOf(text)))

/** The beginning of a text that may be long, on one line. */
export function shortly(text: string, most = 60): string {
  const letters = [...text.replace(/\s+/g, ' ').trim()]
  return letters.length > most ? `${letters.slice(0, most - 3).join('')}...` : letters.join('')
}

/** Two columns, the first as wide as its widest. */
export function columns(rows: ReadonlyArray<readonly [string, string]>, indent = 2): string {
  const width = Math.max(0, ...rows.map(([left]) => widthOf(left)))
  return rows.map(([left, right]) => `${' '.repeat(indent)}${right ? `${padded(left, width)}  ${right}` : left}`).join('\n')
}

/** A website by the names it goes by: its site's, and its own where that is another. */
export const titled = ({ site, website }: { site: { name: string }; website: { name: string } }): string => (site.name === website.name ? bold(site.name) : `${bold(site.name)} / ${website.name}`)
