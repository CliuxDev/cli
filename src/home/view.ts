// SPDX-License-Identifier: Apache-2.0
import { rowLines, signOf, withAside } from '../cli/layout.ts'
import { bad, bold, brand, changed, cut, faint, good, padded, picked, unmarked, widthOf, wrapped } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { Window } from '../cli/window.ts'
import { changesRows } from '../project/changes.ts'
import type { Language, Words } from '../words/index.ts'
import { signFor } from '../work/status.ts'
import { JOBS, jobsOf, typedFor } from './jobs.ts'
import { chosen, fitting, inView, waitingIn, type Item, type State, type Way } from './state.ts'

/** Less than this cannot hold two things beside each other. */
export const SMALLEST = { columns: 60, rows: 16 }
export const fits = ({ columns, rows }: Pick<Window, 'columns' | 'rows'>): boolean => columns >= SMALLEST.columns && rows >= SMALLEST.rows
/** A wider one leaves the rest empty: eyes do not like to travel. */
const WIDEST = 120
/** The sign of waiting is shown from its second turn on, so that what is over at once does not flash. */
const TURNS = 2

type Look = { size: Pick<Window, 'columns' | 'rows' | 'signs'>; words: Words; language: Language; now: Date }

/** Room for the list, and for what is said of the one somebody is on. */
const halves = (width: number) => {
  const left = Math.max(22, Math.min(36, Math.floor(width * 0.36)))
  return { left, right: width - left - 3 }
}
/** How many of the sites are to be seen at once. */
export const roomIn = ({ rows }: Pick<Window, 'rows'>, state: Pick<State, 'search'>): number => rows - 4 - (state.search === null ? 0 : 1)

/** Everything there is to see, line by line. It changes nothing and asks nobody. */
export function view(state: State, look: Look): string[] {
  const { size, words } = look
  const { signs } = size
  const width = Math.min(size.columns, WIDEST) - 1
  if (!fits(size)) return [`${brand(signs.brand)}  ${bold('Cliux')}`, '', ...wrapped(words.home.small(SMALLEST.columns, SMALLEST.rows), width)].slice(0, size.rows)
  const room = size.rows - 4
  const { left } = halves(width)
  const split = state.page.is === 'sites' && !state.keys
  const line = (joint: string) => faint(split ? `${signs.line.repeat(left)}${joint}${signs.line.repeat(width - left - 1)}` : signs.line.repeat(width))
  const count = state.page.is === 'sites' ? words.home.sites(new Set(state.items.map(({ site }) => site.id)).size) : ''
  const who = [state.who, count].filter(Boolean).join(', ')
  const body = state.keys ? keysOfAll(look, width) : state.page.is === 'sites' ? beside(list(state, look, left, room), panel(state, look, width - left - 3, room), left, room, signs.rail) : said(state, look, width)
  return [withAside(`${brand(signs.brand)}  ${bold('Cliux')}`, faint(cut(who, width - 12, signs.more)), width), line(signs.tee), ...Array.from({ length: room }, (_, at) => body[at] ?? ''), line(signs.foot), foot(state, look, width)]
}

const beside = (left: readonly string[], right: readonly string[], width: number, room: number, rail: string) => Array.from({ length: room }, (_, at) => `${padded(left[at] ?? '', width)}${faint(rail)}${right[at] ? `  ${right[at]}` : ''}`)
const turning = ({ turn }: State, { size: { signs } }: Look): string => (turn < TURNS ? ' ' : signs.turn[turn % signs.turn.length]!)
/** The line somebody is on. A colour of its own in it would be a box. */
const here = (row: string) => picked(unmarked(row))
const named = ({ site, website }: Item) => (site.name === website.name ? site.name : `${site.name} / ${website.name}`)

/** The sites, each with what is most worth knowing about it. */
function list(state: State, { size: { signs }, words }: Look, width: number, room: number): string[] {
  const all = fitting(state)
  const { from, those } = inView(all, Math.max(0, all.findIndex(({ website }) => website.id === state.on)), roomIn({ rows: room + 4 }, state))
  const rows = those.map((item, at) => {
    const { status, why } = state.seen.get(item.website.id) ?? {}
    const waits = status ? waitingIn(status) : 0
    const count = waits && status?.website.published ? changed(String(waits)) : ''
    // There are more above the first of these, or below the last.
    const more = (at === 0 && from > 0) || (at === those.length - 1 && from + those.length < all.length) ? faint(signs.more) : ''
    const end = count || more
    const sign = status ? signOf(signFor(status), signs) : why ? signOf('bad', signs) : faint(signs.dot)
    const row = ` ${sign} ${padded(cut(named(item), width - 5 - widthOf(end), signs.more), width - 5 - widthOf(end))} ${end} `
    return item.website.id === state.on ? here(row) : row
  })
  return [...(state.search === null ? [] : [` ${faint(words.asked.search)} ${cut(state.search, width - widthOf(words.asked.search) - 4, signs.more)}${picked(' ')}`]), ...rows, ...(all.length ? [] : [` ${faint(cut(words.asked.nothing, width - 2, signs.more))}`])]
}

