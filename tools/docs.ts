// SPDX-License-Identifier: Apache-2.0
//
// Writes docs/commands.md from the commands themselves:  node tools/docs.ts
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { commandHelp } from '../src/cli/help.ts'
import { REASONS } from '../src/cli/refusal.ts'
import { shown } from '../src/cli/text.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { wordsOf } from '../src/words/index.ts'

export const DOCS = fileURLToPath(new URL('../docs/commands.md', import.meta.url))

export function commandsPage(): string {
  const words = wordsOf('en')
  const link = (name: string) => `- [\`cliux ${name}\`](#cliux-${name.replaceAll(' ', '-')})`
  return `# Commands

Written from the program by \`node tools/docs.ts\`. The same is in \`cliux <command> --help\`, and for a program in \`cliux commands --json\`.

${COMMANDS.map((one) => link(one.name)).join('\n')}

## How a command answers

- The result goes to standard output, everything else to standard error.
- It ends with 0 when it is done, 1 when it was refused or found something, 2 when it was typed wrong and 130 when it was stopped with Ctrl+C.
- With \`--json\` there is one document: \`{"status":"ok","data":…}\` or \`{"status":"failed","reason":…,"message":…,"next":…,"retryable":…}\`. A command that keeps running writes one line for each thing that happens.
- \`reason\` and the names in \`data\` do not change within a version number's first digit. \`message\` is for people: it follows the language and may be put better.

| Reason | Try the same again? |
|---|---|
${Object.entries(REASONS).map(([reason, { retryable }]) => `| \`${reason}\` | ${retryable ? 'Yes, later' : 'No, change something first'} |`).join('\n')}

${COMMANDS.map((one) => `## cliux ${one.name}\n\n\`\`\`\n${shown(commandHelp(one, words), false)}\n\`\`\`\n`).join('\n')}`
}

if (import.meta.main) writeFileSync(DOCS, commandsPage())
