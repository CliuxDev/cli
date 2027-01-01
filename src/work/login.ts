// SPDX-License-Identifier: Apache-2.0
import { hostname } from 'node:os'
import type * as z from 'zod'
import { waitForYes, type Waiting } from '../account/callback.ts'
import { keepKey } from '../account/key-store.ts'
import { change } from '../account/profiles.ts'
import { serverOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Exchanged } from '../api/types.ts'
import { address, beside, done, nextIs, type Said } from '../cli/blocks.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { orStopped } from '../cli/stop.ts'
import { hide } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/login.ts'
import type { Context } from '../registry.ts'

type Done = z.infer<typeof Output>
/** How long the page may be read. The code behind it is good for two minutes, from the click on. */
const MINUTES = 15

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Done> {
  const { terminal, words, paper } = context
  const server = serverOf(terminal.env)
  await ask(context, { server }, 'GET /about', { command: 'login' })

  let waiting: Waiting
  try {
    waiting = await waitForYes({ port: input.port ?? 0, minutes: MINUTES, after: `${server}/connect/cli/done` })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') throw new Refusal('port_in_use', { port: input.port ?? 0 })
    throw error
  }
  try {
    const url = `${server}/connect/cli?${new URLSearchParams({ port: String(waiting.port), state: waiting.state, challenge: waiting.challenge, device: hostname().replace(/\.local$/, '').slice(0, 60) })}`
    context.event('open', { url })
    paper.tell([beside(words.login.open), address(url, 'say')])
    if (!terminal.env.SSH_CONNECTION && !terminal.env.CI) openUrl(url)
    const code = await paper.during(words.login.waits, () => orStopped({}, () => waiting.code), 'aloud')
    const made = await ask<Exchanged>(context, { server }, 'POST /login/exchange', { command: 'login', doing: words.login.signingIn, body: { code, verifier: waiting.verifier }, once: true })
    hide(made.key)
    const profile = context.profile ?? made.email
    const keptIn = await keepKey(profile, made.key, terminal.env)
    const { email, device, canWrite, endsAt } = made
    change(terminal.env, (settings) => {
      settings.profiles[profile] = { email, server, device, kept: keptIn, endsAt }
      settings.current = profile
    })
    return { profile, email, device, canWrite, endsAt, keptIn }
  } finally {
    waiting.close()
  }
}

export const show = ({ email, device, keptIn }: Done, { words }: Context): Said => [done(words.login.done(email, device)), keptIn === 'file' && beside(words.login.inFile), nextIs(words, 'cliux link')]
