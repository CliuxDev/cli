// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Said, Uploaded as Taken } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { bold, columns, faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-upload.ts'
import { checker, folderAt, lookAt } from '../plugin/checker.ts'
import { agencyOf, namesIn } from '../plugin/here.ts'
import { manifestIn } from '../plugin/zip.ts'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import type { Context } from '../registry.ts'

type Uploaded = z.infer<typeof Output>
type Found = Pick<Uploaded, 'errors' | 'warnings' | 'notes' | 'leftOut'>
const NOTHING: Found = { errors: [], warnings: [], notes: [], leftOut: [] }

/**
 * A folder is checked here first, so most of what would be refused is said
 * before anything is sent. The upload checks again and is what decides.
 */
export async function run(input: z.infer<typeof Input>, context: Context): Promise<Uploaded> {
  const { cwd } = context.terminal
  const { zip, slug: own, found } = isZip(resolve(cwd, input.source)) ? zipped(context, resolve(cwd, input.source), input.slug) : await packed(folderAt(cwd, input.source))
  const slug = input.slug ?? own
  const session = await sessionOf(context)
  const agency = await agencyOf(context, session, input.agency, 'plugins upload')
  const about = { agency, slug }
  try {
    const { version, state, page, warnings, notes } = await ask<Taken>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions', { command: 'plugins upload', params: { agencyId: agency.id, slug }, body: { zip: zip.toString('base64') } })
    return { ...about, version, state, page, ...found, warnings: warnings.map(asHere), notes: [...found.notes, ...notes.map(asHere)] }
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    // Nothing here has made it a plugin of the agency yet, which is one command away.
    if (error.reason === 'not_found') throw new Refusal('not_found', error.facts, { next: input.slug ? 'cliux plugins list' : `cliux plugins create ${input.source}` })
    if (error.reason !== 'upload_refused') throw error
    const said = error.data as { errors: Said[]; warnings: Said[]; notes: Said[] }
    throw new Refusal('upload_refused', error.facts, { data: { ...about, version: null, state: null, page: null, leftOut: found.leftOut, errors: said.errors.map(asHere), warnings: said.warnings.map(asHere), notes: said.notes.map(asHere) } satisfies Uploaded })
  }

  async function packed(folder: string) {
    const { files, checked } = await lookAt(folder, input.slug ? { slug: input.slug } : {})
    const seen: Found = { errors: checked.errors, warnings: checked.warnings, notes: checked.advice, leftOut: checked.leftOut }
    if (!checked.taken) throw new Refusal('check_failed', { count: checked.errors.length }, { data: { agency: null, slug: checked.slug ?? '', version: null, state: null, page: null, ...seen } satisfies Uploaded })
    return { zip: (await checker()).packZip(files), slug: checked.slug!, found: seen }
  }
}

const isZip = (path: string) => existsSync(path) && statSync(path).isFile()
const asHere = ({ message, ...one }: Said) => ({ ...one, what: message })

function zipped(context: Context, path: string, slug: string | undefined) {
  const zip = statSync(path).size > platform.limits.zipBytes ? null : readFileSync(path)
  if (!zip) throw new Refusal('usage', { what: context.words.plugins.zipTooLarge(platform.limits.zipBytes / 1024 / 1024) })
  const manifest = manifestIn(zip)
  if (!manifest && !slug) throw new Refusal('usage', { what: context.words.plugins.notAZip })
  return { zip, slug: slug ?? namesIn(context, manifest!).slug, found: NOTHING }
}

export function show({ agency, slug, version, page, errors, warnings, notes }: Uploaded, { terminal, words }: Context): void {
  const part = (title: string, found: Uploaded['errors']) => {
    if (found.length) terminal.result(`${bold(title)}\n${columns(found.map((one) => [one.code, `${one.path ? `${one.path}: ` : ''}${words.check.finding(one.what)}`] as const))}\n`)
  }
  part(words.check.errors, errors)
  part(words.check.warnings, warnings)
  part(words.plugins.notes, notes)
  if (version) {
    terminal.result(`${words.plugins.uploaded(slug, version, agency!.name)}\n${page}`)
    terminal.say(faint(words.plugins.thenSubmit))
  }
}
