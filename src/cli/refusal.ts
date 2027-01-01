// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'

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
  not_linked: { exit: 1, retryable: false },
  linked_elsewhere: { exit: 1, retryable: false },
  project_invalid: { exit: 1, retryable: false },
  local_changes: { exit: 1, retryable: false },
  unsafe_name: { exit: 1, retryable: false },
  changed_online: { exit: 1, retryable: false },
  older_commit: { exit: 1, retryable: false },
  history_needed: { exit: 1, retryable: false },
  live_change: { exit: 1, retryable: false },
  partly_sent: { exit: 1, retryable: true },
  module_in_use: { exit: 1, retryable: false },
  too_large: { exit: 1, retryable: false },
  unsupported_page: { exit: 1, retryable: false },
  stopped_at: { exit: 1, retryable: false },
  site_unconfirmed: { exit: 1, retryable: false },
  not_signed_in: { exit: 1, retryable: false },
  login_cancelled: { exit: 1, retryable: false },
  code_expired: { exit: 1, retryable: false },
  access_denied: { exit: 1, retryable: false },
  read_only: { exit: 1, retryable: false },
  place_closed: { exit: 1, retryable: false },
  place_not_allowed: { exit: 1, retryable: false },
  not_found: { exit: 1, retryable: false },
  not_published: { exit: 1, retryable: false },
  nothing_changed: { exit: 1, retryable: false },
  draft_changed: { exit: 1, retryable: true },
  terms_needed: { exit: 1, retryable: false },
  slug_taken: { exit: 1, retryable: false },
  upload_refused: { exit: 1, retryable: false },
  not_your_site: { exit: 1, retryable: false },
  listing_incomplete: { exit: 1, retryable: false },
  not_approved_yet: { exit: 1, retryable: false },
  plan_required: { exit: 1, retryable: false },
  version_gone: { exit: 1, retryable: false },
  changed_since: { exit: 1, retryable: false },
  already_undone: { exit: 1, retryable: false },
  cannot: { exit: 1, retryable: false },
  declined: { exit: 1, retryable: false },
  not_approved: { exit: 1, retryable: false },
  publish_failed: { exit: 1, retryable: true },
  wait_timeout: { exit: 1, retryable: true },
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
/** What a sentence names. */
export type Facts = Record<string, string | number>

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

/** What usually helps, where the one who refused knew of nothing better. Read by people alone. */
const USUALLY: Partial<Record<Reason, string>> = {
  check_unavailable: 'cliux doctor',
  manifest_invalid: 'cliux plugins check',
  project_invalid: 'cliux link',
  login_cancelled: 'cliux login',
  code_expired: 'cliux login',
  not_signed_in: 'cliux login',
  read_only: 'cliux login',
  place_not_allowed: 'cliux login',
  access_denied: 'cliux whoami',
  changed_online: 'cliux code diff',
  older_commit: 'cliux code diff',
  not_published: 'cliux publish',
  not_your_site: 'cliux sites list',
  plan_required: 'cliux open console',
  publish_failed: 'cliux status',
  outcome_unknown: 'cliux status',
  offline: 'cliux doctor',
}
const LISTED: Record<string, string> = { website: 'cliux sites list', version: 'cliux versions list', form: 'cliux deliveries list', change: 'cliux changes list', plugin: 'cliux plugins list', page_file: 'cliux code pull', page: 'cliux open editor', item: 'cliux open editor' }
/** A command worth running after this, or null where the sentence says all there is to do. */
export const nextOf = ({ reason, facts, next }: Pick<Refusal, 'reason' | 'facts' | 'next'>): string | null => next ?? (reason === 'not_found' ? LISTED[facts.what ?? ''] : USUALLY[reason]) ?? null

/** The sentence of a reason, in the language of this run. */
export const sentenceOf = ({ reason, facts }: Refusal, words: Words): string => (words.refusals[reason] as (facts: Refusal['facts']) => string)(facts)
