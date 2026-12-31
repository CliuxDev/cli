// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { bold } from '../cli/text.ts'
import type { input as Input, output as Output } from '../commands/plugins-dev.ts'
import { FIRST_PORT, serve, type DevServer } from '../dev/server.ts'
import { folderAt, lookAt } from '../plugin/checker.ts'
import type { Context } from '../registry.ts'

export async function run(input: z.infer<typeof Input>, context: Context): Promise<z.infer<typeof Output>> {
  const { terminal, words, language, json } = context
  const folder = folderAt(terminal.cwd, input.folder)
  const { checked } = await lookAt(folder, {})
  // Without a manifest that can be read there is no surface to show. What else is wrong is told on the page.
  if (!checked.slug) {
    const first = checked.errors.find((one) => one.code.startsWith('manifest'))
    throw new Refusal('manifest_invalid', { why: words.check.finding(first?.message ?? '') }, { next: 'cliux plugins check' })
  }

  let server: DevServer
  try {
    server = await serve({
      folder,
      port: input.port,
      words,
      language,
      changed({ errors, warnings }) {
        context.event('changed', { errors: errors.length, warnings: warnings.length })
        if (!json) terminal.say(words.dev.changed(errors.length, warnings.length))
      },
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') throw new Refusal('port_in_use', { port: input.port ?? FIRST_PORT }, { next: 'cliux plugins dev --port 0' })
    throw error
  }

  context.event('ready', { url: server.url })
  if (!json) {
    terminal.result(`${words.dev.ready} ${bold(server.url)}`)
    terminal.say(words.dev.stop)
  }
  if (input.open) openUrl(server.url)
  await new Promise<void>((stopped) => {
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stopped())
  })
  await server.close()
  return { url: server.url }
}
