// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Me, Plugin } from '../api/types.ts'
import { Refusal } from '../cli/refusal.ts'
import { called, one } from '../project/where.ts'
import type { Context } from '../registry.ts'

type Named = { id: string; name: string }
export interface Which {
  slug?: string | undefined
  agency?: string | undefined
}

/** The agencies whose plugins this computer was given. */
export async function agencies(context: Context, session: Session, command: string): Promise<Named[]> {
  const given = (await ask<Me>(context, session, 'GET /me', { command })).agencies.filter(({ plugins }) => plugins).map(({ id, name }) => ({ id, name }))
  if (!given.length) throw new Refusal('usage', { what: context.words.plugins.noAgency }, { next: 'cliux login' })
  return given
}

export async function agencyOf(context: Context, session: Session, said: string | undefined, command: string): Promise<Named> {
  const all = await agencies(context, session, command)
  return said ? called(context, all, said, '--agency', 'cliux whoami') : one(context, all, '--agency', context.words.plugins.whichAgency, ({ name }) => name)
}

/** What a manifest says the plugin is called, on Cliux and to people. */
export function namesIn({ words }: Context, manifest: string): { slug: string; name: string; version: string | null } {
  let read: { slug?: unknown; name?: unknown; version?: unknown }
  try {
    read = JSON.parse(manifest.replace(/^\uFEFF/, '')) as typeof read
  } catch (error) {
    throw new Refusal('manifest_invalid', { why: (error as Error).message })
  }
  if (typeof read?.slug !== 'string' || !read.slug) throw new Refusal('manifest_invalid', { why: words.plugins.noSlug })
  return { slug: read.slug, name: typeof read.name === 'string' ? read.name : '', version: typeof read.version === 'string' ? read.version : null }
}

/** The plugin of a folder. A command that is run elsewhere names it with `--slug`. */
export function pluginIn(context: Context, folder: string): { slug: string; name: string } {
  let manifest: string
  try {
    manifest = readFileSync(join(folder, 'manifest.json'), 'utf8')
  } catch {
    throw new Refusal('usage', { what: context.words.plugins.noManifest }, { next: 'cliux plugins list' })
  }
  return namesIn(context, manifest)
}

/** The plugin a command is about, as it stands on Cliux now. */
export async function pluginOf(context: Context, session: Session, { slug, agency }: Which, command: string): Promise<{ plugin: Plugin; at: { agencyId: string; slug: string } }> {
  const named = slug ?? pluginIn(context, context.terminal.cwd).slug
  const at = { agencyId: (await agencyOf(context, session, agency, command)).id, slug: named }
  return { plugin: await ask<Plugin>(context, session, 'GET /agencies/[agencyId]/plugins/[slug]', { command, params: at }), at }
}

/** The version that was named, or the newest that stands where the command can take it on. A named one is for Cliux to refuse, which knows why. */
export const versionIn = (plugin: Plugin, named: string | undefined, states: readonly string[]): string | null => named ?? plugin.versions.find(({ state }) => states.includes(state))?.version ?? null
