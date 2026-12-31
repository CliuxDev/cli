// SPDX-License-Identifier: Apache-2.0
import { createHmac, timingSafeEqual } from 'node:crypto'

/*
  A delivery is signed over its time and its body as they were sent:
  `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`, keyed with the
  secret of the connection. contract/webhook.json holds one the product signed.
*/
const mac = (secret: string, at: number, body: Buffer | string) => createHmac('sha256', secret).update(`${at}.`).update(body).digest()

export const signed = (secret: string, body: Buffer | string, at: number): string => `t=${at},v1=${mac(secret, at, body).toString('hex')}`

export type Verdict = 'valid' | 'not_a_signature' | 'other_secret_or_body' | 'too_old' | 'from_the_future'

export function verdictOn(secret: string, body: Buffer | string, header: string, now: number, tolerance: number): { why: Verdict; ageSeconds: number | null } {
  const parts = new Map(header.split(',').map((part) => part.trim().split('=', 2) as [string, string]))
  const at = Number(parts.get('t'))
  const said = parts.get('v1') ?? ''
  if (!Number.isInteger(at) || !/^[0-9a-f]{64}$/i.test(said)) return { why: 'not_a_signature', ageSeconds: null }
  const ageSeconds = now - at
  if (!timingSafeEqual(mac(secret, at, body), Buffer.from(said, 'hex'))) return { why: 'other_secret_or_body', ageSeconds }
  if (Math.abs(ageSeconds) > tolerance) return { why: ageSeconds > 0 ? 'too_old' : 'from_the_future', ageSeconds }
  return { why: 'valid', ageSeconds }
}
