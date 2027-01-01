// SPDX-License-Identifier: Apache-2.0
//
// Writes docs/commands.md from the commands themselves:  node tools/docs.ts
// The same for a page elsewhere, in every language:       node tools/docs.ts --json
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import about from '../packages/cli/package.json' with { type: 'json' }
import { commandHelp, moreOf, summaryOf, takesOf, usageOf } from '../src/cli/help.ts'
import { textOf } from '../src/cli/plain.ts'
import { REASONS } from '../src/cli/refusal.ts'
import { shown } from '../src/cli/text.ts'
import { COMMANDS } from '../src/commands/index.ts'
import { LANGUAGES, wordsOf } from '../src/words/index.ts'

export const DOCS = fileURLToPath(new URL('../docs/commands.md', import.meta.url))

export function commandsPage(): string {
  const words = wordsOf('en')
  const link = (name: string) => `- [\`cliux ${name}\`](#cliux-${name.replaceAll(' ', '-')})`
  return `# Commands

Written from the program by \`node tools/docs.ts\`. The same is in \`cliux <command> --help\`. For a program, \`cliux commands --json\` lists them and \`cliux commands <command> --json\` tells all about one, with the schemas of what goes in and comes out.

${COMMANDS.map((one) => link(one.name)).join('\n')}

## How a command answers

- The result goes to standard output, everything else to standard error.
- It ends with 0 when it is done, 1 when it was refused or found something, 2 when it was typed wrong and 130 when it was stopped with Ctrl+C.
- With \`--json\` there is one document: \`{"status":"ok","data":…}\` or \`{"status":"failed","reason":…,"message":…,"next":…,"retryable":…}\`. A command that keeps running writes one line for each thing that happens.
- \`reason\` and the names in \`data\` do not change within a version number's first digit. \`message\` is for people: it follows the language and may be put better.

## What a command asks before it changes something

\`cliux commands --json\` gives each command one of these numbers under \`approval\`. The server holds to the same, whatever is typed.

${Object.entries(words.help.approval).map(([level, means]) => `${level}. ${means}`).join('\n')}

## Why it did not

| Reason | Try the same again? |
|---|---|
${Object.entries(REASONS).map(([reason, { retryable }]) => `| \`${reason}\` | ${retryable ? 'Yes, later' : 'No, change something first'} |`).join('\n')}

${COMMANDS.map((one) => `## cliux ${one.name}\n\n\`\`\`\n${shown(textOf(commandHelp(one, words)), false)}\n\`\`\`\n`).join('\n')}`
}

/** The files docs/github.md shows, by the name each has in a repository. */
function workflows(): Record<string, string> {
  const page = readFileSync(new URL('../docs/github.md', import.meta.url), 'utf8')
  const files = [...page.matchAll(/`\.github\/workflows\/([\w.-]+)`[^`]*```yaml\n([\s\S]*?)```/g)].map(([, name, text]) => [name, text])
  if (files.length !== page.split('```yaml').length - 1) throw new Error('docs/github.md shows a file it does not name')
  return Object.fromEntries(files)
}

/** Every command with its words in every language it speaks. */
export const reference = () => ({
  version: about.version,
  node: about.engines.node.replace(/^\D+/, ''),
  workflows: workflows(),
  asks: Object.fromEntries(LANGUAGES.map((language) => [language, wordsOf(language).help.approval])),
  commands: COMMANDS.map((one) => ({
    name: one.name,
    usage: usageOf(one),
    approval: one.approval,
    needs: one.needs,
    examples: one.examples,
    words: Object.fromEntries(LANGUAGES.map((language) => [language, { summary: summaryOf(one, wordsOf(language)), about: moreOf(one, wordsOf(language)), takes: takesOf(one, wordsOf(language)) }])),
  })),
  reasons: Object.keys(REASONS),
})

if (import.meta.main) {
  if (process.argv.includes('--json')) process.stdout.write(`${JSON.stringify(reference(), null, 1)}\n`)
  else writeFileSync(DOCS, commandsPage())
}
