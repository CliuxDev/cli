// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { ask, pause, PACE } from '../api/client.ts'
import type { Approval, Started, Versions } from '../api/types.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { orStopped } from '../cli/stop.ts'
import { bold } from '../cli/text.ts'
import type { Context } from '../registry.ts'
import type { Where } from './where.ts'

/** Between two looks at whether somebody has decided. */
const EVERY = 3

export interface Settled {
  state: 'waiting' | 'running' | 'live'
  approval: { id: string; approveAt: string; until: string } | null
  version: number | null
}

/**
 * What came of a request only a person lets happen. With `wait` it ends when
 * visitors see the result, or says why they will not; without, it hands the
 * link on. The link is shown before the waiting starts, or nobody could say yes.
 */
export async function settle(context: Context, session: Session, { siteId, websiteId }: Where, { approval, run }: Started, how: { command: string; wait: boolean; timeout: number; open: boolean }): Promise<Settled> {
  const { terminal, words, json } = context
  const waits = approval && { id: approval.id, approveAt: approval.approveAt, until: approval.until }
  if (approval && how.open) openUrl(approval.approveAt)
  if (!how.wait) return { state: approval ? 'waiting' : 'running', approval: waits, version: run?.version ?? null }

  if (approval) {
    context.event('approval', { id: approval.id, approveAt: approval.approveAt, until: approval.until })
    if (!json) terminal.say(`${words.publish.approve}\n\n  ${bold(approval.approveAt)}\n\n${words.publish.waits}`)
  } else {
    context.event('running', { version: run!.version })
    if (!json) terminal.say(words.publish.running)
  }
  const latest = async () => (await ask<Versions>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/versions', { command: how.command, params: { siteId, websiteId } })).versions
  const decided = async (): Promise<Settled | null> => {
    if (!approval) {
      const now = (await latest()).find((one) => one.id === run!.id)
      if (now?.result === 'failed') throw new Refusal('publish_failed', { why: now.why?.message ?? '' })
      return now?.result === 'live' ? { state: 'live', approval: null, version: now.version } : null
    }
    const now = await ask<Approval>(context, session, 'GET /approvals/[approvalId]', { command: how.command, params: { approvalId: approval.id } })
    const why = now.why?.message ?? ''
    if (now.state === 'declined') throw new Refusal('declined')
    if (now.state === 'expired' || now.state === 'cancelled') throw new Refusal('not_approved', { why })
    if (now.state === 'failed') throw new Refusal('publish_failed', { why })
    return now.state === 'done' ? { state: 'live', approval: waits, version: (await latest()).find((one) => one.current)?.version ?? null } : null
  }
  const until = Date.now() + how.timeout * 60 * PACE.second
  return orStopped({ waits: 1 }, async (stopped) => {
    for (;;) {
      const settled = await decided()
      if (settled) return settled
      if (Date.now() >= until) throw new Refusal('wait_timeout', { minutes: how.timeout }, { next: 'cliux status' })
      await Promise.race([pause(EVERY), stopped])
    }
  })
}

/** The same, to the person: the link when somebody still has to decide, and what happened when nobody does. */
export function settledSaid({ state, approval, version, website }: Omit<Settled, 'state'> & { state: Settled['state'] | 'dry_run'; website?: { address: string | null } }, { terminal, words }: Context): void {
  if (state === 'waiting') {
    terminal.say(words.publish.approve)
    terminal.result(approval!.approveAt)
  } else if (state === 'running') terminal.result(words.publish.started(version!))
  else terminal.result(words.publish.live(version, website?.address ?? null))
}
