// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FORMS, type Shown } from '../src/content/files.ts'
import { headOf, headText, Wrong } from '../src/content/head.ts'
import type { Kind } from '../src/content/kinds.ts'
import { checked, revOf, whole } from '../src/content/shape.ts'
import { tableOf, tableText } from '../src/content/table.ts'
import { en } from '../src/words/en.ts'

const STRANGE = ['', 'plain', ' two spaces ', 'a: b', 'a # b', '# no comment', '"quoted"', "it's", 'yes', 'null', '~', '12', '1.50', '2027-01-04', '- dash', '[list]', '{set}', '*star', 'back\\slash', 'two\nlines', 'tab\there', 'Çörek, ekşi maya; İzmir', '---', 'a, b', 'ends:', '|', '>', '@home', '100% rye', '🥐', 'https://cliux.com/a?b=c#d', "'", '"', ',']
const wrong = (rule: string, line: number | null = null) => (error: unknown) => error instanceof Wrong && error.rule === rule && (line === null || error.line === line)

test('whatever a text is, the lines above a post give it back as it was', () => {
  for (const text of STRANGE) {
    const { head } = headOf(`${headText({ title: text, tags: [text, 'other'], none: null })}\nBody`)
    assert.equal(head.title ?? '', text, JSON.stringify(text))
    assert.deepEqual(head.tags, text === '' ? ['', 'other'] : [text, 'other'], JSON.stringify(text))
    assert.equal(head.none, null)
  }
})

test('what people write there by hand is read as they mean it', () => {
  const { head, body } = headOf("\ufeff---\r\n# a note\r\ntitle: Rye: the long way # not said\r\nsummary: 'It''s good'\r\ntags:\r\n  - rye\r\n  - \"sour, dough\"\r\nempty:\r\nmore: [a, 'b, c', \"d\"]\r\n---\r\n\r\nText\r\n---\r\nmore text\r\n")
  assert.deepEqual(head, { title: 'Rye: the long way', summary: "It's good", tags: ['rye', 'sour, dough'], empty: null, more: ['a', 'b, c', 'd'] })
  assert.equal(body, 'Text\n---\nmore text')
})

test('a line that says more than a name and a text is refused with its number', () => {
  const read = (lines: string) => () => headOf(`---\n${lines}\n---\n`)
  assert.throws(() => headOf('title: x\n'), wrong('no_head', 1))
  assert.throws(() => headOf('---\ntitle: x\n'), wrong('head_open', 1))
  assert.throws(read('title: x\nnonsense'), wrong('head_line', 3))
  assert.throws(read('title: x\ntitle: y'), wrong('head_twice', 3))
  assert.throws(read('title: "x'), wrong('head_quotes', 2))
  assert.throws(read('title: "x" y'), wrong('head_quotes', 2))
  assert.throws(read('title: |\n  long'), wrong('head_value', 2))
  assert.throws(read('title: {a: b}'), wrong('head_value', 2))
  assert.throws(read('tags: [a, b'), wrong('head_list', 2))
  assert.throws(read('tags: [a, [b]]'), wrong('head_list', 2))
})

test('a table is read as programs for tables write it, and written so that they read it', () => {
  const rows = [['from', 'to'], ...STRANGE.filter((text) => text.trim() === text && text).map((text) => [text, 'x'])]
  assert.deepEqual(tableOf(tableText(rows), ['from', 'to']).map(({ cells }) => cells.from), rows.slice(1).map(([from]) => from))
  const excel = '\ufeffTo;From;Note\r\n"/new; place";/old;x\r\n;;\r\n/b;/a;\r\n'
  assert.deepEqual(tableOf(excel, ['from', 'to']), [{ line: 2, cells: { from: '/old', to: '/new; place' } }, { line: 4, cells: { from: '/a', to: '/b' } }])
  assert.throws(() => tableOf('from,type\n', ['from', 'to']), wrong('table_head', 1))
  assert.throws(() => tableOf('from,to\n"a,b\n', ['from', 'to']), wrong('table_quotes', 2))
})

