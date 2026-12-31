// SPDX-License-Identifier: Apache-2.0
import { Refusal } from '../cli/refusal.ts'
import { hide } from '../cli/text.ts'
import type { Context } from '../registry.ts'

export const SECRET = 'CLIUX_WEBHOOK_SECRET'

/** Read from the environment only: what is typed as a flag stays in the shell's history and shows in the list of processes. */
export function webhookSecret({ terminal, words }: Context): string {
  const secret = terminal.env[SECRET]
  if (!secret) throw new Refusal('usage', { what: words.webhook.needsSecret(SECRET) })
  hide(secret)
  return secret
}
