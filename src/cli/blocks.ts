// SPDX-License-Identifier: Apache-2.0
import { typed } from './text.ts'
import type { Window } from './window.ts'

/*
  What a command says, before it is decided how it looks: `plain.ts` writes it
  line by line for a pipe, a program or a screen that is read aloud, `draw.ts`
  for a person who looks at a window. Each thing is said once, here, so neither
  of the two can know something the other does not.
*/

/** The result goes to standard output, everything beside it to standard error. */
type To = 'result' | 'say'
/** What happened to a thing, shown before its name. The words beside it say the same. */
export type Sign = 'new' | 'changed' | 'gone' | 'good' | 'bad' | 'warn' | 'on' | 'off' | 'waits'
export type Row = readonly [left: string, right: string, sign?: Sign | null]

export type Block =
  /** Whose this is: a site, a plugin. `quiet` where the sentences name it as well. */
  | { is: 'title'; name: string; more: string; quiet: boolean; to: To }
  /** What the command was for, and it is done. */
  | { is: 'done'; text: string }
  /** A part of the way there. Only somebody who watches is told. */
  | { is: 'step'; text: string }
  | { is: 'text'; text: string; to: To }
  | { is: 'rows'; head: string; rows: readonly Row[]; to: To; indent: number; signs: 'drawn' | 'always'; facts: boolean }
  | { is: 'patch'; head: string; state: string; file: string; patch: string; sign: Sign }
  /** To be opened or copied, so it is never cut. */
  | { is: 'address'; url: string; to: To }
  /** What comes next, as the last thing that is said. */
  | { is: 'last'; text: string; to: To }
  /** A text in parts, with room between them wherever it is read. */
  | { is: 'page'; said: Said; to: To }
  /** Meant for something else than reading: a script, a request. It stays as it is. */
  | { is: 'raw'; text: string }

/** What is false or empty is left out, so that a list can say under which condition each of it is there. */
export type Said = ReadonlyArray<Block | false | null | undefined | '' | 0>

export const title = (name: string, more = ''): Block => ({ is: 'title', name, more, quiet: false, to: 'result' })
export const about = (name: string): Block => ({ is: 'title', name, more: '', quiet: true, to: 'result' })
export const done = (text: string): Block => ({ is: 'done', text })
export const step = (text: string): Block => ({ is: 'step', text })
export const text = (said: string): Block => ({ is: 'text', text: said, to: 'result' })
export const beside = (said: string): Block => ({ is: 'text', text: said, to: 'say' })
export const last = (said: string, to: To = 'say'): Block => ({ is: 'last', text: said, to })
export const address = (url: string, to: To = 'result'): Block => ({ is: 'address', url, to })
/** The one command that makes sense now. */
export const nextIs = (words: { next: string }, command: string): Block => last(`${words.next} ${typed(command)}`)
/** What is said on the way, before the result is there: none of it is the result. */
export const onTheWay = (said: Said): Said => said.map((one) => (one && 'to' in one ? { ...one, to: 'say' } : one))
export const page = (said: Said): Block => ({ is: 'page', said, to: 'result' })
export const raw = (said: string): Block => ({ is: 'raw', text: said })
interface Listing {
  head?: string
  to?: To
  /** How far they stand in, where nothing is drawn. */
  indent?: number
  signs?: 'drawn' | 'always'
}
/** Two columns: things, and what is to be said of each. */
export const rows = (all: readonly Row[], { head = '', to = 'result', indent = 2, signs = 'drawn' }: Listing = {}): Block => ({ is: 'rows', head, rows: all, to, indent, signs, facts: false })
/** Two columns as well, the first of them only names what stands in the second. */
export const facts = (all: readonly Row[], listing: Listing = {}): Block => ({ ...rows(all, listing), facts: true }) as Block
export const patch = (one: Omit<Extract<Block, { is: 'patch' }>, 'is' | 'file'> & { file?: string }): Block => ({ is: 'patch', file: '', ...one })

/** A few lines at the end that are drawn over and over, until they stay. */
export interface Area {
  readonly window: Window
  /** How wide what stands beside the rail may be. */
  readonly width: number
  /** The first beside its sign, the others beside the rail. */
  paint(sign: string, lines: readonly string[]): void
  stay(sign: string, lines: readonly string[]): void
}

/** Where a command says things, and how somebody is kept company while it works. */
export interface Paper {
  tell(said: Said): void
  /** What a program has to hear as well, beside its one document. */
  warn(text: string): void
  /** Work somebody waits for. `aloud` is for a long wait on a person: it is said where nothing is drawn, too. */
  during<T>(what: string, work: () => Promise<T>, aloud?: 'aloud'): Promise<T>
  /** What the waiting is about right now, when that is not what it was. Null puts it back. */
  meanwhile(what: string | null): void
  /** Nothing is drawn by itself until `work` is over: somebody is asked something, in the lines it is given. Null where nothing is drawn. */
  aside<T>(work: (area: Area | null) => Promise<T>): Promise<T>
  fail(one: { message: string; next: string | null; stopped: boolean }): void
  /** The end of what is said. */
  close(): void
}

/** With `--json` there is one document, and beside it only warnings. */
export const silentOn = ({ say }: { say(text: string): void }): Paper => ({ tell() {}, warn: say, during: (_, work) => work(), meanwhile() {}, aside: (work) => work(null), fail() {}, close() {} })
