// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import * as z from 'zod'
import type { ContentData } from '../api/types.ts'
import { FROM_LENGTH } from '../code/ground.ts'
import { Wrong } from './head.ts'
import type { Kind } from './kinds.ts'

/*
  What each kind of entry holds, as this program knows it. A file may leave a
  field out, which leaves it as it is on Cliux; `null` or nothing after the
  colon empties it. A field nobody knows is refused, or a slip of the pen would
  be a change that never arrives.
*/
const text = z.string()
const some = z.string().nullable()
const price = z.string().regex(/^\d{1,8}\.\d{2}$/)
const line = z.strictObject({ values: z.array(text), price, compareAtPrice: price.nullable(), costPrice: price.nullable(), weight: price.nullable(), sku: some, barcode: some })
const menuLine = z.strictObject({ kind: z.enum(['page', 'link', 'heading']), page: text.optional(), label: text.optional(), address: text.optional(), newTab: z.boolean().optional(), visible: z.boolean().default(true) })

const FILE = {
  posts: z.strictObject({ title: text, address: text, summary: some, category: some, tags: z.array(text).nullable().transform((tags) => tags ?? []), picture: some, searchTitle: some, searchDescription: some, text: some }).partial(),
  collections: z.strictObject({ collection: text, values: z.record(z.string(), z.union([text, z.number(), z.boolean(), z.null()])) }),
  products: z.strictObject({ name: text, category: some, brand: some, tags: z.array(text), shortDescription: some, description: some, searchTitle: some, searchDescription: some, pictures: z.array(text), options: z.array(text), lines: z.array(line.partial().required({ values: true })) }).partial(),
  translations: z.strictObject({ language: text, rows: z.array(z.strictObject({ key: text, source: text, text, skip: z.boolean().default(false) })) }),
  redirects: z.strictObject({ rows: z.array(z.strictObject({ from: text, to: text, type: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)]), on: z.boolean() })) }),
  menu: z.strictObject({ rows: z.array(menuLine.extend({ children: z.array(menuLine).optional() })) }),
  search: z.strictObject({ title: some, description: some }).partial(),
  theme: z.record(z.string(), z.unknown()),
} satisfies Record<Kind, z.ZodType>

/** What a file says of an entry, held to its shape. `at` is where in the file it stands. */
export function checked(kind: Kind, said: unknown, at = ''): ContentData {
  const read = FILE[kind].safeParse(said)
  if (read.success) return read.data as ContentData
  const issue = read.error.issues[0]!
  const where = [at, ...issue.path].filter((part) => part !== '').map((part, count) => (typeof part === 'number' ? `[${part + 1}]` : `${count ? '.' : ''}${String(part)}`)).join('')
  if (issue.code === 'unrecognized_keys') throw new Wrong('unknown_field', null, { where, name: issue.keys[0]! })
  if (issue.code === 'invalid_type') throw new Wrong(issue.path.reduce<unknown>((one, part) => (one as Record<PropertyKey, unknown> | undefined)?.[part], said) === undefined ? 'missing' : 'wrong_type', null, { where })
  if (issue.code === 'invalid_format' && issue.path.some((part) => /price|weight/i.test(String(part)))) throw new Wrong('amount', null, { where })
  throw new Wrong('wrong_value', null, { where })
}

/** Names that begin with a line below say something to whoever reads the file, and nothing to Cliux. */
export function withoutNotes(said: unknown): unknown {
  if (Array.isArray(said)) return said.map(withoutNotes)
  if (typeof said !== 'object' || said === null) return said
  return Object.fromEntries(Object.entries(said).filter(([name]) => !name.startsWith('_')).map(([name, value]) => [name, name === 'values' && !Array.isArray(value) ? value : withoutNotes(value)]))
}

