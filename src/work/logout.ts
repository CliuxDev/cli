// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { forgetKey, keptKey } from '../account/key-store.ts'
import { change, settingsOf } from '../account/profiles.ts'
import { serverOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import { beside, done, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/logout.ts'
import type { Context } from '../registry.ts'

type Done = z.infer<typeof Output>

/**
 * The key leaves this computer whatever the server says. Whether Cliux heard
 * of it is told apart, because a key that was copied is only shut there.
 */
export async function run({ all }: z.infer<typeof Input>, context: Context): Promise<Done> {
  const { env } = context.terminal
  const settings = settingsOf(env)
  const names = all ? Object.keys(settings.profiles) : [context.profile ?? env.CLIUX_PROFILE ?? settings.current].filter((one) => one !== null && one in settings.profiles).map(String)
  if (!names.length) throw new Refusal('not_signed_in')
  const signedOut: Done['signedOut'] = []
  for (const name of names) {
    const { server, kept } = settings.profiles[name]!
    const key = server === serverOf(env) ? await keptKey(name, kept, env) : null
    const closedOnCliux = key !== null && (await ask(context, { server, key }, 'POST /logout', { command: 'logout', doing: context.words.logout.signingOut }).then(() => true, (error: unknown) => error instanceof Refusal && error.reason === 'not_signed_in'))
    await forgetKey(name, kept, env)
    change(env, (now) => {
      delete now.profiles[name]
      delete now.known[name]
      if (now.current === name) now.current = Object.keys(now.profiles)[0] ?? null
    })
    signedOut.push({ profile: name, closedOnCliux })
  }
  return { signedOut }
}

export const show = ({ signedOut }: Done, { words: { logout: say } }: Context): Said => signedOut.flatMap(({ profile, closedOnCliux }) => [done(say.done(profile)), !closedOnCliux && beside(say.stillOpen)])
