// SPDX-License-Identifier: Apache-2.0

/**
 * Why a command did not do its work. The name never changes: scripts and
 * agents branch on it. The sentence is in `words/<language>.ts`, under the
 * same name, and may be reworded at any time.
 */
export const REASONS = {
  usage: { exit: 2, retryable: false },
  cancelled: { exit: 130, retryable: false },
  unexpected: { exit: 1, retryable: false },
  check_failed: { exit: 1, retryable: false },
  check_unavailable: { exit: 1, retryable: false },
  folder_not_empty: { exit: 1, retryable: false },
  folder_missing: { exit: 1, retryable: false },
  cannot_write: { exit: 1, retryable: false },
  manifest_invalid: { exit: 1, retryable: false },
  port_in_use: { exit: 1, retryable: true },
  not_local: { exit: 1, retryable: false },
  no_answer: { exit: 1, retryable: true },
  receiver_refused: { exit: 1, retryable: true },
  signature_mismatch: { exit: 1, retryable: false },
  not_healthy: { exit: 1, retryable: false },
  not_signed_in: { exit: 1, retryable: false },
  login_cancelled: { exit: 1, retryable: false },
  code_expired: { exit: 1, retryable: false },
  access_denied: { exit: 1, retryable: false },
  read_only: { exit: 1, retryable: false },
  place_closed: { exit: 1, retryable: false },
  place_not_allowed: { exit: 1, retryable: false },
  cli_closed: { exit: 1, retryable: false },
  upgrade_required: { exit: 1, retryable: false },
  rate_limited: { exit: 1, retryable: true },
  busy: { exit: 1, retryable: true },
  offline: { exit: 1, retryable: true },
  server_away: { exit: 1, retryable: true },
  outcome_unknown: { exit: 1, retryable: false },
  refused: { exit: 1, retryable: false },
} as const satisfies Record<string, { exit: number; retryable: boolean }>

export type Reason = keyof typeof REASONS

export class Refusal extends Error {
  readonly reason: Reason
  /** What the sentence of this reason names. */
  readonly facts: Record<string, string | number>
  /** A command that can be run as it stands, when there is one. */
  readonly next: string | null
  /** What the command found before it stopped, in the shape of its output. */
  readonly data: unknown

  constructor(reason: Reason, facts: Record<string, string | number> = {}, more: { next?: string; data?: unknown } = {}) {
    super(reason)
    this.reason = reason
    this.facts = facts
    this.next = more.next ?? null
    this.data = more.data
  }
}
