// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Plugin, Said as Remark, Uploaded as Taken } from '../api/types.ts'
import { address, done, last, rows, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-upload.ts'
import { checker, folderAt, lookAt } from '../plugin/checker.ts'
import { agencyOf, namesIn } from '../plugin/here.ts'
import { manifestIn } from '../plugin/zip.ts'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import { wouldBe } from '../project/would.ts'
import type { Context } from '../registry.ts'
import { findingRows } from './plugins-check.ts'

type Uploaded = z.infer<typeof Output>
type Found = Pick<Uploaded, 'errors' | 'warnings' | 'notes' | 'leftOut' | 'listing'>
const NOTHING: Found = { errors: [], warnings: [], notes: [], leftOut: [], listing: null }

/**
 * A folder is checked here first, so most of what would be refused is said
 * before anything is sent. The upload checks again and is what decides.
 */
export async function run(input: z.infer<typeof Input>, context: Context): Promise<Uploaded> {
  const { cwd } = context.terminal
  const { zip, slug: own, version: itself, found } = isZip(resolve(cwd, input.source)) ? zipped(context, resolve(cwd, input.source), input.slug) : await packed(folderAt(cwd, input.source))
  const slug = input.slug ?? own
  const session = await sessionOf(context)
  const agency = await agencyOf(context, session, input.agency, 'plugins upload')
  const about = { agency, slug }
  try {
    if (input.dryRun) {
      await ask<Plugin>(context, session, 'GET /agencies/[agencyId]/plugins/[slug]', { command: 'plugins upload', params: { agencyId: agency.id, slug } })
      return { ...about, version: itself, state: 'dry_run', url: null, ...found }
    }
    const { version, state, url, warnings, notes, listing } = await ask<Taken>(context, session, 'POST /agencies/[agencyId]/plugins/[slug]/versions', { command: 'plugins upload', doing: context.words.doing.uploading, params: { agencyId: agency.id, slug }, body: { zip: zip.toString('base64') } })
    return { ...about, version, state, url, ...found, warnings, notes: [...found.notes, ...notes], listing }
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    // Nothing here has made it a plugin of the agency yet, which is one command away.
    if (error.reason === 'not_found') throw new Refusal('not_found', error.facts, { next: input.slug ? 'cliux plugins list' : `cliux plugins create ${input.source}` })
    if (error.reason !== 'upload_refused') throw error
    const said = error.data as { errors: Remark[]; warnings: Remark[]; notes: Remark[] }
    throw new Refusal('upload_refused', error.facts, { data: { ...about, version: null, state: null, url: null, listing: null, leftOut: found.leftOut, errors: said.errors, warnings: said.warnings, notes: said.notes } satisfies Uploaded })
  }

  async function packed(folder: string) {
    const { files, checked } = await lookAt(folder, input.slug ? { slug: input.slug } : {})
    const seen: Found = { errors: checked.errors, warnings: checked.warnings, notes: checked.notes, leftOut: checked.leftOut, listing: null }
    if (!checked.taken) throw new Refusal('check_failed', { count: checked.errors.length }, { data: { agency: null, slug: checked.slug ?? '', version: null, state: null, url: null, ...seen } satisfies Uploaded })
    return { zip: (await checker()).packZip(files), slug: checked.slug!, version: checked.version, found: seen }
  }
}

const isZip = (path: string) => existsSync(path) && statSync(path).isFile()

function zipped(context: Context, path: string, slug: string | undefined) {
  const zip = statSync(path).size > platform.limits.zipBytes ? null : readFileSync(path)
  if (!zip) throw new Refusal('usage', { what: context.words.plugins.zipTooLarge(platform.limits.zipBytes / 1024 / 1024) })
  const manifest = manifestIn(zip)
  if (!manifest && !slug) throw new Refusal('usage', { what: context.words.plugins.notAZip })
  const names = manifest ? namesIn(context, manifest) : null
  return { zip, slug: slug ?? names!.slug, version: names?.version ?? null, found: NOTHING }
}

export function show({ agency, slug, version, state, url, errors, warnings, notes, listing }: Uploaded, { words }: Context): Said {
  const found = [findingRows(words.check.errors, errors, words, 'bad'), findingRows(words.check.warnings, warnings, words, 'warn'), findingRows(words.plugins.notes, notes, words, 'warn')]
  if (state === 'dry_run') return [...found, ...wouldBe(words, words.would.upload(slug, version ?? '', agency!.name))]
  if (!version) return found
  return [
    ...found,
    done(words.plugins.uploaded(slug, version, agency!.name)),
    address(url!),
    ...(listing?.missing.length ? [rows(listing.missing.map((one) => [one, '', 'warn'] as const), { head: words.plugins.missing, to: 'say' }), address(listing.url, 'say')] : []),
    last(faint(words.plugins.thenSubmit)),
  ]
}
