// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import type { Approval } from '../api/types.ts'
import { agree } from '../cli/ask.ts'
import { about, beside, done, last, onTheWay, rows, step, text, type Said } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import { faint, nameOf } from '../cli/text.ts'
import { inTheWay } from '../code/blocked.ts'
import { wordFor } from '../code/compare.ts'
import type { input as Input, output as Output } from '../commands/content-push.ts'
import { placeOf, titleOf, type One } from '../content/compare.ts'
import { SENT_KINDS, type SentKind } from '../content/kinds.ts'
import { begin, look, namedIn, type Look } from '../content/look.ts'
import { problemRows } from '../content/said.ts'
import { askForYes, rehearse, sendAll, type Result, type Results, type Sender } from '../content/send.ts'
import { decisionSaid, isDone, toApprove, whenSettled } from '../project/decision.ts'
import { couldBeSure, sure } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { blockedOf } from './content-diff.ts'

type Given = z.infer<typeof Input>
type Pushed = z.infer<typeof Output>
type Entry = Pushed['entries'][number]
const COMMAND = 'content push'

/** What is to be done, decided on what stood on Cliux when it was looked at. */
interface Plan {
  it: Look
  send: One[]
  blocked: One[]
  same: One[]
  behind: One[]
  /** Live posts whose changes were sent before, and wait for a yes. */
  waiting: One[]
  /** What Cliux would do with each, and what it did. */
  would: Results
  did: Results
}

/**
 * Sends what was changed here. All of it is rehearsed on Cliux first, so a
 * mistake in the last file stops the first one too. What visitors see already
 * is changed only after a yes: on a page of Cliux for posts and items, and
 * with `--allow-live` for what has no draft there.
 */
export async function run(given: Given, context: Context): Promise<Pushed> {
  const start = await begin(context)
  const planned = async () => {
    const plan = await planFor(given, context, start)
    const sender: Sender = { context, session: start.session, it: plan.it, command: COMMAND, live: false }
    plan.would = await rehearse(sender, plan.send)
    return { plan, sender }
  }
  let { plan, sender } = await planned()
  // Somebody was faster by a moment. What they did is looked at, and decided on anew.
  if (refusedIn(plan.would).some(isMoved)) ({ plan, sender } = await planned())
  const refused = refusedIn(plan.would)
  if (refused.length) throw refusedAs(refused, plan)
  if (given.dryRun) {
    if (plan.send.length + plan.waiting.length) couldBeSure(context, start.session, plan.it.online.site)
    return answer('dry_run', plan)
  }

  sender.live = await agreed(given, sender, plan)
  let asks: Awaited<ReturnType<typeof askForYes>>
  try {
    await sendAll(sender, plan.send, plan.same, plan.did)
    const late = refusedIn(plan.did)
    if (late.length) throw refusedAs(late, plan)
    asks = await askForYes(sender, [
      ...plan.waiting.map((one) => ({ one, seen: one.online!.stamp })),
      ...plan.send.flatMap((one) => {
        const { outcome, when, now } = plan.did.get(one)!
        return outcome === 'waits' ? [{ one, seen: one.online!.stamp }] : when === 'approval' && outcome === 'done' ? [{ one, seen: now!.stamp }] : []
      }),
    ])
  } catch (error) {
    if (!(error instanceof Refusal) || ![...plan.did.values()].some(({ outcome }) => outcome === 'done')) throw error
    const why = (context.words.refusals[error.reason] as (facts: Refusal['facts']) => string)(error.facts)
    const done = [...plan.did.values()].filter(({ outcome, when }) => outcome === 'done' && when !== 'approval').length
    throw new Refusal('partly_sent', { why, done, left: plan.send.length - done }, { next: 'cliux content diff', data: answer('stopped', plan) })
  }

  if (!asks.length) return answer('sent', plan)
  const approvals = asks.map((one) => toApprove(context, one, given))
  if (!given.wait) return answer('waiting', plan, approvals)
  for (const { id } of approvals) {
    const { left } = await whenSettled<Approval>(context, { minutes: given.timeout, status: 'cliux content diff' }, () => isDone(context, start.session, id, COMMAND))
    // Somebody changed it between the asking and the yes, so it was left as it is.
    for (const [one, result] of plan.did) {
      const why = left.find((each) => each.id === one.id)?.why
      if (why) plan.did.set(one, { ...result, outcome: 'refused', why: { ...why, field: null } })
    }
  }
  return answer('live', plan, approvals)
}

const refusedIn = (results: Results) => [...results.values()].filter(({ outcome }) => outcome === 'refused')
const isMoved = ({ why }: Result) => why?.code === 'changed_online' || why?.code === 'gone' || why?.code === 'exists'
const refusedAs = (refused: readonly Result[], plan: Plan) =>
  refused.some(isMoved)
    ? new Refusal('changed_online', { count: refused.filter(isMoved).length, what: 'entry' }, { next: 'cliux content diff', data: answer('stopped', plan) })
    : new Refusal('check_failed', { count: refused.length }, { data: answer('stopped', plan) })

