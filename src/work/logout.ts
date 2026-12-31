// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { forgetKey, keptKey } from '../account/key-store.ts'
import { change, settingsOf } from '../account/profiles.ts'
import { serverOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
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
    const closedOnCliux = key !== null && (await ask(context, { server, key }, 'POST /logout', { command: 'logout' }).then(() => true, (error: unknown) => error instanceof Refusal && error.reason === 'not_signed_in'))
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

export function show({ signedOut }: Done, { terminal, words }: Context): void {
  for (const { profile, closedOnCliux } of signedOut) {
    terminal.result(words.logout.done(profile))
    if (!closedOnCliux) terminal.say(words.logout.stillOpen)
  }
}
