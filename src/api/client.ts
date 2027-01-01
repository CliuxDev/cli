// SPDX-License-Identifier: Apache-2.0
import { randomUUID } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'
import { REASONS, Refusal, type Reason } from '../cli/refusal.ts'
import type { Context } from '../registry.ts'
import { VERSION } from '../version.ts'

/** Milliseconds for an answer, and one more for every 20 bytes that are sent: a plugin over a slow line takes minutes. */
const TIMEOUT = 60_000
const BYTES_A_MILLISECOND = 20
/** How long a pause the server may ask for that is still waited out here. */
const MOST_PAUSE = 20
const TRIES = 3
/** A second, for the tests to shorten. */
export const PACE = { second: 1000 }

interface Asked {
  /** What stands in the brackets of the line. */
  params?: Record<string, string>
  query?: Record<string, string | number | boolean | undefined>
  body?: unknown
  /** The command, for the record the owner of a site reads: 'code push'. */
  command: string
  /** What somebody is told meanwhile, when it is more than a question. */
  doing?: string
  /** Good for one try: a second one would only hear that it was used. */
  once?: true
}
type Said = { data?: unknown; error?: { code?: string; message?: string; facts?: Record<string, string | number>; next?: string; retryAfterSeconds?: number; data?: unknown } }

/**
 * One question to Cliux. A question that only reads is asked again when the
 * network drops it. One that changes something carries a number that is the
 * same each time it is sent, so the server does it once however often it hears
 * it; when no answer comes at all, that is said as what it is.
 */
export function ask<T>(context: Context, at: { server: string; key?: string }, line: `${'GET' | 'POST'} /${string}`, asked: Asked): Promise<T> {
  const { doing } = context.words
  return context.paper.during(asked.doing ?? (line.startsWith('GET') ? doing.asking : doing.sending), () => answerTo<T>(context, at, line, asked))
}

async function answerTo<T>(context: Context, at: { server: string; key?: string }, line: string, asked: Asked): Promise<T> {
  const { paper, words, stopped } = context
  const [method, named] = line.split(' ') as ['GET' | 'POST', string]
  const path = named.replace(/\[(\w+)\]/g, (_, name: string) => encodeURIComponent(asked.params![name]!))
  const url = new URL(`${at.server}/api/cli/v1${path}`)
  for (const [name, value] of Object.entries(asked.query ?? {})) if (value !== undefined) url.searchParams.set(name, String(value))
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': context.language,
    'User-Agent': `cliux-cli/${VERSION} (${process.platform}; ${process.arch}) node/${process.versions.node}`,
    'Cliux-Command': asked.command,
    // A scheme of its own: whatever stands before Cliux reads a `Bearer` as something it should judge.
    ...(at.key ? { Authorization: `Cliux ${at.key}` } : {}),
    ...(method === 'POST' ? { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() } : {}),
  }
  const body = method === 'POST' ? JSON.stringify(asked.body ?? {}) : undefined

  const tries = asked.once ? 1 : TRIES
  let mayHaveArrived = false
  for (let tried = 1; ; tried += 1) {
    let answer: Response
    let said: Said | null
    try {
      // A key follows no redirect to anywhere.
      answer = await fetch(url, { method, headers, ...(body === undefined ? {} : { body }), redirect: 'error', signal: AbortSignal.any([AbortSignal.timeout(TIMEOUT + Math.ceil((body?.length ?? 0) / BYTES_A_MILLISECOND)), ...(stopped ? [stopped] : [])]) })
      said = (await answer.json().catch(() => null)) as Said | null
    } catch (error) {
      if (stopped?.aborted) throw error
      const why = whyNot(error)
      if (!NOT_SENT.has(why)) mayHaveArrived = true
      if (tried < tries) {
        paper.meanwhile(words.doing.again(tried + 1, tries))
        await pause(tried, stopped)
        continue
      }
      // One of the tries may have been heard, though the last was not.
      throw new Refusal(method === 'POST' && mayHaveArrived ? 'outcome_unknown' : 'offline', { why })
    }
    if (tried > 1) paper.meanwhile(null)
    const newest = answer.headers.get('cliux-cli-latest')
    if (newest) context.newest(newest)
    if (answer.ok && said && 'data' in said) return said.data as T
    const refusal = refusalOf(answer, said)
    const wait = said?.error?.retryAfterSeconds ?? Number(answer.headers.get('retry-after') ?? tried)
    if (tried < tries && AGAIN.has(refusal.reason) && wait <= MOST_PAUSE) {
      paper.meanwhile(words.doing.later(wait))
      await pause(wait, stopped)
      paper.meanwhile(null)
      continue
    }
    throw refusal
  }
}

/** The connection was never made. */
const NOT_SENT = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH'])
const AGAIN = new Set<Reason>(['rate_limited', 'busy', 'server_away'])
export const pause = (seconds: number, signal?: AbortSignal) => setTimeout(seconds * PACE.second, undefined, signal ? { signal } : {})

function whyNot(error: unknown): string {
  const { name, message, cause } = error as Error & { cause?: { code?: string; message?: string } }
  return name === 'TimeoutError' ? 'ETIMEDOUT' : (cause?.code ?? cause?.message ?? message)
}

/** These have more reasons behind them than this program knows by name, so the server's own sentence goes with them. */
const SAYS_MORE = new Set(['cannot', 'access_denied', 'upload_refused'])

/** The server names the reason; the sentence is ours, in the language of this run. A reason we do not know yet brings its own. */
function refusalOf(answer: Response, said: Said | null): Refusal {
  const error = said?.error
  // What it did not take stands in its own sentence, which is in the language of this run as well.
  if (error?.code === 'usage' && error.message) return new Refusal('usage', { what: error.message })
  if (error?.code && error.code in REASONS) return new Refusal(error.code as Reason, { ...error.facts, ...(error.message && SAYS_MORE.has(error.code) ? { message: error.message } : {}) }, { ...(error.next ? { next: error.next } : {}), ...(error.data === undefined ? {} : { data: error.data }) })
  if (error?.message) return new Refusal('refused', { code: error.code ?? String(answer.status), message: error.message })
  // Whatever stands before Cliux counts requests too, and says so with nothing but the number.
  if (answer.status === 429) return new Refusal('rate_limited', {})
  return new Refusal('server_away', { status: answer.status })
}
