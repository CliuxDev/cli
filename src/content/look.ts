// SPDX-License-Identifier: Apache-2.0
import { relative, resolve } from 'node:path'
import { sessionOf, type Session } from '../account/session.ts'
import { Refusal } from '../cli/refusal.ts'
import { seenOf, type Seen } from '../code/copy.ts'
import { gitAt, type Git } from '../code/git.ts'
import { projectAt, type Project } from '../project/file.ts'
import type { Context } from '../registry.ts'
import { compare, onlineContent, type One, type Online } from './compare.ts'
import { filesIn, FORMS, localContent, type Problem } from './files.ts'
import { KINDS, type Kind } from './kinds.ts'
import { versionsIn, type Versions } from './versions.ts'

export interface Look {
  session: Session
  project: Project
  params: { siteId: string; websiteId: string }
  git: Git | null
  seen: Seen | null
  versions: Versions
  online: Online
  ones: One[]
  problems: Problem[]
  /** Links, which are not followed, and files that are of no kind. */
  links: string[]
  ignored: string[]
  /** The name of the text each file had when it was read. */
  read: Map<string, string>
}

/** The folder a command is run in, and who runs it. */
export async function begin(context: Context): Promise<{ session: Session; project: Project }> {
  const session = await sessionOf(context)
  const project = projectAt(context.terminal.cwd)
  if (!project) throw new Refusal('not_linked', {}, { next: 'cliux link' })
  return { session, project }
}

/** What was named: kinds by their name, and files or folders of `content/`, each of which is of one kind. */
export function namedIn({ terminal, words }: Context, folder: string, typed: readonly string[], among: readonly Kind[]): { kinds: Kind[]; files: Set<string> | null } {
  const all = filesIn(folder).files.filter((file) => among.some((kind) => FORMS[kind].owns.test(file)))
  const kindOf = (file: string) => among.find((kind) => FORMS[kind].owns.test(file))!
  if (!typed.length) return { kinds: among.filter((kind) => all.some((file) => kindOf(file) === kind)), files: null }
  const [kinds, files] = [new Set<Kind>(), new Set<string>()]
  for (const one of typed) {
    if ((KINDS as readonly string[]).includes(one)) {
      if (!among.includes(one as Kind)) throw new Refusal('usage', { what: words.content.onlyRead(one) })
      kinds.add(one as Kind)
      for (const file of all) if (kindOf(file) === one) files.add(file)
      continue
    }
    const plainly = one.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '')
    const ways = [relative(folder, resolve(terminal.cwd, one)).replaceAll('\\', '/'), plainly, `content/${plainly}`]
    const fits = ways.map((way) => all.filter((file) => file === way || file.startsWith(`${way}/`))).find((some) => some.length)
    if (!fits) throw new Refusal('usage', { what: words.content.noFile(one, KINDS.join(', ')) })
    for (const file of fits) {
      files.add(file)
      kinds.add(kindOf(file))
    }
  }
  return { kinds: among.filter((kind) => kinds.has(kind)), files }
}

/** Both sides of these kinds, one against the other. */
export async function look(context: Context, { session, project }: { session: Session; project: Project }, kinds: readonly Kind[], how: { command: string; named: boolean }): Promise<Look> {
  const { folder, file } = project
  const params = { siteId: file.site, websiteId: file.website }
  const { entries, ...files } = localContent(folder, kinds)
  const [versions, seen, git] = [versionsIn(folder), session.profile === null ? null : seenOf(folder, file.website, 'content.json'), await gitAt(folder)]
  const online = await onlineContent(context, session, params, kinds, how)
  return { session, project, params, git, seen, versions, online, ones: await compare(online, entries, { versions, seen, git }), ...files }
}
