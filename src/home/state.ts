// SPDX-License-Identifier: Apache-2.0
import type { SitesPage, WebsiteStatus } from '../api/types.ts'

type Site = SitesPage['sites'][number]
/** One website, with the site it belongs to. */
export interface Item {
  site: Pick<Site, 'id' | 'name' | 'agency' | 'canWrite'>
  website: Site['websites'][number]
  /** The only website of its site. */
  alone: boolean
}
/** What was found out about a website, or why it was not. */
export interface Seen {
  status: WebsiteStatus | null
  why: string | null
  /** Files of this folder that were changed and not sent, when it is for this website. */
  unsent: readonly string[]
  at: number
}
/** A way on from where there is no list: a command, or to try again. */
export type Way = 'login' | 'plugin' | 'commands' | 'again' | 'doctor' | 'choose'

export interface State {
  /** The list, or what stands in its place. */
  page: { is: 'loading' } | { is: 'sites' } | { is: 'words'; title: string; text: string; ways: readonly Way[] }
  items: readonly Item[]
  seen: ReadonlyMap<string, Seen>
  /** Which are being asked about now. */
  asking: ReadonlySet<string>
  /** The website somebody is on. */
  on: string | null
  /** What is looked for, or null while nothing is. */
  search: string | null
  /** The line of the list of jobs, or of ways, somebody is on. Null while there is no such list. */
  line: number | null
  keys: boolean
  who: string
  /** The website this folder is for. */
  linked: string | null
  /** Said once, until the next key. */
  note: string | null
  /** What the waiting is about, when it is more than waiting. */
  trouble: string | null
  /** How often the sign of waiting has turned. */
  turn: number
}

export const fresh = (): State => ({ page: { is: 'loading' }, items: [], seen: new Map(), asking: new Set(), on: null, search: null, line: null, keys: false, who: '', linked: null, note: null, trouble: null, turn: 0 })

export const itemsOf = (sites: readonly Site[]): Item[] => sites.flatMap(({ websites, ...site }) => websites.map((website) => ({ site, website, alone: websites.length === 1 })))
/** How many changes visitors do not see yet. */
export const waitingIn = ({ changes }: WebsiteStatus): number => (changes ? changes.pages.length + changes.parts.length : 0)

const plain = (text: string) => text.toLocaleLowerCase()
export const fitting = ({ items, search }: Pick<State, 'items' | 'search'>): readonly Item[] => (search ? items.filter(({ site, website }) => plain(`${site.name} ${website.name} ${site.agency ?? ''}`).includes(plain(search))) : items)
export const chosen = (state: State): Item | null => fitting(state).find(({ website }) => website.id === state.on) ?? null

/** Which of them are in the window, so that the one somebody is on is among them. */
export function inView<T>(all: readonly T[], at: number, room: number): { from: number; those: readonly T[] } {
  const from = Math.max(0, Math.min(at - (room >> 1), all.length - room))
  return { from, those: all.slice(from, from + room) }
}
