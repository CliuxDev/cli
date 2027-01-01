// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteCode } from '../api/types.ts'
import { assetUrl } from '../assets.ts'
import { about, beside, done, nextIs, rows, text, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import { compare, type One } from '../code/compare.ts'
import { keepSeen, mapIn, plain, seenOf, written, type Mapped, type Seen } from '../code/copy.ts'
import { localCode } from '../code/files.ts'
import { gitAt } from '../code/git.ts'
import { FROM_LENGTH } from '../code/ground.ts'
import type { input as Input, output as Output } from '../commands/code-pull.ts'
import { projectAt, writeProject } from '../project/file.ts'
import { own, removeInside, writeInside } from '../project/inside.ts'
import type { Context } from '../registry.ts'

type Pulled = z.infer<typeof Output>
type Did = Pulled['files'][number]['did']

/**
 * Brings the code of the website into its folder. What was changed here stays,
 * unless it was changed on Cliux as well: then nothing is written at all, until
 * somebody has looked.
 */
export async function run({ overwrite }: z.infer<typeof Input>, context: Context): Promise<Pulled> {
  const session = await sessionOf(context)
  const project = projectAt(context.terminal.cwd)
  if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  const { folder, file } = project
  const params = { siteId: file.site, websiteId: file.website }
  const code = await ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: 'code pull', doing: context.words.doing.reading, params })

  const map = mapIn(project)
  const [seen, git] = [seenOf(folder, file.website), await gitAt(folder)]
  const { files: local } = localCode(folder)
  const ones = await compare(code, local, { map, seen, git })
  const committed = (await git?.committed(ones.flatMap(({ path, state, rev }) => (state === 'gone' ? [{ path, rev: rev! }] : [])))) ?? new Set()

  const doOf = (one: One): Did => {
    // A file nobody changed here goes with its page or module; one that is in a commit can be had back.
    if (one.state === 'gone') return overwrite || seen[one.id!]?.rev === one.rev || committed.has(one.path) ? 'removed' : 'conflict'
    if (one.state === 'only_online' || one.state === 'online') return 'written'
    if (one.state === 'both') return overwrite ? 'written' : 'conflict'
    return one.state === 'here' && overwrite ? 'written' : one.state === 'same' ? 'same' : 'kept'
  }
  const known = ones.filter((one) => one.here !== null || one.online?.code)
  const files = known.map((one) => ({ one, did: doOf(one) }))
  const pulled: Pulled = {
    site: code.site,
    website: code.website,
    files: files.map(({ one: { path, was, online, why }, did }) => ({ file: path, did, was, why: did === 'conflict' ? why : null, changed: online?.changed ?? null })),
    empty: ones.filter((one) => one.here === null && !one.online?.code).map(({ path, online }) => ({ file: path, page: online!.name })),
    elements: false,
  }
  const conflicts = files.filter(({ did }) => did === 'conflict')
  if (conflicts.length) throw new Refusal('local_changes', { count: conflicts.length }, { next: 'cliux code diff', data: pulled })

  const next = new Map<string, Mapped>()
  const saw: Seen = {}
  for (const { one, did } of files) {
    const { path, was, online } = one
    if (did === 'removed') {
      removeInside(folder, path)
      continue
    }
    // The same name in other capitals may be the same file, so the old one goes before the new one comes.
    if (was) removeInside(folder, was)
    if (did === 'written') writeInside(folder, path, plain(online!.code!))
    else if (was) writeInside(folder, path, one.here!)
    if (!online) continue
    const { rev, sent } = online
    const before = [...map.values()].find(({ id }) => id === online.id)?.from ?? null
    next.set(path, { id: online.id, from: rev && rev !== sent?.rev ? rev.slice(0, FROM_LENGTH) : before })
    saw[online.id] = { rev, commit: git?.head ?? null }
  }
  // A page without code is seen as well: the first text for it is then known to replace nothing.
  for (const { online } of ones) if (online && !(online.id in saw)) saw[online.id] = { rev: online.rev, commit: git?.head ?? null }

  const elements = await ask<{ pages: Array<{ id: string; names: string[] }> }>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code/elements', { command: 'code pull', params }).catch((error: unknown) => {
    // The code is what was asked for. Without the names of the elements only one check is left out.
    if (error instanceof Refusal) return null
    throw error
  })
  const pathOf = new Map(ones.flatMap(({ id, path }) => (id ? [[id, path] as const] : [])))
  if (!elements) removeInside(folder, '.cliux/elements.json')
  else own(folder, 'elements.json', `${JSON.stringify({ version: 1, pages: Object.fromEntries(elements.pages.flatMap(({ id, names }) => (pathOf.has(id) ? [[pathOf.get(id)!.replace(/^code\/pages\//, ''), names]] : []))) }, null, 2)}\n`)
  own(folder, 'page.d.ts', readFileSync(assetUrl('code/page.d.ts'), 'utf8'))
  if (!existsSync(join(folder, 'code/jsconfig.json')) && next.size) writeInside(folder, 'code/jsconfig.json', readFileSync(assetUrl('code/jsconfig.json'), 'utf8'))
  keepSeen(folder, file.website, saw)
  const said = written(next)
  if (JSON.stringify(said) !== JSON.stringify(file.code ?? {})) writeProject({ folder, file: { ...file, code: said } })
  return { ...pulled, elements: elements !== null }
}

/** So many pages without code are named. */
const NAMED = 6
const SIGNS = { written: 'good', removed: 'gone', kept: 'changed', conflict: 'bad' } as const

export function show({ website, site, files, empty }: Pulled, { words }: Context): Said {
  const say = words.sync
  const changed = files.flatMap(({ file, did, was }) => (did === 'same' ? [] : [[file, was && did !== 'conflict' ? say.moved(was) : say.did[did], SIGNS[did]] as const]))
  const same = files.length - changed.length
  const stopped = files.some(({ did }) => did === 'conflict')
  const head = say.pullTitle(website.name, site.name)
  return [
    about(nameOf({ site, website })),
    ...(!changed.length ? [] : stopped ? [rows(changed, { head })] : [done(head), rows(changed)]),
    same > 0 && (changed.length ? text(faint(say.same(same))) : done(say.allSame(same))),
    !files.length && text(say.noCode),
    empty.length > 0 && beside(say.empty(empty.length, empty.slice(0, NAMED).map(({ file }) => file).join(', '), empty.length - NAMED)),
    !stopped && files.length > 0 && nextIs(words, files.some(({ did }) => did === 'kept') ? 'cliux code diff' : 'cliux dev'),
  ]
}
