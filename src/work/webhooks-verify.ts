// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as z from 'zod'
import { done, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/webhooks-verify.ts'
import contract from '../../contract/webhook.json' with { type: 'json' }
import type { Context } from '../registry.ts'
import { webhookSecret } from '../webhook/secret.ts'
import { verdictOn } from '../webhook/signature.ts'

type Verified = z.infer<typeof Output>

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Verified> {
  const { words } = context
  const secret = webhookSecret(context)
  const { why, ageSeconds } = verdictOn(secret, await bodyOf(input.body, context), input.signature.replace(new RegExp(`^${contract.headers.signature}:\\s*`, 'i'), ''), Math.floor(Date.now() / 1000), input.tolerance)
  const verified = { valid: why === 'valid', why, ageSeconds }
  if (!verified.valid) throw new Refusal('signature_mismatch', { why: words.webhook.verdicts[why] }, { data: verified })
  return verified
}

/** The body as it came, to the byte: one space more and it is another body. */
async function bodyOf(from: string, { terminal, words }: Context): Promise<Buffer> {
  if (from !== '-') {
    try {
      return readFileSync(resolve(terminal.cwd, from))
    } catch (error) {
      throw new Refusal('usage', { what: words.webhook.badBody(from, (error as Error).message) })
    }
  }
  const piped = await terminal.piped()
  if (!piped) throw new Refusal('usage', { what: words.webhook.needsBody })
  return piped
}

export const show = ({ valid, ageSeconds }: Verified, { words }: Context): Said => [valid && done(words.webhook.valid(ageSeconds ?? 0))]
