// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { beside } from '../cli/blocks.ts'
import { Refusal } from '../cli/refusal.ts'
import type { input as Input, output as Output } from '../commands/plugins-dev.ts'
import { keepOpen } from '../dev/local.ts'
import { serve } from '../dev/server.ts'
import { folderAt, lookAt } from '../plugin/checker.ts'
import type { Context } from '../registry.ts'

export async function run(input: z.infer<typeof Input>, context: Context): Promise<z.infer<typeof Output>> {
  const { terminal, words, language, paper } = context
  const folder = folderAt(terminal.cwd, input.folder)
  const { checked } = await lookAt(folder, {})
  // Without a manifest that can be read there is no surface to show. What else is wrong is told on the page.
  if (!checked.slug) {
    const first = checked.errors.find((one) => one.code.startsWith('manifest'))
    throw new Refusal('manifest_invalid', { why: words.check.finding(first?.message ?? '') }, { next: 'cliux plugins check' })
  }

  const url = await keepOpen(context, {
    command: 'plugins dev',
    port: input.port,
    open: input.open,
    ready: words.dev.ready,
    more: [words.dev.stop],
    start: () =>
      serve({
        folder,
        port: input.port,
        words,
        language,
        changed({ errors, warnings }) {
          context.event('changed', { errors: errors.length, warnings: warnings.length })
          paper.tell([beside(words.dev.changed(errors.length, warnings.length))])
        },
      }),
  })
  return { url }
}
