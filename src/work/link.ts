// SPDX-License-Identifier: Apache-2.0
import { join, relative } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { about, beside, done, nextIs, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { nameOf } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/link.ts'
import { PROJECT_FILE, projectAt, writeProject } from '../project/file.ts'
import { allSites, pick, remember } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Linked = z.infer<typeof Output>

/** Says which website this folder is for. Naming it here is also the yes that lets this computer change it. */
export async function run(input: z.infer<typeof Input>, context: Context): Promise<Linked> {
  const { terminal } = context
  const session = await sessionOf(context)
  const before = projectAt(terminal.cwd)
  const sites = await allSites(context, session, 'link')
  // In a folder that says it already, nothing has to be chosen: the person sees its name and lets it be so.
  const { site, website } = await pick(context, sites, input.site ?? (input.website ? undefined : before?.file.site), input.website ?? (input.site ? undefined : before?.file.website))
  if (before && before.file.website !== website.id && before.file.code) throw new Refusal('linked_elsewhere', { file: PROJECT_FILE })
  const folder = before?.folder ?? terminal.cwd
  if (before?.file.website !== website.id || before.file.site !== site.id) writeProject({ folder, file: { version: 1, site: site.id, website: website.id } })
  if (session.profile !== null) remember(context, session.profile, site.id)
  const { id, name } = site
  return { site: { id, name }, website: { id: website.id, name: website.name }, canWrite: site.canWrite, file: relative(terminal.cwd, join(folder, PROJECT_FILE)) }
}

export const show = ({ site, website, canWrite, file }: Linked, { words }: Context): Said => [
  about(nameOf({ site, website })),
  done(words.link.done(website.name, site.name, file)),
  file.startsWith('..') && beside(words.link.above),
  !canWrite && beside(words.link.readOnly),
  nextIs(words, 'cliux status'),
]