/** All about one: what visitors see, what they do not see yet, and what stands in the way. */
function panel(state: State, look: Look, width: number, room: number): string[] {
  const { size: { signs }, words, language, now } = look
  const { home: say, status: says } = words
  const item = chosen(state)
  if (!item) return []
  const { status, why, unsent = [] } = state.seen.get(item.website.id) ?? {}
  const website = status?.website ?? item.website
  const live = website.published ? `${good(signs.on)} ${says.live}` : `${faint(signs.off)} ${says.neverLive}`
  const top = [withAside(bold(cut(named(item), width - widthOf(live) - 2, signs.more)), live, width), ...[website.address, item.site.agency].filter((one) => one !== null).map((one) => faint(cut(one, width, signs.more))), '']
  if (state.line !== null) return [...top, ...jobs(state, item, look, width)]
  const asking = state.asking.has(item.website.id) ? [`${turning(state, look)} ${state.turn < TURNS ? '' : faint(cut(state.trouble ?? words.doing.asking, width - 2, signs.more))}`] : []
  if (!status) return [...top, ...(why ? [...wrapped(bad(why), width), '', faint(say.again)] : asking)]

  const waits = waitingIn(status)
  const signed = (all: Parameters<typeof rowLines>[0]['rows']) => rowLines({ rows: all, facts: false }, width, signs)
  const before = [
    ...rowLines({ rows: [[says.published, status.publishingNow ? says.publishingNow : status.lastPublishedAt && website.published ? nearly(status.lastPublishedAt, now, language, words) : say.never]], facts: true }, width, signs),
    '',
    ...(status.waiting.length ? [bold(says.waiting), ...status.waiting.flatMap(({ command, url }) => [...signed([[`cliux ${command}`, '', 'waits']]), faint(widthOf(url) <= width ? url : cut(url, width, signs.more))]), ''] : []),
    ...(status.brokenCode.length ? [bold(says.code), ...signed(status.brokenCode.map(({ file, line }) => [says.brokenAt(file, line), '', 'bad'] as const)), ''] : []),
  ]
  const after = [
    ...(status.domains.some(({ state: one }) => one !== 'working') ? ['', bold(says.domains), ...signed(status.domains.map(({ domain, state: one }) => [domain, (says.domainStates as Record<string, string>)[one] ?? one, one === 'working' ? 'good' : 'warn'] as const))] : []),
    ...(unsent.length ? ['', bold(say.unsent), ...signed([[unsent[0]!, '', 'changed']]), ...(unsent.length > 1 ? [`  ${faint(words.asked.more(unsent.length - 1))}`] : [])] : state.linked === item.website.id ? ['', faint(say.linked)] : []),
    ...(item.site.canWrite ? [] : ['', faint(say.onlyLook)]),
  ]
  const changes = status.changes === null ? [`${signOf('warn', signs)} ${says.notLive}: ${says.unknown}`] : waits ? [bold(says.notLive), ...signed(changesRows(status.changes, words))] : [`${signOf('good', signs)} ${say.allLive}`]
  // What does not fit is left out of the longest part, and said to be.
  const spare = room - top.length - before.length - after.length - asking.length
  const shownChanges = changes.length > spare && spare > 1 ? [...changes.slice(0, spare - 1), faint(words.asked.more(changes.length - spare + 1))] : changes
  return [...top, ...before, ...shownChanges, ...after, ...asking]
}

function jobs(state: State, item: Item, { size: { signs }, words }: Look, width: number): string[] {
  const all = jobsOf(item, state, words)
  const wide = Math.max(...all.map(({ job }) => widthOf(words.home.jobs[job])))
  const commands = all.map(({ typed }) => `cliux ${typed.join(' ')}`)
  const both = wide + 7 + Math.max(...commands.map(widthOf))
  return all.map((one, at) => {
    const name = cut(words.home.jobs[one.job], width - 5, signs.more)
    const row = ` ${bold(one.key)}  ${both <= width ? `${padded(name, wide)}  ${faint(commands[at]!)}` : name}`
    return at === state.line ? here(padded(row, Math.min(width, both <= width ? both : wide + 5))) : row
  })
}