type Fields = Record<string, any>
const EMPTY: Partial<Record<Kind, Fields>> = {
  posts: { title: '', address: '', summary: null, category: null, tags: [], picture: null, searchTitle: null, searchDescription: null, text: '' },
  products: { name: '', category: null, brand: null, tags: [], shortDescription: null, description: null, searchTitle: null, searchDescription: null, pictures: [], options: [], lines: [] },
  search: { title: null, description: null },
}
const LINE = { price: '', compareAtPrice: null, costPrice: null, weight: null, sku: null, barcode: null }
const known = (names: Fields, from: Fields) => Object.fromEntries(Object.keys(names).map((name) => [name, from[name]]))
const plain = (said: unknown) => (typeof said === 'string' ? said.replace(/\r\n?/g, '\n').trim() || null : (said ?? null))
const sorted = <T>(list: readonly T[], by: (one: T) => string) => [...list].sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0))

/**
 * An entry with nothing left unsaid: what its file leaves out is what stands on
 * Cliux, or empty for a new one. Two that say the same come out the same,
 * whatever order they were written in, so they can be compared as a whole.
 */
export function whole(kind: Kind, said: ContentData, online: ContentData | null): ContentData {
  const [it, was] = [said as Fields, online as Fields | null]
  switch (kind) {
    case 'posts': {
      const all: Fields = { ...EMPTY.posts, ...was, ...it }
      return { ...known(EMPTY.posts!, all), tags: [...new Set<string>(all.tags.map((tag: string) => tag.trim()).filter(Boolean))].sort(), text: all.text === null ? null : (plain(all.text) ?? ''), summary: plain(all.summary), searchTitle: plain(all.searchTitle), searchDescription: plain(all.searchDescription), picture: plain(all.picture), category: plain(all.category) }
    }
    case 'collections': {
      const values = new Map<string, unknown>([...(was?.values ?? []), ...it.values].map(({ field, value }: Fields) => [field, value === '' ? null : value]))
      return { collection: it.collection, values: sorted([...values], ([field]) => field).map(([field, value]) => ({ field, value })) }
    }
    case 'products': {
      const all: Fields = { ...EMPTY.products, ...was, ...it }
      const lines = all.lines.map((one: Fields) => ({ values: one.values, ...known(LINE, { ...LINE, ...was?.lines.find((other: Fields) => String(other.values) === String(one.values)), ...one }) }))
      return { ...known(EMPTY.products!, all), tags: all.tags.map((tag: string) => tag.trim()).filter(Boolean), ...Object.fromEntries(['category', 'brand', 'shortDescription', 'description', 'searchTitle', 'searchDescription'].map((name) => [name, plain(all[name])])), lines }
    }
    case 'translations': {
      const rows = new Map<string, Fields>([...(was?.rows ?? []), ...it.rows].map((row: Fields) => [row.key, { key: row.key, source: row.source, text: row.skip ? '' : row.text.replace(/\r\n?/g, '\n'), skip: row.skip }]))
      return { language: it.language, rows: sorted([...rows.values()], ({ key }) => key) }
    }
    case 'redirects':
      return { rows: sorted(it.rows.map((row: Fields) => known({ from: 0, to: 0, type: 0, on: 0 }, row)), (row: Fields) => row.from) }
    case 'menu': {
      const one = ({ kind: what, page, label, address, newTab, visible }: Fields) => ({ kind: what, ...(page && what !== 'heading' ? { page } : {}), ...(what === 'page' ? {} : { label: (label ?? '').trim() }), ...(what === 'link' ? { address: address ?? '', newTab: !!newTab } : {}), visible: visible ?? true })
      return { rows: it.rows.map(({ children, ...row }: Fields) => ({ ...one(row), ...(children?.length ? { children: children.map(one) } : {}) })) }
    }
    case 'search': {
      const all: Fields = { ...EMPTY.search, ...was, ...it }
      return { title: plain(all.title), description: plain(all.description) }
    }
    case 'theme':
      return it
  }
}

/** The beginning of the name of what an entry says. It is ours: Cliux may add fields this program does not know. */
export const revOf = (data: ContentData): string => createHash('sha256').update(JSON.stringify(ordered(data))).digest('hex').slice(0, FROM_LENGTH)
const ordered = (value: unknown): unknown => (Array.isArray(value) ? value.map(ordered) : typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).filter(([, one]) => one !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, one]) => [name, ordered(one)])) : value)
