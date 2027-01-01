// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { ask, pause, PACE } from '../api/client.ts'
import type { Approval, Started, Versions } from '../api/types.ts'
import { address, beside, done, onTheWay, text, type Said } from '../cli/blocks.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { orStopped } from '../cli/stop.ts'
import { faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { Context } from '../registry.ts'
import type { Language, Words } from '../words/index.ts'
import type { Where } from './where.ts'

/** Between two looks at whether somebody has decided. */
const EVERY = 3

type Asked = NonNullable<Started['approval']>
type How = { command: string; wait: boolean; timeout: number; open: boolean }
export interface Settled {
  state: 'waiting' | 'running' | 'live'
  approval: Omit<Asked, 'what'> | null
  version: number | null
}

/** Hands the link on: opened when that was asked for, and shown before any waiting starts, or nobody could say yes. */
export function toApprove(context: Context, { id, url, until }: Asked, { wait, open }: Pick<How, 'wait' | 'open'>): Omit<Asked, 'what'> {
  if (open) openUrl(url)
  if (wait) {
    context.event('approval', { id, url, until })
    context.paper.tell(onTheWay(decisionSaid([{ url, until }], context.words, context.language)))
  }
  return { id, url, until }
}

/** What came of it, once the person let it happen and it did. Null while they have not decided, or it is still at work. */
export async function isDone(context: Context, session: Session, approvalId: string, command: string): Promise<Approval | null> {
  const now = await ask<Approval>(context, session, 'GET /approvals/[approvalId]', { command, params: { approvalId } })
  const why = now.why?.message ?? ''
  if (now.state === 'declined') throw new Refusal('declined')
  if (now.state === 'expired' || now.state === 'cancelled') throw new Refusal('not_approved', { why })
  if (now.state === 'failed') throw new Refusal('publish_failed', { why })
  return now.state === 'done' ? now : null
}

/** Looks again and again until there is an answer, for as many minutes as it was given. `status` is the command that tells the rest later. */
export async function whenSettled<T>({ paper, words }: Context, { minutes, status, what = words.publish.waits }: { minutes: number; status: string; what?: string }, look: () => Promise<T | null>): Promise<T> {
  const until = Date.now() + minutes * 60 * PACE.second
  const looked = () =>
    orStopped({ waits: status }, async (stopped) => {
      for (;;) {
        const settled = await look()
        if (settled) return settled
        if (Date.now() >= until) throw new Refusal('wait_timeout', { minutes }, { next: status })
        await Promise.race([pause(EVERY), stopped])
      }
    })
  return paper.during(what, looked, 'aloud')
}

/**
 * What came of asking for a website to go live. With `wait` it ends when
 * visitors see the result, or says why they will not; without, it hands the
 * link on.
 */
export async function settle(context: Context, session: Session, { siteId, websiteId }: Where, { approval, run }: Started, how: How): Promise<Settled> {
  const waits = approval && toApprove(context, approval, how)
  if (!how.wait) return { state: approval ? 'waiting' : 'running', approval: waits, version: run?.version ?? null }
  if (!approval) context.event('running', { version: run!.version })
  const latest = async () => (await ask<Versions>(context, session, 'GET /sites/[siteId]/websites/[websiteId]/versions', { command: how.command, params: { siteId, websiteId } })).versions
  return whenSettled(context, { minutes: how.timeout, status: 'cliux status', ...(approval ? {} : { what: context.words.publish.running }) }, async (): Promise<Settled | null> => {
    if (approval) return (await isDone(context, session, approval.id, how.command)) && { state: 'live', approval: waits, version: (await latest()).find((one) => one.current)?.version ?? null }
    const now = (await latest()).find((one) => one.id === run!.id)
    if (now?.result === 'failed') throw new Refusal('publish_failed', { why: now.why?.message ?? '' })
    return now?.result === 'live' ? { state: 'live', approval: null, version: now.version } : null
  })
}

/** Where somebody decides, and until when they can. */
export const decisionSaid = (asked: ReadonlyArray<Pick<Asked, 'url' | 'until'>>, { publish: say }: Words, language: Language): Said => [beside(say.approve), ...asked.flatMap(({ url, until }) => [address(url), beside(faint(say.openUntil(when(until, language))))])]

/** The same, to the person: the link when somebody still has to decide, and what happened when nobody does. */
export function settledSaid({ state, approval, version, website }: Omit<Settled, 'state'> & { state: Settled['state'] | 'dry_run'; website?: { address: string | null } }, { words, language }: Context): Said {
  if (state === 'waiting') return decisionSaid([approval!], words, language)
  return [state === 'running' ? text(words.publish.started(version!)) : done(words.publish.live(version, website?.address ?? null))]
}
