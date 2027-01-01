// SPDX-License-Identifier: Apache-2.0
import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Drawn, OnlineFile, WebsiteCode } from '../api/types.ts'
import { about, beside, onTheWay } from '../cli/blocks.ts'
import { Refusal, sentenceOf } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import { checkCode } from '../code/check.ts'
import { compare } from '../code/compare.ts'
import { mapIn, revOf, seenOf } from '../code/copy.ts'
import { elementsOf, localCode } from '../code/files.ts'
import type { input as Input, output as Output } from '../commands/dev.ts'
import { keepOpen } from '../dev/local.ts'
import { serveSite, type SiteOptions } from '../dev/site.ts'
import { projectAt } from '../project/file.ts'
import type { Context } from '../registry.ts'
import { foundRows } from './code-check.ts'

const PUBLIC = 'code/public/'

export async function run(input: z.infer<typeof Input>, context: Context): Promise<z.infer<typeof Output>> {
  const { terminal, words, language, paper } = context
  const session = await sessionOf(context)
  const project = projectAt(terminal.cwd)
  if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  const { folder, file } = project
  const params = { siteId: file.site, websiteId: file.website }
  const readOnline = () => ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: 'dev', doing: context.words.doing.reading, params })
  let online = await readOnline()
  if (!lstatSync(join(folder, 'code'), { throwIfNoEntry: false })?.isDirectory()) throw new Refusal('folder_missing', { folder: 'code' }, { next: 'cliux code pull' })

  /** What is in the files and not on Cliux. What is only newer there is shown as it is there, as a push would leave it. */
  async function mine() {
    const ones = await compare(online, localCode(folder).files, { map: mapIn(projectAt(folder)!), seen: session.profile === null ? null : seenOf(folder, file.website), git: null })
    return { behind: ones.filter(({ state, here }) => state === 'online' && here !== null), changed: ones.filter(({ state, here }) => here !== null && ['here', 'new', 'both', 'gone'].includes(state)) }
  }

  /** The page an address opens, and the record it names when the page is the template of a collection. */
  function placeOf(address: string): { page: OnlineFile; item?: string } | null {
    const pageAt = (where: string) => online.files.find((one) => one.kind === 'page' && one.address === where)
    const page = pageAt(address)
    if (page) return { page }
    const cut = address.lastIndexOf('/')
    const template = cut > 0 ? pageAt(address.slice(0, cut)) : undefined
    return template ? { page: template, item: address.slice(cut + 1) } : null
  }

  // Cliux draws one page at a time for a computer, and a change reloads every page that is open.
  let turn: Promise<unknown> = Promise.resolve()
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const now = turn.then(work)
    turn = now.catch(() => {})
    return now
  }

  async function drawAt(address: string): Promise<string> {
    let place = placeOf(address)
    if (!place) {
      // Made since, perhaps.
      online = await readOnline()
      place = placeOf(address)
    }
    if (!place) throw new Refusal('not_found', { what: 'page' })
    const { page, item } = place
    const { changed } = await mine()
    const textOf = (id: string) => changed.find((one) => one.id === id)?.here ?? undefined
    const modules = changed.filter(({ kind }) => kind === 'public').map(({ path, here }) => ({ name: path.slice(PUBLIC.length), code: here! }))
    const { html } = await ask<Drawn>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/code/draw', { command: 'dev', params, body: { page: page.id, item, site: textOf('site'), code: textOf(page.id), modules } })
    return html
  }

  const draw: SiteOptions['draw'] = async (address) => {
    try {
      return { html: await inTurn(() => drawAt(address)) }
    } catch (error) {
      if (!(error instanceof Refusal)) throw error
      // Nothing was changed by it, so there is no doubt about what happened: there was no answer.
      const refusal = error.reason === 'outcome_unknown' ? new Refusal('offline', error.facts) : error
      const says = sentenceOf(refusal, words)
      context.event('not_shown', { address: `/${address}`, reason: refusal.reason, message: says })
      paper.tell([beside(`/${address}: ${says}`)])
      return { refusal, says, pages: refusal.reason === 'not_found' || refusal.reason === 'cannot' ? online.files.flatMap(({ kind, name, address: at }) => (kind === 'page' && at !== null ? [{ name, address: at }] : [])) : [] }
    }
  }

  const textsOf = (files: ReadonlyArray<{ file: string; code: string }>) => files.map((one) => `${one.file} ${revOf(one.code)}`).join('\n')
  let last = textsOf(localCode(folder).files)
  function problems() {
    const { files } = localCode(folder)
    const named = [...online.files.filter(({ kind }) => kind === 'public').map(({ name }) => name), ...files.filter(({ kind }) => kind === 'public').map((one) => one.file.slice(PUBLIC.length))]
    return checkCode(files, elementsOf(folder), [...new Set(named)]).errors
  }
  const tell = (errors: ReturnType<typeof problems>) => {
    if (errors.length) paper.tell(onTheWay([foundRows(errors, words, 'bad')]))
  }

  const passedOver = new Set<string>()
  const { behind } = await mine()
  const { site, website } = online
  paper.tell([about(nameOf(online))])
  const url = await keepOpen(context, {
    command: 'dev',
    port: input.port,
    open: input.open,
    ready: words.local.ready(website.name, site.name),
    more: [words.local.stop, faint(words.local.still), ...(behind.length ? [words.sync.behind(website.name, behind.map(({ path }) => path).join(', '))] : [])],
    start: async () => {
      const server = await serveSite({
        port: input.port,
        cliux: session.server,
        folder: join(folder, 'code'),
        language,
        draw,
        async changed() {
          const now = textsOf(localCode(folder).files)
          if (now === last) return false
          last = now
          const errors = problems()
          context.event('changed', { errors })
          paper.tell([beside(words.local.changed(errors.length))])
          tell(errors)
          return true
        },
        kept(what) {
          if (passedOver.has(what)) return
          passedOver.add(what)
          context.event('kept', { what })
          paper.tell([beside(words.local.kept(what))])
        },
      })
      tell(problems())
      return server
    },
  })
  return { url, site, website }
}
