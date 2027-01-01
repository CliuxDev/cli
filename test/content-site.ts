// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import type { ContentEntry } from '../src/api/types.ts'
import type { Answers } from './fake-cliux.ts'

/*
  What a site says, held and decided on as Cliux does: an entry goes over the
  stamp it was made from, a live post waits beside itself, and an item on the
  site is not touched before somebody said yes.
*/
type Row = { id: string; when: ContentEntry['when']; data: any; about: any }
export const stampOf = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 32)
const POST = { summary: null, category: null, tags: [], picture: null, searchTitle: null, searchDescription: null }
const LINE = { values: [], price: '4.50', compareAtPrice: null, costPrice: null, weight: null, sku: null, barcode: null }

export const post = (id: string, data: any, live = false): Row => ({ id, when: live ? 'approval' : 'draft', data: { ...POST, title: id, address: id, text: `About ${id}.`, ...data }, about: { state: live ? 'live' : 'draft', waits: false, language: null, translationOf: null, editor: 'https://cliux.com/x' } })
export const item = (id: string, values: Record<string, unknown>, live = false): Row => ({ id, when: live ? 'approval' : 'draft', data: { collection: 'team', values: Object.entries(values).map(([field, value]) => ({ field, value })) }, about: { title: values.name ?? id, address: null, live } })
export const product = (id: string, data: any): Row => ({ id, when: 'now', data: { name: id, category: null, brand: null, tags: [], shortDescription: null, description: null, searchTitle: null, searchDescription: null, pictures: [], options: [], lines: [LINE], ...data }, about: { state: 'active', currency: 'EUR', address: id } })
export const words = (id: string, rows: any[]): Row => ({ id: `de/${id}`, when: 'publish', data: { language: 'de', rows: rows.map((row) => ({ skip: false, text: '', ...row })) }, about: { of: 'page', title: id, live: true } })
const MENU = { kind: 'page', page: 'p1', visible: true }

