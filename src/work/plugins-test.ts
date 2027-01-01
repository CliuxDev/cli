// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Tried as Answer } from '../api/types.ts'
import { about, done, last, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-test.ts'
import { pluginOf, versionIn } from '../plugin/here.ts'
import { projectAt } from '../project/file.ts'
import { allSites, called, couldBeSure, one, sure } from '../project/where.ts'
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'

type Tried = z.infer<typeof Output>

/** Those that may run for the people who sign in to the site: all but a rejected or withdrawn one. */
const TESTABLE = ['draft', 'in_review', 'approved', 'published', 'superseded']

export async function run({ version: named, site: siteNamed, remove, yes, dryRun, ...which }: z.infer<typeof Input>, context: Context): Promise<Tried> {
  const { words, terminal } = context
  const session = await sessionOf(context)
  const { plugin, at } = await pluginOf(context, session, which, 'plugins test')
  const version = versionIn(plugin, named, TESTABLE)
  if (!version) throw new Refusal('cannot', { why: 'noVersion', message: words.plugins.nothingToTry(plugin.name) }, { next: 'cliux plugins upload' })
  const sites = await allSites(context, session, 'plugins test')
  const said = siteNamed ?? projectAt(terminal.cwd)?.file.site
  if (!sites.length) throw new Refusal('usage', { what: words.where.noSites }, { next: 'cliux login' })
  const site = said ? called(context, sites, said, '--site') : await one(context, sites, '--site', words.where.whichSite, (each) => [each.name, each.agency].filter(Boolean).join(', '))
  if (dryRun) {
    couldBeSure(context, session, site)
    return { state: 'dry_run', agency: plugin.agency, slug: plugin.slug, version, site: { id: site.id, name: site.name }, on: !remove, url: plugin.url }
  }
  await sure(context, session, site, { yes, question: remove ? words.plugins.takeOffQuestion(plugin.name, site.name) : words.plugins.tryQuestion(plugin.name, version, site.name) })
  const { site: on, ...tried } = await ask<Answer>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions/[version]/test', { command: 'plugins test', params: { ...at, version }, body: { siteId: site.id, remove } })
  return { state: 'done', agency: plugin.agency, slug: plugin.slug, ...tried, site: on }
}

export function show({ state, slug, version, site, on }: Tried, { words }: Context): Said {
  if (state === 'dry_run') return [about(site.name), ...wouldBe(words, on ? words.would.tryOut(slug, version, site.name) : words.would.takeOff(slug, site.name))]
  return [about(site.name), done(on ? words.plugins.tried(slug, version, site.name) : words.plugins.takenOff(slug, site.name)), on && last(faint(words.plugins.whoSees))]
}
