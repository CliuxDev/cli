// SPDX-License-Identifier: Apache-2.0
import { lstatSync, readFileSync } from 'node:fs'
import { basename, dirname, relative, resolve } from 'node:path'
import type * as z from 'zod'
import page from '../../contract/page.json' with { type: 'json' }
import { sessionOf, type Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { CodeSent, WebsiteCode } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { about, beside, done, last, onTheWay, rows, step, text, type Said } from '../cli/blocks.ts'
import { compareLines, counted } from '../cli/diff.ts'
import { Refusal } from '../cli/refusal.ts'
import { bad, faint, good, nameOf, typed as marked } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import { inTheWay } from '../code/blocked.ts'
import { checkCode } from '../code/check.ts'
import { compare, isReplaceable, wordFor, type Local, type One } from '../code/compare.ts'
import { keepSeen, mapIn, plain, seenOf, written, type Mapped } from '../code/copy.ts'
import { chosen, elementsOf, localCode, type CodeText } from '../code/files.ts'
import { gitAt, type Git } from '../code/git.ts'
import type { input as Input, output as Output } from '../commands/code-push.ts'
import { projectAt, writeProject, type Project } from '../project/file.ts'
import { allSites, called, couldBeSure, isKnown, remember, sure } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { foundRows } from './code-check.ts'

type Given = z.infer<typeof Input>
type Pushed = z.infer<typeof Output>
type Website = Pushed['websites'][number]

/** One run: who asks, from which folder, and what lies in it. */
interface Run {
  context: Context
  session: Session
  given: Given
  folder: string
  project: Project | null
  git: Git | null
  files: Named[]
  /** The websites were named with `--sites`: only modules go, and each is found there by its name. */
  many: boolean
}
type Named = CodeText & Local

/** What is to be done on one website, decided on what stood there when it was looked at. */
interface Plan {
  target: { siteId: string; websiteId: string }
  code: WebsiteCode
  send: One[]
  remove: One[]
  /** Something stands in the way of these. */
  blocked: One[]
  /** The same on both sides. */
  same: One[]
  behind: One[]
}

export async function run(given: Given, context: Context): Promise<Pushed> {
  const session = await sessionOf(context)
  const project = projectAt(context.terminal.cwd)
  const sites = given.sites.flatMap((one) => one.split(',')).map((one) => one.trim()).filter(Boolean)
  const many = sites.length > 0
  if (!project && !many) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  if (many && given.deleteModule.length) throw new Refusal('usage', { what: context.words.usage.notTogether('--sites', '--delete-module') })
  const folder = project?.folder ?? context.terminal.cwd
  const files = many ? modulesNamed(context, folder, given.files) : filesIn(folder, given, context)
  const it: Run = { context, session, given, folder, project, git: await gitAt(folder), files, many }

  // Every website is looked at before any is written to: what is in the way on the last one stops the first one too.
  const plans: Plan[] = []
  for (const target of many ? await targetsOf(it, sites) : [{ siteId: project!.file.site, websiteId: project!.file.website }]) plans.push(await planFor(it, target))
  allow(it, plans)
  const problems = given.unchecked ? [] : problemsOf(it, plans)
  if (problems.length) throw new Refusal('check_failed', { count: problems.length }, { data: answer('stopped', plans, { problems }) })
  const busy = plans.filter((plan) => goingIn(plan) > 0)
  if (busy.some((plan) => goingIn(plan) > page.pushFiles)) throw new Refusal('usage', { what: context.words.sync.tooMany(page.pushFiles) })
  if (given.dryRun) {
    if (!many && busy.length) couldBeSure(context, session, plans[0]!.code.site)
    return answer('dry_run', plans)
  }

  if (busy.length) await agreed(it, busy)
  for (const [count, plan] of plans.entries()) {
    try {
      plans[count] = await sendTo(it, plan)
    } catch (error) {
      if (!(error instanceof Refusal) || plans.length === 1) throw error
      const left = plans.slice(count).map(({ target }) => target.websiteId)
      const why = (context.words.refusals[error.reason] as (facts: Refusal['facts']) => string)(error.facts)
      const again = ['cliux code push', ...given.files.map(typed), '--sites', left.join(','), ...(given.unchecked ? ['--unchecked'] : []), ...(given.yes ? ['--yes'] : [])].join(' ')
      throw new Refusal('stopped_at', { website: `${plan.code.website.name} (${plan.code.site.name})`, why, done: count, left: left.length }, { next: again, data: answer('stopped', plans.slice(0, count), { left }) })
    }
  }
  return answer('sent', plans)
}

const goingIn = ({ send, remove }: Plan) => send.length + remove.length
/** A word of a command, so that a shell reads it back as it was. */
const typed = (word: string) => (/^[\w./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`)

function filesIn(folder: string, given: Given, { paper, words }: Context): Named[] {
  const { files, links } = localCode(folder)
  if (!files.length && !given.deleteModule.length) throw new Refusal('folder_missing', { folder: 'code/' }, { next: 'cliux code pull' })
  for (const link of links) paper.warn(`${link} ${words.code.rules.link()}`)
  return files
}

/** The modules that were named, from wherever they lie: a folder many websites share is no website's own. */
function modulesNamed({ terminal, words }: Context, folder: string, named: readonly string[]): Named[] {
  if (!named.length) throw new Refusal('usage', { what: words.usage.missing('<files>') })
  const files = named.map((one): Named => {
    const at = resolve(terminal.cwd, one)
    const kind = basename(dirname(at))
    if (!lstatSync(at, { throwIfNoEntry: false })?.isFile()) throw new Refusal('usage', { what: words.sync.noFile(one) })
    if ((kind !== 'public' && kind !== 'canvas') || !at.endsWith('.js')) throw new Refusal('usage', { what: words.sync.onlyModules(one) })
    const bytes = readFileSync(at)
    return { file: `code/${kind}/${basename(at)}`, kind, code: bytes.toString('utf8'), bytes: bytes.length, from: relative(folder, at).replaceAll('\\', '/') }
  })
  const twice = files.find(({ file }, at) => files.findIndex((one) => one.file === file) !== at)
  if (twice) throw new Refusal('usage', { what: words.sync.twice(twice.file) })
  return files
}

/** Each a site by its name or id, when it has one website, or a website by its id. */
async function targetsOf({ context, session }: Run, said: readonly string[]): Promise<Plan['target'][]> {
  const { where: say } = context.words
  const sites = await allSites(context, session, 'code push')
  const targets = said.map((one) => {
    const owner = sites.find(({ websites }) => websites.some(({ id }) => id === one))
    if (owner) return { siteId: owner.id, websiteId: one }
    const { id, name, websites } = called(context, sites, one, '--sites')
    if (websites.length !== 1) throw new Refusal('usage', { what: websites.length ? say.several('--sites', websites.map((each) => each.id).join(', ')) : say.noWebsite(name) })
    return { siteId: id, websiteId: websites[0]!.id }
  })
  return targets.filter(({ websiteId }, at) => targets.findIndex((one) => one.websiteId === websiteId) === at)
}

async function planFor({ context, session, given, folder, project, git, files, many }: Run, target: Plan['target']): Promise<Plan> {
  const { sync: say } = context.words
  const code = await ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: 'code push', doing: context.words.doing.reading, params: { ...target } })
  const map = project?.file.website === target.websiteId ? mapIn(project) : new Map<string, Mapped>()
  const all = await compare(code, files, { map, seen: session.profile === null || !project ? null : seenOf(folder, target.websiteId), git })
  const liesAt = ({ was, path }: One) => was ?? path

  const wanted = given.files.length && !many ? chosen(context, folder, given.files, files.map(({ file }) => file)) : null
  const ones = all.filter((one) => one.here !== null && (!wanted || wanted.has(liesAt(one))))
  const remove = given.deleteModule.flatMap((name) => {
    const [path] = chosen(context, folder, [name], [...all.map(liesAt), ...map.keys()])
    const one = all.find((each) => liesAt(each) === path)
    // An earlier run took it away, and a build asks for the same each time.
    if (!one) return []
    if (one.kind === 'page' || one.kind === 'site') throw new Refusal('usage', { what: say.onlyModules(name) })
    if (one.here !== null) throw new Refusal('usage', { what: say.stillHere(liesAt(one)) })
    return [one]
  })
  // A module that is called something else on Cliux by now was changed there, whatever it says.
  const isBlocked = ({ state, was }: One) => state === 'both' || state === 'gone' || state === 'no_page' || (state === 'here' && was !== null)
  return {
    target,
    code,
    send: ones.filter((one) => (one.state === 'here' || one.state === 'new') && !isBlocked(one)),
    remove: remove.filter(({ why }) => !why),
    blocked: [...ones.filter(isBlocked), ...remove.filter(({ why }) => why)],
    same: ones.filter(({ state }) => state === 'same'),
    behind: ones.filter(({ state }) => state === 'online'),
  }
}

/** Ends here when something is in the way, unless whoever asks has named exactly that with `--replace-online`. */
function allow({ given, git, many }: Run, plans: readonly Plan[]): void {
  const all = plans.flatMap(({ blocked, target }) => blocked.map((one) => ({ website: target.websiteId, one })))
  if (!all.length) return
  const replace = all.every(({ one }) => isReplaceable(one)) ? wordFor(all) : null
  if (replace && given.replaceOnline === replace) {
    for (const plan of plans) {
      plan.send.push(...plan.blocked.filter(({ here }) => here !== null))
      plan.remove.push(...plan.blocked.filter(({ here }) => here === null))
      plan.blocked = []
    }
    return
  }
  throw inTheWay(all.map(({ one }) => ({ why: one.why, commit: one.online?.sent?.commit ?? null })), { git, group: 'code', here: !many, data: answer('stopped', plans, { replace }) })
}

/** The files that go are held against what the website will have, not against what lies here. */
function problemsOf({ files, folder, many }: Run, plans: readonly Plan[]): Pushed['problems'] {
  const found = new Map<string, Pushed['problems'][number]>()
  for (const { code, send, remove } of plans) {
    const modules = [...code.files.filter(({ kind, id }) => kind === 'public' && !remove.some((one) => one.id === id)).map(({ name }) => name), ...send.filter(({ kind, online }) => kind === 'public' && !online).map(({ path }) => basename(path))]
    const goes = new Set(send.map(({ path, was }) => was ?? path))
    for (const one of checkCode(files, many ? null : elementsOf(folder), modules).errors) if (goes.has(one.file)) found.set([one.file, one.line, one.column, one.rule].join(':'), one)
  }
  return [...found.values()]
}

async function agreed({ context, session, given, many }: Run, busy: readonly Plan[]): Promise<void> {
  const { words, paper } = context
  paper.tell([...titleOf(busy.map(saidOf)), step(words.did.compared), ...onTheWay(listed(busy.map(saidOf), context))])
  const question = words.sync.question(busy.reduce((sum, plan) => sum + goingIn(plan), 0), busy.map(({ code }) => code.website.name).join(', '))
  if (!many) return sure(context, session, busy[0]!.code.site, { yes: given.yes, question })
  if (!given.yes) await agree(context, { flag: '--yes', question })
  // Whoever types the name of a site means that site, as with `cliux link`.
  if (session.profile !== null) for (const { code } of busy) remember(context, session.profile, code.site.id)
}

/** Sends what was decided. When somebody was faster by a moment, it looks once more and decides anew: that may have been a build of an earlier commit. */
async function sendTo(it: Run, plan: Plan): Promise<Plan> {
  try {
    return note(it, plan, await post(it, plan))
  } catch (error) {
    if (!(error instanceof Refusal) || error.reason !== 'changed_online') throw error
    const again = await planFor(it, plan.target)
    allow(it, [again])
    return note(it, again, await post(it, again))
  }
}

/** The modules that were made, by their file. */
async function post({ context, session, git, files }: Run, { target, code, send, remove, same }: Plan): Promise<ReadonlyMap<string, string>> {
  const from = new Map(files.map((one) => [one.file, one.from ?? one.file]))
  const diskPath = ({ path, was }: One) => from.get(was ?? path)!
  // A file that is the same is only noted down, so that a build of an earlier commit finds that a later one was there.
  const later: One[] = []
  if (git && isKnown(context, session, code.site.id)) {
    for (const one of same) {
      const last = one.online?.sent?.commit
      if (one.online?.rev && last !== git.head && (!last || (await git.holds(last)) === 'yes')) later.push(one)
    }
  }
  const committed = (await git?.committed([...send, ...later].map((one) => ({ path: diskPath(one), rev: one.rev! })))) ?? new Set<string>()
  const noted = later.filter((one) => committed.has(diskPath(one))).slice(0, page.pushFiles - send.length - remove.length)
  if (!send.length && !remove.length && !noted.length) return new Map()
  const text = (one: One) => ({ code: one.here!, commit: committed.has(diskPath(one)) ? git!.head : null })
  const sent = await ask<CodeSent>(context, session, 'POST /sites/[siteId]/websites/[websiteId]/code', {
    command: 'code push',
    doing: context.words.doing.sendingCode,
    params: { ...target },
    body: {
      files: [...send.filter(({ online }) => online), ...noted].map((one) => ({ id: one.id, stamp: one.online!.stamp, ...text(one) })),
      add: send.filter(({ online }) => !online).map((one) => ({ kind: one.kind, name: basename(one.path), ...text(one) })),
      remove: remove.map(({ id, online }) => ({ id, stamp: online!.stamp })),
    },
  })
  return new Map(sent.files.map(({ id, name }) => [`code/${name}`, id]))
}

/** Writes down what this computer knows of the website now. A build keeps nothing: the next one starts from the repository again. */
function note({ session, folder, project, git }: Run, plan: Plan, made: ReadonlyMap<string, string>): Plan {
  if (session.profile === null || !project) return plan
  const { target, send, remove, same } = plan
  const seen = seenOf(folder, target.websiteId)
  const idOf = ({ path, id, online }: One) => (online ? id! : made.get(path)!)
  for (const one of [...send, ...same]) seen[idOf(one)] = { rev: one.rev, commit: git?.head ?? null }
  for (const { id } of remove) delete seen[id!]
  keepSeen(folder, target.websiteId, seen)
  if (project.file.website !== target.websiteId) return plan
  const map = mapIn(project)
  for (const [path, { id }] of map) if (remove.some((one) => one.id === id)) map.delete(path)
  for (const one of [...send, ...same]) if (!one.was && map.get(one.path)?.id !== idOf(one)) map.set(one.path, { id: idOf(one), from: null })
  const code = written(map)
  if (JSON.stringify(code) !== JSON.stringify(project.file.code ?? {})) writeProject({ folder, file: { ...project.file, code } })
  return plan
}

const answer = (state: Pushed['state'], plans: readonly Plan[], more: Partial<Pushed> = {}): Pushed => ({ state, websites: plans.map(saidOf), left: [], replace: null, problems: [], ...more })

function saidOf({ code, send, remove, blocked, same, behind }: Plan): Website {
  const lines = ({ online, here }: One) => counted(compareLines(plain(online?.code ?? ''), here ?? ''))
  return {
    site: code.site,
    website: code.website,
    files: [...send.map((one) => ({ file: one.path, what: one.online?.rev ? ('changed' as const) : ('new' as const), ...lines(one) })), ...remove.map((one) => ({ file: one.path, what: 'deleted' as const, ...lines(one) }))],
    behind: behind.map(({ path }) => path),
    blocked: blocked.map(({ path, why, online }) => ({ file: path, why: why ?? 'changed', changed: online?.changed ?? null })),
    same: same.length,
  }
}

const listed = (websites: readonly Website[], { words: { sync: say } }: Context): Said =>
  websites.map(
    ({ site, website, files }) =>
      files.length > 0 &&
      rows(
        files.map(({ file, what, added, removed }) => [file, `${say.what[what]}  ${added ? good(`+${added}`) : faint('+0')} ${removed ? bad(`-${removed}`) : faint('-0')}`, what === 'deleted' ? 'gone' : what] as const),
        { head: say.pushTitle(website.name, site.name) }
      )
  )
/** One website is named above everything, several each where it is its turn. */
const titleOf = (websites: readonly Website[]): Said => [websites.length === 1 && about(nameOf(websites[0]!))]

export function show({ state, websites, problems, replace }: Pushed, context: Context): Said {
  const { terminal, words, language } = context
  const say = words.sync
  const name = titleOf(websites)
  if (problems.length) return [...name, foundRows(problems, words, 'bad', words.code.errors)]
  const blocked = websites.flatMap((one) => one.blocked.map((each) => ({ ...each, website: one.website.name })))
  if (blocked.length)
    return [
      ...name,
      rows(blocked.map(({ file, why, changed, website }) => [websites.length > 1 ? `${website}: ${file}` : file, `${say.why[why]}${changed ? `. ${say.changedBy(when(changed.at, language), changed.by, changed.from)}` : ''}`, 'bad'] as const)),
      replace && last(faint(say.replaceWith(replace))),
    ]
  const going = websites.filter(({ files }) => files.length)
  const waits = state === 'sent' ? going : []
  const elsewhere = waits.length > 1 || (waits.length && waits[0]!.website.id !== projectAt(terminal.cwd)?.file.website)
  return [
    ...name,
    ...(state !== 'dry_run' ? websites.map(({ site, website, files }) => done(files.length ? say.sent(files.length, website.name, site.name) : say.nothingNew(website.name, site.name))) : going.length ? listed(websites, context) : [text(say.nothingToSend)]),
    ...websites.map(({ behind, website }) => behind.length > 0 && beside(say.behind(website.name, behind.join(', ')))),
    state === 'dry_run' && going.length > 0 && last(faint(words.would.nothing)),
    elsewhere ? rows(waits.map(({ site, website }) => [marked(`cliux publish --site ${site.id} --website ${website.id}`), website.name] as const), { head: say.notLiveThere, to: 'say' }) : waits.length > 0 && last(say.notLive),
  ]
}
