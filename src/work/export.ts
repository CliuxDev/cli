// SPDX-License-Identifier: Apache-2.0
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SavedPages, WebsiteCode } from '../api/types.ts'
import { beside, done, facts, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { dayOf } from '../cli/when.ts'
import { pageNames, pathsOf, plain } from '../code/copy.ts'
import { isPlainName } from '../code/files.ts'
import type { input as Input, output as Output } from '../commands/export.ts'
import { compare, isThere, onlineContent } from '../content/compare.ts'
import { KINDS } from '../content/kinds.ts'
import { putFields, putFiles } from '../content/save.ts'
import { writeInside } from '../project/inside.ts'
import { upTo } from '../project/many.ts'
import { whereOf } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { VERSION } from '../version.ts'

type Archive = z.infer<typeof Output>
const COMMAND = 'export'
/** The form of the files an archive is made of. A later one says another number, and this one stays readable. */
const FORMAT = 1

/**
 * A website as files, to keep or to read: how its pages are made, its code and
 * what it says. Nobody who visited it is in it. All of it is read first and the
 * folder is there only once it is whole, so half an archive is never taken for
 * one.
 */
export async function run({ folder: typed, ...named }: z.infer<typeof Input>, context: Context): Promise<Archive> {
  const { terminal, words } = context
  const session = await sessionOf(context)
  const { siteId, websiteId } = await whereOf(context, session, named, COMMAND)
  const params = { siteId, websiteId }
  if (typed) empty(context, typed)
  context.paper.tell([beside(words.archive.first)])

  const { first, all: saved } = await upTo(Infinity, (after) => ask<SavedPages>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/pages', { command: COMMAND, params, query: { after } }), ({ pages }) => pages)
  const { site, website } = first
  const at = new Date().toISOString()
  const to = empty(context, typed ?? `cliux-${pageNames(site.name, siteId)[0]}-${dayOf(at)}`)
  const code = await ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: COMMAND, doing: context.words.doing.reading, params }).catch((error: unknown) => {
    if (error instanceof Refusal && error.reason === 'unsupported_page') return null
    throw error
  })
  const online = await onlineContent(context, session, params, KINDS, { command: COMMAND, named: false })

  const made = `${to}.${randomUUID().slice(0, 8)}.part`
  try {
    const used = new Set<string>()
    const pages = saved.map(({ design, id, name, address }) => {
      if (design === null || design === undefined) return { id, name, address, file: null }
      const [called, other] = pageNames(address.replace(/^\/+/, '') || null, id)
      const file = `pages/${isPlainName(`${called}.json`) && !used.has(called) ? called : other}.json`
      used.add(file.slice('pages/'.length, -'.json'.length))
      writeInside(made, file, `${JSON.stringify({ format: FORMAT, id, name, address, design }, null, 2)}\n`)
      return { id, name, address, file }
    })
    const paths = pathsOf(code?.files ?? [], new Map())
    const coded = (code?.files ?? []).flatMap(({ id, code: text }) => {
      if (!text) return []
      writeInside(made, paths.get(id)!, plain(text))
      return [paths.get(id)!]
    })
    const ones = (await compare(online, [], { versions: {}, seen: null, git: null })).filter(isThere)
    const places = putFiles(made, ones.map((one) => ({ one, id: one.id, data: one.there, about: one.online!.about, fresh: true })), new Map())
    putFields(made, online.collections, places)
    const archive: Archive = {
      folder: relative(terminal.cwd, to) || '.',
      site,
      website,
      at,
      pages,
      code: coded.sort(),
      content: KINDS.filter((kind) => online.entries.has(kind)).map((kind) => ({ kind, count: ones.filter((one) => one.kind === kind).length })),
      without: [...(code ? [] : (['code'] as const)), ...online.without],
      restorable: false,
    }
    const { folder: _, ...kept } = archive
    writeInside(made, 'archive.json', `${JSON.stringify({ format: FORMAT, madeBy: `cliux ${VERSION}`, ...kept }, null, 2)}\n`)
    writeInside(made, 'README.md', words.archive.readme(website.name, site.name, dayOf(at)))
    // Into the empty folder somebody made for it, or as that folder.
    if (existsSync(to)) for (const one of readdirSync(made)) renameSync(join(made, one), join(to, one))
    else renameSync(made, to)
    rmSync(made, { recursive: true, force: true })
    return archive
  } catch (error) {
    rmSync(made, { recursive: true, force: true })
    if (error instanceof Refusal) throw error
    throw new Refusal('cannot_write', { file: relative(terminal.cwd, to), why: (error as Error).message })
  }
}

/** Where the archive is to be: a folder that is not there yet, or has nothing in it. */
function empty({ terminal: { cwd } }: Context, typed: string): string {
  const folder = resolve(cwd, typed)
  try {
    if (readdirSync(folder).length) throw new Refusal('folder_not_empty', { folder: relative(cwd, folder) || '.' })
  } catch (error) {
    if (error instanceof Refusal) throw error
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Refusal('cannot_write', { file: typed, why: (error as Error).message })
  }
  return folder
}

export function show({ folder, site, website, pages, code, content, without }: Archive, { words }: Context): Said {
  const say = words.archive
  const undrawn = pages.filter(({ file }) => !file)
  return [
    done(say.done(website.name, site.name, folder)),
    facts([[say.pages, String(pages.length - undrawn.length)], [say.code, String(code.length)], ...content.filter(({ count }) => count).map(({ kind, count }) => [words.content.kinds[kind], String(count)] as const)]),
    undrawn.length > 0 && beside(say.undrawn(undrawn.map(({ name }) => name).join(', '))),
    without.length > 0 && beside(say.without(without.map((one) => (one === 'code' ? say.code : words.content.kinds[one])).join(', '))),
  ]
}
