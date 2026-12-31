// SPDX-License-Identifier: Apache-2.0
import { Refusal } from '../cli/refusal.ts'
import { hide } from '../cli/text.ts'
import type { Context } from '../registry.ts'
import { keptKey } from './key-store.ts'
import { settingsOf } from './profiles.ts'

export const CLIUX = 'https://cliux.com'

export interface Session {
  server: string
  key: string
  /** The account of this computer, or null when `CLIUX_TOKEN` brought the key. */
  profile: string | null
}

/**
 * The server that is asked: Cliux, always. Whoever works on Cliux itself names
 * their own machine in the environment, and nothing but their own machine. No
 * file of a project is asked, so a cloned folder cannot send a key elsewhere.
 */
export function serverOf(env: Context['terminal']['env']): string {
  const own = env.CLIUX_SERVER
  if (!own) return CLIUX
  const local = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.exec(own.replace(/\/$/, ''))
  if (!local) throw new Refusal('usage', { what: 'CLIUX_SERVER: http://localhost:<port>' })
  return local[0]
}

/** Who asks. `CLIUX_TOKEN` comes first, and is never sent to a server of somebody's own: that one has a name of its own. */
export async function sessionOf({ terminal: { env }, profile: asked }: Context): Promise<Session> {
  const server = serverOf(env)
  const given = server === CLIUX ? env.CLIUX_TOKEN : env.CLIUX_SERVER_TOKEN
  if (given && !asked) return seen({ server, key: given.trim(), profile: null })
  const settings = settingsOf(env)
  const name = asked ?? env.CLIUX_PROFILE ?? settings.current
  const profile = name ? settings.profiles[name] : undefined
  if (name && asked && !profile) throw new Refusal('usage', { what: `--profile ${name}` }, { next: 'cliux profiles list' })
  const key = profile && profile.server === server ? await keptKey(name!, profile.kept, env) : null
  if (!key) throw new Refusal('not_signed_in', {}, { next: 'cliux login' })
  return seen({ server, key, profile: name! })
}

const seen = (session: Session): Session => (hide(session.key), session)