async function planFor(given: Given, context: Context, start: Awaited<ReturnType<typeof begin>>): Promise<Plan> {
  const { folder, file } = start.project
  const { kinds, files } = namedIn(context, folder, given.what, SENT_KINDS)
  if (!kinds.length) throw new Refusal('folder_missing', { folder: 'content/' }, { next: 'cliux content pull' })
  const it = await look(context, start, kinds, { command: COMMAND, named: given.what.length > 0 })
  const ones = it.ones.filter(({ local }) => local && (!files || files.has(local.file)))
  const among = (...states: Array<One['state']>) => ones.filter(({ state }) => states.includes(state))
  const plan: Plan = {
    it,
    send: among('here', 'new'),
    blocked: among('both', 'gone'),
    same: among('same'),
    behind: among('online'),
    waiting: among('same').filter(({ online }) => online!.about.waits === true && online!.sent?.now),
    would: new Map(),
    did: new Map(),
  }
  const problems = it.problems.filter((one) => !files || files.has(one.file))
  if (problems.length) throw new Refusal('check_failed', { count: problems.length }, { data: { ...answer('stopped', plan), problems } })
  if (!plan.blocked.length) return plan

  const replace = plan.blocked.every(({ state }) => state === 'both') ? wordFor(plan.blocked.map((one) => ({ website: file.website, one: blockedOf(one) }))) : null
  if (replace && given.replaceOnline === replace) return { ...plan, send: [...plan.send, ...plan.blocked], blocked: [] }
  throw inTheWay(plan.blocked.map(({ why, online }) => ({ why, commit: online?.sent?.commit ?? null })), { git: it.git, group: 'content', here: true, data: { ...answer('stopped', plan), replace } })
}

/** Whether what takes effect at once may go with it. */
async function agreed(given: Given, { context, session, it: { online } }: Sender, plan: Plan): Promise<boolean> {
  const { terminal, words, json, paper } = context
  const going = plan.send.length + plan.waiting.length
  if (!going) return false
  paper.tell([about(nameOf(online)), step(words.did.rehearsed), ...onTheWay([text(words.sync.pushTitle(online.website.name, online.site.name)), ...listed(answer('dry_run', plan).entries, context)])])
  const live = [...plan.would.values()].filter(({ when }) => when === 'now').length
  if (live && !given.allowLive) {
    if (json || !terminal.asks) throw new Refusal('live_change', { count: live }, { data: answer('stopped', plan) })
    await agree(context, { flag: '--allow-live', question: words.content.questionLive(live) })
  }
  await sure(context, session, online.site, { yes: given.yes, question: words.content.question(going) })
  return live > 0
}

function answer(state: Pushed['state'], { it, send, waiting, blocked, behind, same, would, did }: Plan, approvals: Pushed['approvals'] = []): Pushed {
  const of = (one: One) => ({ kind: one.kind as SentKind, id: did.get(one)?.id ?? one.id, name: titleOf(one), file: placeOf(one, new Set()) })
  const told = (one: One): Pick<Entry, 'when' | 'did'> => {
    const { when = one.online?.when ?? 'draft' } = did.get(one) ?? would.get(one) ?? {}
    const outcome = did.get(one)?.outcome ?? 'refused'
    return { when: when === 'never' ? 'draft' : when, did: outcome === 'refused' ? 'not_sent' : when === 'approval' && state !== 'live' ? 'waits' : 'sent' }
  }
  return {
    state,
    site: it.online.site,
    website: it.online.website,
    entries: [
      ...send.map((one): Entry => ({ ...of(one), what: one.online ? 'changed' : 'new', ...told(one) })),
      ...waiting.map((one): Entry => ({ ...of(one), what: 'changed', when: 'approval', did: state === 'live' ? 'sent' : state === 'waiting' ? 'waits' : 'not_sent' })),
    ],
    refused: [...(did.size ? did : would)].flatMap(([one, { outcome, why }]) => (outcome === 'refused' && why ? [{ ...of(one), code: why.code, message: why.message, field: why.field }] : [])),
    behind: behind.map(({ local }) => local!.file),
    blocked: blocked.map((one) => ({ ...of(one), why: one.why! })),
    same: same.length,
    approvals,
    replace: null,
    ignored: [...it.links, ...it.ignored],
    without: it.online.without,
    problems: [],
  }
}

const listed = (entries: readonly Entry[], { words: { content: say, sync } }: Context, heads: Record<Entry['when'], string> = say.will): Said =>
  (['now', 'approval', 'publish', 'draft'] as const).map((when) => {
    const own = entries.filter((one) => one.when === when)
    return own.length > 0 && rows(own.map(({ file, name, what }) => [file, `${name}  ${faint(sync.what[what])}`, what] as const), { head: heads[when] })
  })

export function show({ state, site, website, entries, refused, behind, blocked, approvals, replace, ignored, without, problems }: Pushed, context: Context): Said {
  const { words, language } = context
  const { content: say, sync } = words
  const name = about(nameOf({ site, website }))
  if (problems.length) return [name, problemRows(problems, words)]
  if (blocked.length) return [name, rows(blocked.map(({ file, name: called, why }) => [file, `${called}: ${sync.why[why]}`, 'bad'] as const)), replace && last(faint(sync.replaceWith(replace, COMMAND)))]
  const sent = entries.filter(({ did }) => did !== 'not_sent')
  return [
    name,
    ...(state === 'dry_run'
      ? entries.length
        ? listed(entries, context)
        : [text(sync.nothingToSend)]
      : sent.length
        ? [done(say.sentTitle(website.name, site.name)), ...listed(sent, context, state === 'live' ? { ...say.done, approval: say.approved } : say.done)]
        : [state === 'sent' && done(sync.nothingNew(website.name, site.name))]),
    !website.published && (state === 'dry_run' ? entries : sent).length > 0 && beside(say.unseen(website.name)),
    refused.length > 0 && rows(refused.map(({ file, name: called, message }) => [file, `${called}: ${message}`, 'bad'] as const), { head: say.refused }),
    behind.length > 0 && beside(sync.behind(website.name, [...new Set(behind)].join(', '), 'content pull')),
    without.length > 0 && beside(say.without(without.map((kind) => say.kinds[kind]).join(', '))),
    ignored.length > 0 && beside(say.ignored(ignored.join(', '))),
    ...(state === 'waiting' ? decisionSaid(approvals, words, language) : []),
    state === 'dry_run' && entries.length > 0 && last(faint(words.would.nothing)),
  ]
}
