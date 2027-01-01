// SPDX-License-Identifier: Apache-2.0
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type * as z from 'zod'
import { done, raw, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/webhooks-send.ts'
import contract from '../../contract/webhook.json' with { type: 'json' }
import type { Context } from '../registry.ts'
import { webhookSecret } from '../webhook/secret.ts'
import { signed } from '../webhook/signature.ts'

type Sent = z.infer<typeof Output>
const TIMEOUT = 10_000

/** An address of this computer, or null. A made-up answer is sent nowhere else. */
function localUrl(typed: string): URL | null {
  try {
    const url = new URL(typed)
    const local = url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(url.hostname)
    return local && /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

export async function run(input: z.infer<typeof Input>, context: Context): Promise<Sent> {
  const { terminal, words } = context
  const url = localUrl(input.url)
  if (!url) throw new Refusal('not_local', { url: input.url })
  const secret = webhookSecret(context)
  const now = new Date()
  const body = input.body ? readBody(resolve(terminal.cwd, input.body), input.body, words) : JSON.stringify({ ...contract.body, delivery: randomUUID(), submission: { ...contract.body.submission, id: randomUUID(), createdAt: now.toISOString() } })
  const { headers: names } = contract
  const headers = {
    'Content-Type': 'application/json',
    [names.signature]: signed(secret, body, Math.floor(now.getTime() / 1000)),
    [names.event]: 'form.submitted',
    [names.delivery]: randomUUID(),
  }
  const result: Sent = { url: url.href, sent: false, status: null, milliseconds: null, headers, body: JSON.parse(body) }
  if (input.dryRun) return result

  const started = performance.now()
  let status: number
  try {
    const answer = await fetch(url, { method: 'POST', headers, body, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT) })
    await answer.body?.cancel()
    status = answer.status
  } catch (error) {
    const why = (error as Error).name === 'TimeoutError' ? words.webhook.tooSlow(TIMEOUT / 1000) : (((error as Error).cause as { code?: string } | undefined)?.code ?? (error as Error).message)
    throw new Refusal('no_answer', { url: url.href, why })
  }
  const sent = { ...result, sent: true, status, milliseconds: Math.round(performance.now() - started) }
  if (status < 200 || status > 299) throw new Refusal('receiver_refused', { status }, { data: sent })
  return sent
}

function readBody(path: string, typed: string, words: Context['words']): string {
  try {
    const text = readFileSync(path, 'utf8')
    JSON.parse(text)
    return text
  } catch (error) {
    throw new Refusal('usage', { what: words.webhook.badBody(typed, (error as Error).message) })
  }
}

export function show({ url, sent, status, milliseconds, headers, body }: Sent, { words }: Context): Said {
  if (!sent) return [raw([`POST ${url}`, ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`), '', JSON.stringify(body, null, 2)].join('\n'))]
  return [status !== null && status < 300 && done(words.webhook.sent(url, status, milliseconds ?? 0))]
}
