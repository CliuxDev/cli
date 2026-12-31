// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod'

/** The two flags that name a website in place of the folder a command is run in. */
export const place = { site: z.string().min(1).max(200).optional(), website: z.string().min(1).max(200).optional() }
/** For a command that looks at many websites in one go. */
export const several = { sites: z.array(z.string().min(1)).default([]), allSites: z.boolean().default(false) }
export const named = z.object({ id: z.string(), name: z.string() })
/** Of many, one that gave no answer. */
export const unanswered = z.object({ site: named, website: named, reason: z.string(), message: z.string() })
export const Changes = z.object({
  first: z.boolean(),
  pages: z.array(z.object({ id: z.string(), name: z.string(), what: z.enum(['new', 'changed', 'removed']) })),
  parts: z.array(z.string()),
})
/** The two flags that name a plugin in place of the folder a command is run in. */
export const plugin = { slug: z.string().min(1).max(100).optional(), agency: z.string().min(1).max(200).optional() }
export const pluginVersion = z.string().regex(/^\d+\.\d+\.\d+$/)
/** One thing the upload's checks say. */
export const finding = z.object({ code: z.string(), message: z.string(), file: z.string().optional() })
/** What came of moving a version: where it stands now, and its page on Cliux. */
export const moved = z.object({ agency: named, slug: z.string(), version: z.string(), state: z.string(), url: z.string() })
/** Every command that changes something on Cliux takes it: it looks everything up, says what it would do and does not do it. Its `state` is then `dry_run`. */
export const dry = { dryRun: z.boolean().default(false) }
/** For a command that a person has to let happen. */
export const waiting = {
  wait: z.boolean().default(false),
  timeout: z.coerce.number().int().min(1).max(1440).default(10),
  open: z.boolean().default(false),
}
export const settled = {
  state: z.enum(['dry_run', 'waiting', 'running', 'live']),
  approval: z.object({ id: z.string(), url: z.string(), until: z.string() }).nullable(),
  version: z.number().nullable(),
}
/** Who changed a file on Cliux last, and from where: `panel`, `cli`, `restore`, `rename`. */
export const onlineChange = z.object({ at: z.string(), by: z.string().nullable(), from: z.string().nullable() })
/** Why a file that is here cannot be sent over the one on Cliux. */
export const why = z.enum(['changed', 'older', 'no_history', 'gone', 'no_page'])
/** Why an entry that is here cannot be sent over the one on Cliux. */
export const contentWhy = z.enum(['changed', 'older', 'no_history', 'gone'])
/** What keeps a file of `content/` from being read: a rule by its name, and what it is about. */
export const contentProblem = z.object({ file: z.string(), line: z.number().nullable(), rule: z.string(), facts: z.record(z.string(), z.union([z.string(), z.number()])) })
/** One thing `code check` says about a file. */
export const found = z.object({ rule: z.string(), file: z.string(), line: z.number(), column: z.number(), facts: z.record(z.string(), z.union([z.string(), z.number()])) })