const line = { values: ['L'], price: '4.50', compareAtPrice: null, costPrice: '1.00', weight: null, sku: 'a', barcode: null }
const ENTRIES: Record<Kind, Shown[]> = {
  posts: [{ id: 'b1', data: { title: 'Rye: again', address: 'rye', summary: 'null', category: 'news', tags: ['b', 'a'], picture: null, searchTitle: null, searchDescription: 'x', text: '# Head\n\n---\n\nEnd' }, about: { state: 'live', language: 'de', translationOf: 'b0' } }],
  collections: [
    { id: 'i1', data: { collection: 'team', values: [{ field: 'name', value: 'Ada' }, { field: 'age', value: 3 }, { field: '_odd', value: null }] }, about: { live: true } },
    { id: 'i2', data: { collection: 'team', values: [{ field: 'on', value: false }] }, about: { live: false } },
  ],
  products: [{ id: 'p1', data: { name: 'Loaf', category: null, brand: null, tags: ['x'], shortDescription: null, description: 'One\nTwo', searchTitle: null, searchDescription: null, pictures: [], options: ['Size'], lines: [line] }, about: { state: 'active', currency: 'EUR', address: 'loaf' } }],
  translations: [{ id: 'de/home', data: { language: 'de', rows: [{ key: 'b', source: 'Bread', text: 'Brot', skip: false }, { key: 'a', source: 'Rye', text: '', skip: true }] }, about: { title: 'Home' } }],
  redirects: [{ id: 'redirects', data: { rows: [{ from: '/a,b', to: '/c', type: 302, on: false }, { from: '/z', to: 'https://x.y', type: 301, on: true }] }, about: {} }],
  menu: [{ id: 'w1', data: { rows: [{ kind: 'page', page: 'p1', visible: true, children: [{ kind: 'link', label: 'Out', address: 'https://x.y', newTab: true, visible: false }] }, { kind: 'heading', label: 'More', visible: true }] }, about: { pages: [] } }],
  search: [{ id: 'p1', data: { title: 'T', description: null }, about: { page: 'Home', address: '' } }],
  theme: [{ id: 'w1', data: { colors: { a: '#fff' } }, about: {} }],
}

test('an entry of every kind says the same after it was a file', () => {
  for (const [kind, entries] of Object.entries(ENTRIES) as Array<[Kind, Shown[]]>) {
    const file = FORMS[kind].path(entries[0]!, null)
    assert.match(file, FORMS[kind].owns, kind)
    const read = FORMS[kind].read(FORMS[kind].write(entries), file)
    assert.deepEqual(read.map(({ id }) => id), entries.map(({ id }) => id), kind)
    for (const [at, { data }] of read.entries()) assert.equal(revOf(whole(kind, data, null)), revOf(whole(kind, entries[at]!.data, null)), kind)
  }
})

test('what a file leaves out is what stands on Cliux, and nothing after the colon empties it', () => {
  const online = ENTRIES.posts[0]!.data
  const said = FORMS.posts.read('---\nid: b1\ntitle: New\nsearchDescription:\n---\n', 'content/posts/rye.md')[0]!.data
  const now = whole('posts', said, online) as Record<string, unknown>
  assert.deepEqual([now.title, now.category, now.searchDescription, now.address, now.text], ['New', 'news', null, 'rye', ''])
  const [item] = FORMS.collections.read('{"collection":"team","items":[{"id":"i1","values":{"age":4}}]}', 'content/collections/team/items.json')
  assert.deepEqual((whole('collections', item!.data, ENTRIES.collections[0]!.data).values as unknown[]).length, 3)
  const one = checked('products', { lines: [{ values: ['L'], price: '5.00' }] })
  assert.deepEqual((whole('products', one, ENTRIES.products[0]!.data).lines as unknown[])[0], { ...line, price: '5.00' })
})

test('a name nobody knows, a price in another spelling and a wrong type are said, and each rule has its sentence', () => {
  const no = (rule: string, kind: Kind, text: string, file = 'content/x') => {
    assert.throws(() => FORMS[kind].read(text, file), wrong(rule), `${kind}: ${text}`)
    assert.ok(rule in en.content.rules, rule)
  }
  no('unknown_field', 'posts', '---\ntitel: x\n---\n')
  no('unknown_field', 'products', '{"name":"x","prise":"1.00"}')
  no('unknown_field', 'collections', '{"collection":"team","items":[{"value":{}}]}')
  no('amount', 'products', '{"lines":[{"values":[],"price":"4,50"}]}')
  no('wrong_type', 'products', '{"lines":[{"values":[],"price":4.5}]}')
  no('wrong_type', 'posts', '---\ntitle: [a, b]\n---\n')
  no('missing', 'products', '{"lines":[{"price":"4.50"}]}')
  no('missing', 'translations', '{"language":"de","groups":[{"texts":[]}]}')
  no('missing', 'search', '{"pages":[{"title":"x"}]}')
  no('not_json', 'products', '{"name": }')
  no('not_json', 'menu', '[]')
  no('move_type', 'redirects', 'from,to,type,on\n/a,/b,300,true\n')
  no('move_on', 'redirects', 'from,to,type,on\n/a,/b,301,maybe\n')
  no('wrong_value', 'menu', '{"rows":[{"kind":"button"}]}')
})

test('an address from somewhere else cannot name a file outside its folder, or one a system does not keep', () => {
  for (const address of ['../../x', 'a/b', 'CON', '.hidden', '', 'İzmir ekmeği', 'x'.repeat(300), 'nul', 'a\0b', '..']) {
    const path = FORMS.posts.path({ id: 'b1', data: { address }, about: null }, null)
    assert.match(path, /^content\/posts\/[a-z0-9_][a-z0-9_-]{0,90}\.md$/, address)
    assert.notEqual(path, 'content/posts/con.md')
    assert.notEqual(path, 'content/posts/nul.md')
  }
})
