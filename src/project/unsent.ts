// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteCode } from '../api/types.ts'
import { nextIs, rows, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { compare } from '../code/compare.ts'
import { mapIn, revOf as codeRev, seenOf } from '../code/copy.ts'
import { localCode } from '../code/files.ts'
import { gitAt } from '../code/git.ts'
import { seenKey } from '../content/compare.ts'
import { localContent } from '../content/files.ts'
import { SENT_KINDS } from '../content/kinds.ts'
import { look } from '../content/look.ts'
import { revOf as contentRev, whole } from '../content/shape.ts'
import type { Context } from '../registry.ts'
import type { Words } from '../words/index.ts'
import { projectAt, type Project } from './file.ts'

/** Changed here, whether or not it was changed on Cliux as well. */
const MINE = new Set(['here', 'new', 'both'])

/**
 * The files of this folder that were changed and never sent, when the folder is
 * for this website. "Everything is live" is true of what is saved on Cliux, and
 * is read as if it were said of the file somebody has just changed.
 *
 * What this computer saw last says where to look, and only then is Cliux asked:
 * a build may have sent the same file since. A build itself has no such record,
 * and sends before it publishes. Nothing is claimed that is not certain.
 */
export async function unsentIn(context: Context, session: Session, websiteId: string): Promise<string[]> {
  if (session.profile === null) return []
  try {
    const project = projectAt(context.terminal.cwd)
    if (project?.file.website !== websiteId) return []
    return [...(await codeOf(context, session, project)), ...(await contentOf(context, session, project))]
  } catch (error) {
    // The command was asked for something else, which it can still say.
    if (error instanceof Refusal && error.reason !== 'cancelled') return []
    throw error
  }
}

async function codeOf(context: Context, session: Session, project: Project): Promise<string[]> {
  const { folder, file } = project
  const [map, seen, { files }] = [mapIn(project), seenOf(folder, file.website), localCode(folder)]
  const differs = files.some(({ file: path, code }) => code !== '' && codeRev(code) !== seen[map.get(path)?.id ?? '']?.rev)
  if (!Object.keys(seen).length || !differs) return []
  const code = await ask<WebsiteCode>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/code', { command: 'status', params: { siteId: file.site, websiteId: file.website } })
  return (await compare(code, files, { map, seen, git: await gitAt(folder) })).filter(({ state }) => MINE.has(state)).map(({ path, was }) => was ?? path)
}

async function contentOf(context: Context, session: Session, project: Project): Promise<string[]> {
  const { folder, file } = project
  const seen = seenOf(folder, file.website, 'content.json')
  if (!Object.keys(seen).length) return []
  const { entries } = localContent(folder, SENT_KINDS)
  const differs = entries.filter(({ kind, id, data }) => {
    const saw = id ? seen[seenKey({ kind, id })] : undefined
    const rev = contentRev(whole(kind, data, null))
    return rev !== saw?.rev && rev !== saw?.asked
  })
  if (!differs.length) return []
  const { ones } = await look(context, { session, project }, SENT_KINDS.filter((kind) => differs.some((one) => one.kind === kind)), { command: 'status', named: false })
  return [...new Set(ones.filter(({ state }) => MINE.has(state)).map(({ local }) => local!.file))]
}

/** The command that sends them: the code first, when there is some of both. */
export const sendsThem = (files: readonly string[]): string => (files.some((file) => file.startsWith('code/')) ? 'cliux code push' : 'cliux content push')

const MOST = 5
/** To a person, as a list, and what to type next. */
export const unsentSaid = (files: readonly string[], words: Words, { next }: { next: boolean }): Said =>
  files.length ? [rows([...files.slice(0, MOST).map((file) => [file, '', 'changed'] as const), ...(files.length > MOST ? [[words.asked.more(files.length - MOST), ''] as const] : [])], { head: words.publish.unsent, to: 'say' }), next && nextIs(words, sendsThem(files))] : []
