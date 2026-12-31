// SPDX-License-Identifier: Apache-2.0
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Collection, ContentData, ContentEntry } from '../api/types.ts'
import { revOf } from '../code/copy.ts'
import { isPlainName } from '../code/files.ts'
import { headOf, headText, Wrong } from './head.ts'
import { KINDS, type Kind } from './kinds.ts'
import { checked, withoutNotes } from './shape.ts'
import { tableOf, tableText } from './table.ts'

/*
  The content of a site in a folder:

    content/posts/about-rye.md              a post: what is known of it above, its text below
    content/collections/team/items.json     the items of a collection; fields.json says what one can hold
    content/products/loaf.json              a product
    content/translations/de.json            the site's words in one language
    content/redirects.csv                   where moved addresses lead
    content/menu.json                       the menu of the website
    content/search.json                     what a search engine shows of each page
    content/theme.json                      the look, only to read
    content/versions.json                   what each was when it was brought here
*/
export const FOLDER = 'content'
const BIGGEST = 8 * 1024 * 1024

/** One entry as a file here has it. */
export interface Local {
  kind: Kind
  /** Null for one that was never on Cliux. */
  id: string | null
  /** What a new one is called where it comes from, the same each time. */
  key: string
  file: string
  /** Its place in a file of several: 'items[2]'. */
  at: string
  /** Which of all the entries here it is. */
  order: number
  data: ContentData
}
export interface Problem {
  file: string
  line: number | null
  rule: string
  facts: Record<string, string | number>
}
/** One entry as a file is to show it. */
export type Shown = Pick<Local, 'id' | 'data'> & { about: ContentEntry['about'] | null }

