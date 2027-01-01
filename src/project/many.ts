// SPDX-License-Identifier: Apache-2.0
import type { Session } from '../account/session.ts'
import { Refusal, type Facts } from '../cli/refusal.ts'
import { nameOf } from '../cli/text.ts'
import type { Context } from '../registry.ts'
import { allSites, called, type Named } from './where.ts'

type Name = { id: string; name: string }
export interface Target {
  site: Name
  website: Name
}

/** The websites of `--all-sites` and of `--sites`, or null for a command that is about one. A site that is named stands for all its websites. */
export async function manyOf(context: Context, session: Session, given: Named & { sites: readonly string[]; allSites: boolean }, command: string): Promise<Target[] | null> {
  const typed = given.sites.flatMap((one) => one.split(',')).map((one) => one.trim()).filter(Boolean)
  const flags = [given.allSites && '--all-sites', typed.length && '--sites', given.site && '--site', given.website && '--website'].filter((one) => typeof one === 'string')
  if (!given.allSites && !typed.length) return null
  if (flags.length > 1) throw new Refusal('usage', { what: context.words.usage.notTogether(flags[0]!, flags[1]!) })
  const sites = await allSites(context, session, command)
  const targets = sites.flatMap(({ websites, id, name }) => websites.map((website) => ({ site: { id, name }, website: { id: website.id, name: website.name } })))
  if (given.allSites) return targets
  const wanted = new Set(typed.map((one) => targets.find(({ website }) => website.id === one)?.website.id ?? called(context, sites, one, '--sites').id))
  return targets.filter(({ site, website }) => wanted.has(site.id) || wanted.has(website.id))
}

export interface Unanswered extends Target {
  reason: string
  message: string
}

/**
 * Asks about each. One after another: thirty sites are thirty short questions,
 * and nobody else's console waits for them. A site that is closed to this
 * computer does not hide the others; no answer from Cliux at all does.
 */
export async function askEach<T>({ words, paper }: Context, targets: readonly Target[], question: (target: Target) => Promise<T>): Promise<{ told: T[]; failed: Unanswered[] }> {
  const told: T[] = []
  const failed: Unanswered[] = []
  return paper.during(words.doing.asking, async () => {
    for (const [at, target] of targets.entries()) {
      paper.meanwhile(words.doing.each(at + 1, targets.length, nameOf(target)))
      try {
        told.push(await question(target))
      } catch (error) {
        if (!(error instanceof Refusal) || OF_ALL.has(error.reason)) throw error
        failed.push({ ...target, reason: error.reason, message: (words.refusals[error.reason] as (facts: Facts) => string)(error.facts) })
      }
    }
    return { told, failed }
  })
}
const OF_ALL = new Set<string>(['not_signed_in', 'cli_closed', 'upgrade_required', 'offline', 'server_away', 'rate_limited'])

/** Reads a list to its end, or until there are enough. `more` says that some were left. */
export async function upTo<P extends { next: string | null }, T>(most: number, page: (after: string | undefined) => Promise<P>, rows: (page: P) => readonly T[]): Promise<{ first: P; all: T[]; more: boolean }> {
  const first = await page(undefined)
  const all = [...rows(first)]
  let next = first.next
  while (next && all.length < most) {
    const one = await page(next)
    all.push(...rows(one))
    next = one.next
  }
  return { first, all: all.slice(0, most), more: next !== null || all.length > most }
}