/** Where there is no list: what is so, and the ways on from there. */
function said(state: State, look: Look, width: number): string[] {
  const { size: { signs }, words: { home: say } } = look
  if (state.page.is !== 'words') return state.page.is === 'loading' ? ['', ` ${turning(state, look)} ${state.turn < TURNS ? '' : state.trouble ?? say.loading}`] : []
  const { title, text, ways } = state.page
  const wide = Math.max(0, ...ways.map((way) => widthOf(say.ways[way])))
  return ['', ...wrapped(bold(title), width - 4).map((line) => `   ${line}`), ...(text ? wrapped(text, width - 4).map((line) => `   ${line}`) : []), '', ...ways.map((way, at) => {
    const row = ` ${padded(say.ways[way], wide)}   ${faint(WAYS[way] ? `cliux ${WAYS[way].join(' ')}` : 'r')} `
    return `  ${at === state.line ? here(row) : row}`
  })].map((line) => line && (widthOf(line) > width ? cut(line, width, signs.more) : line))
}
/** What each way runs; nothing where it only tries again. */
export const WAYS: Record<Way, readonly string[] | null> = { login: ['login'], choose: ['login'], plugin: ['plugins', 'init'], commands: ['commands'], doctor: ['doctor'], again: null }

/** Every key there is. */
function keysOfAll({ size: { signs, rows }, words: { home: say }, language }: Look, width: number): string[] {
  const moves = `${signs.brand === '*' ? say.arrows : '↑ ↓'}  j k`
  const wideKey = widthOf(moves) + 3
  const row = (key: string, text: string, command = '') => `   ${padded(bold(key), wideKey)}${text[0]!.toLocaleUpperCase(language)}${text.slice(1)}${command && `   ${faint(command)}`}`
  const wide = Math.max(...JOBS.map(({ job }) => widthOf(say.jobs[job])))
  const all = [
    row(moves, say.keys.move),
    row('/', say.keys.search),
    row('Enter', say.keys.jobs),
    '',
    ...JOBS.map((one) => row(one.key, padded(say.jobs[one.job], wide), `cliux ${typedFor(one, NOWHERE, NOWHERE.website.id).join(' ')}`)),
    '',
    row('r', say.keys.again),
    row('?', say.keys.help),
    row('q', say.keys.quit),
  ]
  const room = rows - 4
  return (all.length > room ? all.filter(Boolean) : all).slice(0, room).map((line) => (widthOf(line) > width ? cut(line, width, signs.more) : line))
}
const NOWHERE: Item = { site: { id: '', name: '', agency: null, canWrite: true }, website: { id: '', name: '', address: null, published: true }, alone: true }

/** What the keys do here, as many as there is room for; the first and the last always. */
function foot(state: State, look: Look, width: number): string {
  const { size: { signs }, words: { home: say } } = look
  if (state.note) return ` ${changed('!')} ${cut(state.note, width - 4, signs.more)}`
  const arrows = signs.brand === '*' ? say.arrows : '↑↓'
  const item = state.page.is === 'sites' ? chosen(state) : null
  const can = new Set(item ? jobsOf(item, state, look.words).map(({ job }) => job) : [])
  const job = (name: (typeof JOBS)[number]['job'], more: number) => can.has(name) && ([JOBS.find((one) => one.job === name)!.key, say.short[name as keyof typeof say.short], more] as const)
  const all: Array<readonly [key: string, text: string, rank: number] | false> = state.keys
    ? [['Esc', say.keys.back, 0], ['q', say.keys.quit, 0]]
    : state.page.is === 'loading'
      ? [['q', say.keys.quit, 0]]
      : state.page.is === 'words'
        ? [[arrows, say.keys.choose, 0], ['Enter', say.keys.go, 0], ['q', say.keys.quit, 0]]
        : state.search !== null
          ? [[arrows, say.keys.choose, 0], ['Enter', say.keys.take, 0], ['Esc', say.keys.back, 0]]
          : state.line !== null
            ? [[arrows, say.keys.choose, 0], ['Enter', say.keys.go, 0], ['Esc', say.keys.back, 0], ['q', say.keys.quit, 0]]
            : [[arrows, say.keys.choose, 0], ['Enter', say.keys.jobs, 4], job('publish', 1), job('push', 2), job('site', 3), ['/', say.keys.search, 5], ['?', say.keys.help, 0], ['q', say.keys.quit, 0]]
  const there = all.filter((one) => one !== false)
  const text = (most: number) => ` ${there.filter(([, , rank]) => rank <= most).map(([key, words]) => `${bold(key)} ${faint(words)}`).join('   ')}`
  return text([5, 4, 3, 2, 1].find((most) => widthOf(text(most)) <= width) ?? 0)
}

/** A day near this one by its name. */
function nearly(iso: string, now: Date, language: Language, { home: say }: Words): string {
  const at = new Date(iso)
  const midnight = (day: Date, back = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate() - back).getTime()
  const time = new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', { timeStyle: 'short' }).format(at)
  return midnight(at) === midnight(now) ? say.today(time) : midnight(at) === midnight(now, 1) ? say.yesterday(time) : when(iso, language)
}