export function contentSite(rows: Partial<Record<string, Row[]>> = {}, website = { id: 'w1', name: 'Main' }) {
  const kinds: Record<string, Row[]> = {
    posts: [],
    items: [],
    products: [],
    translations: [],
    redirects: [{ id: 'redirects', when: 'now', data: { rows: [] }, about: {} }],
    menu: [{ id: website.id, when: 'publish', data: { rows: [] }, about: { pages: [{ id: 'p1', name: 'Home', address: '' }] } }],
    seo: [{ id: 'p1', when: 'publish', data: { title: null, description: null }, about: { page: 'Home', address: '' } }],
    theme: [{ id: website.id, when: 'never', data: { colors: { main: '#111111' } }, about: {} }],
    ...(rows as Record<string, Row[]>),
  }
  const sent = new Map<string, { stamp: string; commit: string | null; key: string | null; at: string }>()
  const note = (key: string, one: { stamp: string; commit: string | null; key: string | null }) => void sent.set(key, { ...one, at: new Date().toISOString() })
  let made = 0
  const asked: any[] = []
  const site = { id: 's1', name: 'Bakery' }
  const at = (kind: string, id: string) => kinds[kind]!.find((one) => one.id === id)
  /** Whether visitors can open the website at all. */
  const open = { website: true }
  const it = {
    kinds,
    sent,
    pushes: [] as any[],
    asked,
    unsupported: false,
    open,
    /** Runs once, right before the next request that is meant. */
    before: null as (() => void) | null,
    /** What Cliux does not take: by the words of a title. */
    refuses: null as string | null,
    says: (kind: string, id: string) => at(kind, id)?.data,
    online(kind: string, id: string, data: any) {
      const row = at(kind, id)!
      row.data = { ...row.data, ...data }
    },
    remove: (kind: string, id: string) => void kinds[kind]!.splice(kinds[kind]!.indexOf(at(kind, id)!), 1),
    /** The person says yes to the last thing that was asked. */
    yes(): void {
      const body = it.asked.at(-1)
      for (const { id } of body.posts) at('posts', id)!.about.waits = false
      for (const { id, data } of body.items) {
        at('items', id)!.data = data
        note(`items:${id}`, { stamp: stampOf(data), commit: body.commit, key: null })
      }
    },
    answers: {
      [`GET /sites/s1/websites/${website.id}/content`]: ({ query }) => {
        const kind = query.kind!
        if (it.unsupported && ['menu', 'seo', 'theme'].includes(kind)) return { status: 409, error: { code: 'unsupported_page' } }
        const from = Number(query.after ?? 0)
        const page = kinds[kind]!.slice(from, from + 2)
        const entries = page.map((row) => {
          const last = sent.get(`${kind}:${row.id}`)
          return { ...row, stamp: stampOf(row.data), sent: last ? { commit: last.commit, key: last.key, now: last.stamp === stampOf(row.data), at: last.at } : null }
        })
        return { data: { kind, site, website: { ...website, published: open.website }, entries, next: from + 2 < kinds[kind]!.length ? String(from + 2) : null, ...(kind === 'items' ? { collections: [{ id: 'c1', address: 'team', name: 'Our team', fields: [{ field: 'name', name: 'Name', type: 'text', required: true, choices: [] }] }] } : {}) } }
      },
      [`POST /sites/s1/websites/${website.id}/content`]: ({ body }) => {
        if (!body.dry) {
          it.before?.()
          it.before = null
          it.pushes.push(body)
        }
        const { kind, dry, live, commit } = body
        if (!dry && commit) for (const { id, seen } of body.noted) note(`${kind}:${id}`, { key: null, ...sent.get(`${kind}:${id}`), stamp: seen, commit })
        const results = body.entries.map(({ id, key, seen, data }: any) => {
          const row = id === null ? null : at(kind, id)
          const no = (code: string, when = row?.when ?? 'draft') => ({ id, when, outcome: 'refused', why: { code, message: `Not that: ${code}.`, field: null }, now: null })
          if (id !== null && !row) return no('gone')
          if (id === null && [...sent.values()].some((one) => one.key === key)) return no('exists')
          if (row && stampOf(row.data) !== seen) return no('changed_online')
          if (it.refuses && JSON.stringify(data).includes(it.refuses)) return no('not_right')
          if (row?.when === 'now' && !live) return no('live_change')
          if (kind === 'items' && row?.when === 'approval') return { id, when: 'approval', outcome: 'waits', why: null, now: null }
          // Cliux keeps no spaces at the end of a title.
          const now = { ...data, ...(data.title ? { title: data.title.trim() } : {}) }
          const result = { id, when: row?.when ?? 'draft', outcome: 'done', why: null, now: { stamp: stampOf(now), data: now, about: row?.about ?? null } }
          if (dry) return result
          const own = row ?? { id: `${kind}-${(made += 1)}`, when: 'draft' as const, data: now, about: kind === 'posts' ? post('x', {}).about : kind === 'items' ? item('x', {}).about : product('x', {}).about }
          if (!row) kinds[kind]!.push(own)
          own.data = now
          if (kind === 'posts' && own.when === 'approval') own.about.waits = true
          note(`${kind}:${own.id}`, { stamp: stampOf(now), commit, key: key ?? sent.get(`${kind}:${own.id}`)?.key ?? null })
          return { ...result, id: own.id, now: { ...result.now, about: own.about } }
        })
        return { data: { results } }
      },
      [`POST /sites/s1/websites/${website.id}/content/approval`]: ({ body }) => {
        it.before?.()
        it.before = null
        if (body.items.some((one: any) => stampOf(at('items', one.id)?.data) !== one.seen) || body.posts.some((one: any) => stampOf(at('posts', one.id)?.data) !== one.seen)) return { status: 409, error: { code: 'changed_online' } }
        asked.push(body)
        return { data: { approval: { id: `a${asked.length}`, what: 'Changes', url: `https://cliux.com/approve/a${asked.length}`, until: '2027-01-02T00:00:00.000Z' }, run: null } }
      },
    } as Answers,
  }
  return it
}
export { MENU, LINE }
