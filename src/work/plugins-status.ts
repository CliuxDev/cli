// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { sessionOf } from '../account/session.ts'
import { bad, bold, columns, faint } from '../cli/text.ts'
import { when } from '../cli/when.ts'
import type { input as Input, output as Output } from '../commands/plugins-status.ts'
import { pluginOf } from '../plugin/here.ts'
import { stateSaid } from '../plugin/states.ts'
import type { Context } from '../registry.ts'

type Told = z.infer<typeof Output>

/** On the screen; `--json` has all of them. */
const LATEST = 10

export async function run(which: z.infer<typeof Input>, context: Context): Promise<Told> {
  const { plugin } = await pluginOf(context, await sessionOf(context), which, 'plugins status')
  return { ...plugin, versions: plugin.versions.map((version) => ({ ...version, warnings: version.warnings.map(({ message, ...one }) => ({ ...one, what: message })) })) }
}

export function show({ agency, slug, name, state, stopped, page, versions, listing, waiting }: Told, { terminal, words, language }: Context): void {
  const say = words.plugins
  const lines = versions.slice(0, LATEST).flatMap(({ version, state: stands, uploadedAt, note, triedOn }) => [
    [version, [stateSaid(words, 'version', stands), faint(when(uploadedAt, language)), triedOn.length > 0 && say.triedOn(triedOn.map((site) => site.name).join(', '))].filter(Boolean).join('  ')] as const,
    // What a reviewer wrote may be several paragraphs, and is read as it was written.
    ...(note ? note.trim().split('\n').map((line, i) => ['', i ? line : bad(line)] as const) : []),
  ])
  const older = versions.length - LATEST
  terminal.result(
    [
      `${bold(name)}  ${slug}  ${stateSaid(words, 'plugin', state)}  ${faint(agency.name)}`,
      ...(stopped ? [`  ${bad(stopped)}`] : []),
      versions.length ? columns(lines) : `  ${say.noVersions}`,
      ...(older > 0 ? [faint(`  ${say.older(older)}`)] : []),
      ...waiting.map((wait) => `  ${words.status.waiting}: cliux ${wait.command}  ${wait.approveAt}  ${faint(when(wait.until, language))}`),
      ...(listing.missing.length ? ['', bold(say.missing), ...listing.missing.map((one) => `  ${one}`), `  ${listing.page}`] : ['', page]),
    ].join('\n')
  )
}