type Fields = Record<string, any>
interface Form {
  owns: RegExp
  /** Several entries lie in one file. */
  many: boolean
  read(text: string, file: string): Array<Omit<Local, 'kind' | 'file' | 'order'>>
  write(entries: readonly Shown[]): string
  /** Where an entry goes that has no file yet. `short` keeps two apart that would be called the same. */
  path(entry: Shown, short: string | null): string
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`
function parsed(text: string): Fields {
  let read: unknown
  try {
    read = JSON.parse(text.replace(/^\ufeff/, ''))
  } catch (error) {
    const [, line] = /line (\d+)/.exec((error as Error).message) ?? []
    const [, position] = /position (\d+)/.exec((error as Error).message) ?? []
    throw new Wrong('not_json', line ? Number(line) : position ? text.slice(0, Number(position)).split('\n').length : null)
  }
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw new Wrong('not_json')
  return read as Fields
}
function idOf(id: unknown, where = 'id'): string | null {
  if (id === undefined || id === null || id === '') return null
  if (typeof id !== 'string' || id.length > 200) throw new Wrong('wrong_value', null, { where })
  return id
}
function listIn(said: Fields, name: string): Fields[] {
  const list: unknown = said[name]
  if (!Array.isArray(list) || list.some((one) => typeof one !== 'object' || one === null)) throw new Wrong('missing', null, { where: name })
  return list as Fields[]
}
const only = (said: Fields, names: readonly string[], where = '') => {
  const strange = Object.keys(said).find((name) => !name.startsWith('_') && !names.includes(name))
  if (strange) throw new Wrong('unknown_field', null, { where, name: strange })
}
/** A file every system can keep, from an address that came from somewhere else. */
const nameOf = (address: string, extension: string, short: string | null) => {
  const plainly = address.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('ı', 'i').replace(/[^a-z0-9_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
  const name = [plainly || 'untitled', short].filter(Boolean).join('-')
  return isPlainName(name + extension) ? name + extension : `x-${name}${extension}`
}
const bare = (file: string) => file.replace(/^.*\//, '').replace(/\.[^.]+$/, '')
/** Where an entry of a file of several stands, as it is said to a person. */
const placed = (list: string, at: number) => `${list}[${at + 1}]`

const TOO_LONG = 'the text is longer than a file can carry: change it on Cliux'
const titled = (values: Fields) => Object.values(values).find((value) => typeof value === 'string' && value.trim()) as string | undefined

export const FORMS: Record<Kind, Form> = {
  posts: {
    owns: /^content\/posts\/[^/]+\.md$/,
    many: false,
    read(text, file) {
      const { head, lineOf, body } = headOf(text)
      const { id, ...said } = head
      try {
        const data = checked('posts', { address: bare(file), ...(withoutNotes(said) as Fields), text: '_text' in head ? null : body })
        return [{ id: idOf(id), key: file.replace('content/', ''), at: '', data }]
      } catch (error) {
        if (error instanceof Wrong) throw new Wrong(error.rule, lineOf.get(String(error.facts.name ?? error.facts.where)) ?? null, error.facts)
        throw error
      }
    },
    write([entry]) {
      const { id, data, about } = entry!
      const { text, ...said } = data as Fields
      const note = about && { _state: about.state, ...(about.language ? { _language: about.language, _translationOf: about.translationOf } : {}) }
      return `${headText({ ...(id ? { id } : {}), ...said, ...note, ...(text === null ? { _text: TOO_LONG } : {}) })}${text ? `\n${text}\n` : ''}`
    },
    path: ({ data }, short) => `content/posts/${nameOf(String(data.address), '.md', short)}`,
  },

  collections: {
    owns: /^content\/collections\/[^/]+\/items\.json$/,
    many: true,
    read(text) {
      const said = parsed(text)
      only(said, ['collection', 'items'])
      if (typeof said.collection !== 'string') throw new Wrong('missing', null, { where: 'collection' })
      const used = new Map<string, number>()
      return listIn(said, 'items').map((item, count) => {
        const at = placed('items', count)
        only(item, ['id', 'values'], at)
        const { values } = checked('collections', { collection: said.collection, values: item.values }, at) as Fields
        const name = `${said.collection}/${(titled(values) ?? '').slice(0, 120)}`
        used.set(name, (used.get(name) ?? 0) + 1)
        return { id: idOf(item.id, `${at}.id`), key: used.get(name)! > 1 ? `${name}#${used.get(name)}` : name, at, data: { collection: said.collection as string, values: Object.entries(values as Fields).map(([field, value]) => ({ field, value })) } }
      })
    },
    write: (entries) => json({ collection: entries[0]!.data.collection, items: entries.map(({ id, data, about }) => ({ ...(id ? { id } : {}), ...(about ? { _state: about.live ? 'live' : 'draft' } : {}), values: Object.fromEntries((data.values as Fields[]).map(({ field, value }) => [field, value])) })) }),
    path: ({ data }, short) => `content/collections/${nameOf(String(data.collection), '', short)}/items.json`,
  },

  products: {
    owns: /^content\/products\/[^/]+\.json$/,
    many: false,
    read(text, file) {
      const { id, ...said } = parsed(text)
      return [{ id: idOf(id), key: file.replace('content/', ''), at: '', data: checked('products', withoutNotes(said)) }]
    },
    write: ([entry]) => json({ ...(entry!.id ? { id: entry!.id } : {}), ...(entry!.about ? { _state: entry!.about.state, _currency: entry!.about.currency } : {}), ...entry!.data }),
    path: ({ data, about }, short) => `content/products/${nameOf(String(about?.address ?? data.name), '.json', short)}`,
  },

  translations: {
    owns: /^content\/translations\/[^/]+\.json$/,
    many: true,
    read(text) {
      const said = parsed(text)
      only(said, ['language', 'groups'])
      return listIn(said, 'groups').map((group, count) => {
        const at = placed('groups', count)
        only(group, ['id', 'texts'], at)
        const id = idOf(group.id, `${at}.id`)
        if (!id) throw new Wrong('missing', null, { where: `${at}.id` })
        return { id: `${said.language}/${id}`, key: `${said.language}/${id}`, at, data: checked('translations', { language: said.language, rows: withoutNotes(group.texts) }, at) }
      })
    },
    write: (entries) => json({ language: entries[0]!.data.language, groups: entries.map(({ id, data, about }) => ({ id: id!.slice(id!.indexOf('/') + 1), ...(about ? { _title: about.title } : {}), texts: (data.rows as Fields[]).map(({ key, source, text, skip }) => ({ key, source, text, ...(skip ? { skip } : {}) })) })) }),
    path: ({ data }) => `content/translations/${nameOf(String(data.language), '.json', null)}`,
  },

  redirects: {
    owns: /^content\/redirects\.csv$/,
    many: false,
    read(text) {
      const rows = tableOf(text, ['from', 'to', 'type', 'on']).map(({ line, cells: { from, to, type, on } }) => {
        const number = type ? Number(type) : 301
        const isOn = !on || /^(true|1|yes)$/i.test(on)
        if (![301, 302, 307, 308].includes(number)) throw new Wrong('move_type', line)
        if (!isOn && !/^(false|0|no)$/i.test(on!)) throw new Wrong('move_on', line)
        return { from, to, type: number, on: isOn }
      })
      return [{ id: 'redirects', key: 'redirects', at: '', data: { rows } }]
    },
    write: ([entry]) => tableText([['from', 'to', 'type', 'on'], ...(entry!.data.rows as Fields[]).map(({ from, to, type, on }) => [from, to, String(type), String(on)] as string[])]),
    path: () => 'content/redirects.csv',
  },

  menu: {
    owns: /^content\/menu\.json$/,
    many: false,
    read(text) {
      const { website, ...said } = parsed(text)
      return [{ id: idOf(website, 'website'), key: 'menu', at: '', data: checked('menu', withoutNotes(said)) }]
    },
    write: ([entry]) => json({ website: entry!.id, ...(entry!.about ? { _pages: entry!.about.pages } : {}), ...entry!.data }),
    path: () => 'content/menu.json',
  },

  search: {
    owns: /^content\/search\.json$/,
    many: true,
    read(text) {
      const said = parsed(text)
      only(said, ['pages'])
      return listIn(said, 'pages').map(({ id, ...page }, count) => {
        const at = placed('pages', count)
        const known = idOf(id, `${at}.id`)
        if (!known) throw new Wrong('missing', null, { where: `${at}.id` })
        return { id: known, key: known, at, data: checked('search', withoutNotes(page), at) }
      })
    },
    write: (entries) => json({ pages: entries.map(({ id, data, about }) => ({ id, ...(about ? { _page: about.page, _address: about.address } : {}), ...data })) }),
    path: () => 'content/search.json',
  },

  theme: {
    owns: /^content\/theme\.json$/,
    many: false,
    read(text) {
      const { website, ...theme } = parsed(text)
      return [{ id: idOf(website, 'website'), key: 'theme', at: '', data: theme.theme ?? {} }]
    },
    write: ([entry]) => json({ website: entry!.id, theme: entry!.data }),
    path: () => 'content/theme.json',
  },
}

