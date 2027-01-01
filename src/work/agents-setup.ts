// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { serverOf } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { About } from '../api/types.ts'
import { last, rows, type Said } from '../cli/blocks.ts'
import type { input as Input, output as Output } from '../commands/agents-setup.ts'
import type { Context } from '../registry.ts'

type Told = z.infer<typeof Output>

/** What an AI app on this computer can be given. Nothing is installed or written here, and what is not open yet is not named. */
export async function run(_: z.infer<typeof Input>, context: Context): Promise<Told> {
  const { agents } = await ask<About>(context, { server: serverOf(context.terminal.env) }, 'GET /about', { command: 'agents setup' })
  const { connector, skills } = agents
  return {
    connector,
    skills,
    steps: [
      ...(skills
        ? ([
            { app: 'Claude Code', where: 'chat', run: `/plugin marketplace add ${skills}` },
            { app: 'Claude Code', where: 'chat', run: '/plugin install cliux@cliux' },
            { app: 'Codex', where: 'shell', run: `codex plugin marketplace add ${skills}` },
          ] as const)
        : []),
      // The skills bring the connection with them.
      ...(connector && !skills ? ([{ app: 'Claude Code', where: 'shell', run: `claude mcp add --transport http cliux ${connector}` }] as const) : []),
    ],
  }
}

export const show = ({ connector, skills, steps }: Told, { words: { agents: say } }: Context): Said => [
  skills && rows([[`https://github.com/${skills}`, '']], { head: say.skills }),
  connector && rows([[connector, '']], { head: say.connector }),
  steps.length > 0 && rows(steps.map(({ app, where, run }) => [where === 'chat' ? say.inside(app) : app, run] as const), { head: say.type }),
  last(connector || skills ? say.beside : say.alone),
]
