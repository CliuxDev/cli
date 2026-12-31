// SPDX-License-Identifier: Apache-2.0
import { Refusal, type Reason } from '../cli/refusal.ts'
import type { Git } from './git.ts'
import type { Unsure } from './ground.ts'

/** The one answer for everything that may not go over what is on Cliux: the reason somebody has to look at first. */
export function inTheWay(all: ReadonlyArray<{ why: Unsure | 'gone' | 'no_page' | null; commit: string | null }>, { git, group, here, data }: { git: Git | null; group: 'code' | 'content'; here: boolean; data: unknown }): Refusal {
  const no = (reason: Reason, facts: Refusal['facts'], next: string | null) => new Refusal(reason, { ...facts, ...(group === 'content' ? { what: 'entry' } : {}) }, { ...(next ? { next } : {}), data })
  const whys = new Set(all.map(({ why }) => why ?? 'changed'))
  if (whys.has('no_page')) return new Refusal('not_found', { what: 'page_file' }, { next: `cliux ${group} pull`, data })
  // The two that look into the folder know its website, and no other.
  if (whys.has('gone')) return no('changed_online', { count: all.length }, here ? `cliux ${group} pull` : null)
  if (whys.has('changed')) return no('changed_online', { count: all.length }, here ? `cliux ${group} diff` : null)
  const commit = all.map((one) => one.commit).find(Boolean)?.slice(0, 7) ?? ''
  if (whys.has('older')) return no('older_commit', { commit }, 'git pull')
  const how = !git ? 'no_git' : !commit ? 'uncommitted' : git.shallow ? 'shallow' : 'unknown'
  return no('history_needed', { commit, how }, how === 'shallow' ? 'git fetch --unshallow' : how === 'unknown' ? 'git fetch' : here ? `cliux ${group} diff` : null)
}
