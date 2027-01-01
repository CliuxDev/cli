// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { change, settingsOf } from '../account/profiles.ts'
import { beside, done, rows, type Said } from '../cli/blocks.ts'
import { nearest } from '../cli/input.ts'
import { Refusal } from '../cli/refusal.ts'
import type { listOutput, useInput, useOutput } from '../commands/profiles.ts'
import type { Context } from '../registry.ts'

type Listed = z.infer<typeof listOutput>
type Used = z.infer<typeof useOutput>

export async function list(_input: object, { terminal }: Context): Promise<Listed> {
  const { profiles, current } = settingsOf(terminal.env)
  return { profiles: Object.entries(profiles).map(([name, { email, device, endsAt }]) => ({ name, email, device, endsAt, current: name === current })) }
}

export const showList = ({ profiles }: Listed, { words }: Context): Said => [
  profiles.length ? rows(profiles.map((one) => [one.name, one.name === one.email ? one.device : `${one.email}, ${one.device}`, one.current ? 'on' : 'off'] as const), { indent: 0, signs: 'always' }) : beside(words.profiles.none),
]

export async function use({ name }: z.infer<typeof useInput>, { terminal, words }: Context): Promise<Used> {
  const { profiles } = settingsOf(terminal.env)
  const profile = profiles[name]
  if (!profile) {
    const close = nearest(name, Object.keys(profiles))
    throw new Refusal('usage', { what: words.profiles.unknown(name) }, { next: close ? `cliux profiles use ${close}` : 'cliux profiles list' })
  }
  change(terminal.env, (settings) => void (settings.current = name))
  return { profile: name, email: profile.email }
}

export const showUse = ({ profile }: Used, { words }: Context): Said => [done(words.profiles.used(profile))]
