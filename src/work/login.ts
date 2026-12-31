// SPDX-License-Identifier: Apache-2.0
import { hostname } from 'node:os'
import type * as z from 'zod'
import { waitForYes, type Waiting } from '../account/callback.ts'
import { keepKey } from '../account/key-store.ts'
import { change } from '../account/profiles.ts'
import { serverOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { Exchanged } from '../api/types.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { bold, hide } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/login.ts'
import type { Context } from '../registry.ts'

type Done = z.infer<typeof Output>
/** How long the page may be read. The code behind it is good for two minutes, from the click on. */
const MINUTES = 15

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Done> {
  const { terminal, words, json } = context
  const server = serverOf(terminal.env)
  await ask(context, { server }, 'GET /about', { command: 'login' })

  let waiting: Waiting
  try {
    waiting = await waitForYes({ port: input.port ?? 0, minutes: MINUTES, after: `${server}/connect/cli/done` })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') throw new Refusal('port_in_use', { port: input.port ?? 0 })
    throw error
  }
  const stop = () => waiting.close()
  const stopped = new Promise<never>((_, failed) => {
    process.once('SIGINT', () => failed(new Refusal('cancelled')))
  })
  try {
    const url = `${server}/connect/cli?${new URLSearchParams({ port: String(waiting.port), state: waiting.state, challenge: waiting.challenge, device: hostname().replace(/\.local$/, '').slice(0, 60) })}`
    context.event('open', { url })
    if (!json) terminal.say(`${words.login.open}\n\n  ${bold(url)}\n\n${words.login.waits}`)
    if (!terminal.env.SSH_CONNECTION && !terminal.env.CI) openUrl(url)
    const code = await Promise.race([waiting.code, stopped])
    const made = await ask<Exchanged>(context, { server }, 'POST /login/exchange', { command: 'login', body: { code, verifier: waiting.verifier } })
    hide(made.key)
    const profile = context.profile ?? made.email
    const keptIn = await keepKey(profile, made.key, terminal.env)
    const { email, device, canWrite, mayPlugins, endsAt } = made
    change(terminal.env, (settings) => {
      settings.profiles[profile] = { email, server, device, kept: keptIn, endsAt }
      settings.current = profile
    })
    return { profile, email, device, canWrite, mayPlugins, endsAt, keptIn }
  } finally {
    stop()
  }
}

export function show(done: Done, { terminal, words }: Context): void {
  terminal.result(words.login.done(done.email, done.device))
  if (done.keptIn === 'file') terminal.say(words.login.inFile)
}
