// SPDX-License-Identifier: Apache-2.0
import { change, settingsOf } from '../account/profiles.ts'
import type { Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { SitesPage } from '../api/types.ts'
import { agree, choose } from '../cli/ask.ts'
import { Refusal } from '../cli/refusal.ts'
import type { Context } from '../registry.ts'
import { projectAt, type Project } from './file.ts'

type Site = SitesPage['sites'][number]
type Website = Site['websites'][number]
export interface Named {
  site?: string | undefined
  website?: string | undefined
}
export interface Where {
  siteId: string
  websiteId: string
  /** The folder this is run in, when it is this website's. */
  project: Project | null
}

/** Every site this computer was given, page by page. */
export async function allSites(context: Context, session: Session, command: string, search?: string): Promise<Site[]> {
  const sites: Site[] = []
  let after: string | undefined
  do {
    const page: SitesPage = await ask<SitesPage>(context, session, 'GET /sites', { command, query: { search, after } })
    sites.push(...page.sites)
    after = page.next ?? undefined
  } while (after)
  return sites
}

/** The website a command is about: the one its flags name, or the one its folder is linked to. */
export async function whereOf(context: Context, session: Session, named: Named, command: string): Promise<Where> {
  const project = projectAt(context.terminal.cwd)
  if (!named.site && !named.website) {
    if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
    return { siteId: project.file.site, websiteId: project.file.website, project }
  }
  const siteNamed = named.site ?? project?.file.site
  if (!siteNamed) throw new Refusal('usage', { what: context.words.usage.missing('--site') }, { next: 'cliux sites list' })
  const { site, website } = await pick(context, await allSites(context, session, command), siteNamed, named.website)
  return { siteId: site.id, websiteId: website.id, project: project?.file.website === website.id ? project : null }
}

/** The site a command is about, where no website of it is meant. */
export async function siteOf(context: Context, session: Session, site: string | undefined, command: string): Promise<string> {
  if (site) return called(context, await allSites(context, session, command), site, '--site').id
  const project = projectAt(context.terminal.cwd)
  if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  return project.file.site
}

/** One site and one website of it. What was left out is asked, when somebody is there to answer and there is something to choose from. */
export async function pick(context: Context, sites: readonly Site[], siteNamed: string | undefined, websiteNamed: string | undefined): Promise<{ site: Site; website: Website }> {
  const { where: say } = context.words
  if (!sites.length) throw new Refusal('usage', { what: say.noSites }, { next: 'cliux login' })
  const site = siteNamed ? called(context, sites, siteNamed, '--site') : await one(context, sites, '--site', say.whichSite, (each) => [each.name, each.agency].filter(Boolean).join(', '))
  if (!site.websites.length) throw new Refusal('usage', { what: say.noWebsite(site.name) })
  const website = websiteNamed ? called(context, site.websites, websiteNamed, '--website') : await one(context, site.websites, '--website', say.whichWebsite(site.name), (each) => each.name)
  return { site, website }
}

/** By its id, or by a name only one of them has. */
export function called<T extends { id: string; name: string }>({ words }: Context, all: readonly T[], said: string, flag: string, list = 'cliux sites list'): T {
  const plain = (text: string) => text.trim().toLocaleLowerCase()
  const byId = all.find(({ id }) => id === said)
  const byName = all.filter(({ name }) => plain(name) === plain(said))
  if (byId) return byId
  if (byName.length === 1) return byName[0]!
  throw new Refusal('usage', { what: byName.length ? words.where.several(flag, byName.map(({ id }) => id).join(', ')) : words.where.none(flag, said) }, { next: list })
}

/** The only one there is, or the one that is chosen. */
export async function one<T extends { id: string; name: string }>(context: Context, all: readonly T[], flag: string, question: string, label: (each: T) => string): Promise<T> {
  if (all.length === 1) return all[0]!
  const id = await choose(context, { flag, question, options: all.map((each) => ({ value: each.id, label: label(each) })) })
  return all.find((each) => each.id === id)!
}

/**
 * Before something is changed. The first time a site is changed from this
 * computer its name and the account are shown and somebody says yes, whatever
 * flags were given: a folder that was cloned names a site its author chose.
 * `cliux link` with the site's name counts as that yes. A build brings its own
 * key, which was made for the places it reaches.
 */
export async function sure(context: Context, session: Session, site: { id: string; name: string }, { yes, question }: { yes: boolean; question: string }): Promise<void> {
  const { profile } = session
  const known = isKnown(context, session, site.id)
  if (known && yes) return
  couldBeSure(context, session, site)
  await agree(context, { flag: '--yes', question: [known ? '' : context.words.where.first(site.name, profile!), yes ? context.words.where.goOn : question].filter(Boolean).join(' ') })
  if (!known) remember(context, profile!, site.id)
}

/** Whether `sure` could get its yes here. A `--dry-run` asks this too, or it would promise what the command itself then refuses. */
export function couldBeSure(context: Context, session: Session, site: { id: string; name: string }): void {
  if (!isKnown(context, session, site.id) && (context.json || !context.terminal.asks)) throw new Refusal('site_unconfirmed', { site: site.name }, { next: `cliux link --site ${site.id}` })
}

export const isKnown = ({ terminal: { env } }: Context, { profile }: Session, siteId: string): boolean => profile === null || (settingsOf(env).known[profile] ?? []).includes(siteId)

export function remember({ terminal: { env } }: Context, profile: string, siteId: string): void {
  change(env, (settings) => {
    settings.known[profile] = [...new Set([...(settings.known[profile] ?? []), siteId])]
  })
}
