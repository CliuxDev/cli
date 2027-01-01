// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { address, rows, text, title, type Row, type Said, type Sign } from '../cli/blocks.ts'
import { bad, faint, typed } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/plugins-status.ts'
import { pluginOf } from '../plugin/here.ts'
import { stateSaid } from '../plugin/states.ts'
import type { Context } from '../registry.ts'

type Told = z.infer<typeof Output>

/** On the screen; `--json` has all of them. */
const LATEST = 10

export async function run(which: z.infer<typeof Input>, context: Context): Promise<Told> {
  return (await pluginOf(context, await sessionOf(context), which, 'plugins status')).plugin
}

const SIGNS: Record<string, Sign> = { in_review: 'waits', changes_requested: 'warn', rejected: 'bad', approved: 'good', published: 'on' }

export function show({ agency, slug, name, state, stopped, url, versions, listing, waiting }: Told, { words, language }: Context): Said {
  const say = words.plugins
  const lines = versions.slice(0, LATEST).flatMap(({ version, state: stands, uploadedAt, note, triedOn }): Row[] => [
    [version, [stateSaid(words, 'version', stands), faint(when(uploadedAt, language)), triedOn.length > 0 && say.triedOn(triedOn.map((site) => site.name).join(', '))].filter(Boolean).join('  '), SIGNS[stands] ?? 'off'],
    // What a reviewer wrote may be several paragraphs, and is read as it was written.
    ...(note ? note.trim().split('\n').map((line, i): Row => ['', i ? line : bad(line)]) : []),
  ])
  const older = versions.length - LATEST
  return [
    title(name, `${slug}  ${stateSaid(words, 'plugin', state)}  ${faint(agency.name)}`),
    stopped && rows([[bad(stopped), '', 'bad']]),
    versions.length ? rows(lines) : text(say.noVersions),
    older > 0 && text(faint(say.older(older))),
    ...waiting.flatMap((wait) => [rows([[typed(`cliux ${wait.command}`), faint(words.publish.openUntil(when(wait.until, language))), 'waits']], { head: words.status.waiting }), address(wait.url)]),
    listing.missing.length > 0 && rows(listing.missing.map((one) => [one, '', 'warn'] as const), { head: say.missing }),
    address(listing.missing.length ? listing.url : url),
  ]
}