/** Beside the items: what one of them can hold. It is made on Cliux, and only read here. */
export const fieldsText = ({ name, fields }: Collection): string => json({ _collection: name, fields })

/** Every file under `content/`. A link is not followed: it could name any file of this computer. */
export function filesIn(folder: string): { files: string[]; links: string[] } {
  const [files, links]: [string[], string[]] = [[], []]
  const walk = (under: string) => {
    for (const name of readdirSync(join(folder, under))) {
      if (name.startsWith('.')) continue
      const found = lstatSync(join(folder, under, name))
      if (found.isSymbolicLink()) links.push(`${under}/${name}`)
      else if (found.isDirectory()) walk(`${under}/${name}`)
      else files.push(`${under}/${name}`)
    }
  }
  if (lstatSync(join(folder, FOLDER), { throwIfNoEntry: false })?.isDirectory()) walk(FOLDER)
  return { files: files.sort(), links: links.sort() }
}

/** Written beside the entries, and never sent. */
const OURS = /^content\/(?:versions\.json|collections\/[^/]+\/fields\.json)$/

/** The entries of these kinds as the files here have them, what cannot be read as one, and the name of the text each file had. */
export function localContent(folder: string, kinds: readonly Kind[]): { entries: Local[]; problems: Problem[]; links: string[]; ignored: string[]; read: Map<string, string> } {
  const entries: Local[] = []
  const problems: Problem[] = []
  const read = new Map<string, string>()
  const { files, links } = filesIn(folder)
  const ignored = files.filter((file) => !OURS.test(file) && !KINDS.some((kind) => FORMS[kind].owns.test(file)))
  const lies = new Map<string, Local>()
  for (const file of files) {
    const kind = kinds.find((one) => FORMS[one].owns.test(file))
    if (!kind) continue
    const wrong = (rule: string, line: number | null, facts: Problem['facts'] = {}) => void problems.push({ file, line, rule, facts })
    try {
      const bytes = readFileSync(join(folder, file))
      if (bytes.length > BIGGEST) throw new Wrong('too_big', null, { most: BIGGEST / 1024 / 1024 })
      const text = bytes.toString('utf8')
      read.set(file, revOf(text))
      for (const one of FORMS[kind].read(text, file)) {
        const entry = { ...one, kind, file, order: entries.length }
        const other = lies.get(`${kind}:${entry.id ?? `new ${entry.key}`}`)
        // A file that was copied to begin another one still has the id of the first.
        if (other) wrong('same_id', null, { where: entry.at, other: [other.file, other.at].filter(Boolean).join(' ') })
        else lies.set(`${kind}:${entry.id ?? `new ${entry.key}`}`, entry)
        entries.push(entry)
      }
    } catch (error) {
      if (!(error instanceof Wrong)) throw error
      wrong(error.rule, error.line, error.facts)
    }
  }
  return { entries, problems, links, ignored, read }
}
