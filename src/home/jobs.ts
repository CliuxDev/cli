// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'
import { sendsThem } from '../project/unsent.ts'
import { waitingIn, type Item, type State } from './state.ts'

/*
  What can be done with a website from here. Each is a command somebody could
  have typed, and is run as one: nothing is decided, asked or changed in here.
*/
export type Job = 'publish' | 'site' | 'console' | 'editor' | 'preview' | 'diff' | 'push'
interface Does {
  job: Job
  /** The same in every language, so that what is written about it holds for everybody. */
  key: string
  typed: readonly string[]
}
export const JOBS: readonly Does[] = [
  { job: 'publish', key: 'p', typed: ['publish', '--wait'] },
  { job: 'site', key: 'o', typed: ['open', 'site'] },
  { job: 'console', key: 'c', typed: ['open', 'console'] },
  { job: 'editor', key: 'e', typed: ['open', 'editor'] },
  { job: 'preview', key: 'v', typed: ['preview'] },
  { job: 'diff', key: 'd', typed: ['code', 'diff'] },
  { job: 'push', key: 's', typed: ['code', 'push'] },
]

const CHANGES = new Set<Job>(['publish', 'preview', 'push'])
const OF_A_FOLDER = new Set<Job>(['diff', 'push'])

/** Why it cannot be done with this one now, or null when it can. */
export function whyNot(job: Job, item: Item, { seen, linked }: Pick<State, 'seen' | 'linked'>, { home: say }: Words): string | null {
  const { status, unsent = [] } = seen.get(item.website.id) ?? {}
  if (CHANGES.has(job) && !item.site.canWrite) return say.onlyLook
  if (OF_A_FOLDER.has(job) && linked !== item.website.id) return say.notLinked
  if (job === 'site' && !(status?.website ?? item.website).address) return say.neverLive
  if (job === 'publish' && status?.changes && status.website.published && !waitingIn(status)) return !unsent.length ? say.allLive : sendsThem(unsent) === 'cliux code push' ? say.codeFirst : say.contentFirst
  return null
}

export const jobsOf = (item: Item, state: State, words: Words): Does[] => JOBS.filter(({ job }) => whyNot(job, item, state, words) === null)

/** As it would be typed: the website is named, unless this folder is for it. */
export const typedFor = ({ typed }: Pick<Does, 'typed'>, { site, website, alone }: Item, linked: string | null): string[] => [...typed, ...(linked === website.id ? [] : ['--site', site.id, ...(alone ? [] : ['--website', website.id])])]
