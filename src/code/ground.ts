// SPDX-License-Identifier: Apache-2.0
import type { Git } from './git.ts'

/** Why it is not certain that what is here holds what is on Cliux. */
export type Unsure = 'changed' | 'older' | 'no_history'
export const FROM_LENGTH = 16

export interface Ground {
  /** The name of what is on Cliux now. */
  rev: string
  /** What was sent last, from which commit, and whether that is what stands there now. */
  sent: { commit: string | null; now: boolean } | null
  /** What this computer saw last, and what was checked out then. */
  last: { rev: string | null; commit: string | null } | undefined
  /** What the repository says it was made from: the beginning of its name. */
  from: string | null
  git: Git | null
  /** For what was sent before it was in a commit: whether it is in one now. */
  heldSince: () => Promise<boolean>
  /** What the repository said of it in that commit; undefined where that cannot be read. */
  fromAt: (commit: string) => Promise<string | null | undefined>
  /** The same for what was sent from no commit: whether one made since then says it, where the one before did not. */
  fromSince: () => Promise<boolean>
}

/**
 * To send something over what is on Cliux, it has to be certain that whoever
 * wrote it had that before them. Any of three things proves it:
 *   1. this computer saw it, and what is checked out is no older than that day;
 *   2. it was sent from a commit, and that commit is part of what is checked out;
 *      or it was sent before it was in one, and was committed after that;
 *   3. it was written on Cliux, and the repository says this was made from it,
 *      in a commit that came after the last one that was sent, or after that
 *      moment, when it was sent from none.
 */
export async function groundOf({ rev, sent, last, from, git, heldSince, fromAt, fromSince }: Ground): Promise<Unsure | null> {
  if (last && last.rev === rev) return last.commit && (await git?.isBefore(last.commit)) ? 'older' : null
  if (sent?.now) {
    if (!sent.commit) return (await heldSince()) ? null : 'no_history'
    const holds = git ? await git.holds(sent.commit) : 'unknown'
    return holds === 'yes' ? null : holds === 'no' ? 'older' : 'no_history'
  }
  if (from !== rev.slice(0, FROM_LENGTH)) return 'changed'
  if (!sent) return null
  // Whether it was made from this text after that commit, and not before it: a text can come back.
  if (!sent.commit) return (await fromSince()) ? null : 'changed'
  if ((await git?.holds(sent.commit)) !== 'yes') return 'changed'
  const then = await fromAt(sent.commit)
  return then !== undefined && then !== from ? null : 'changed'
}
