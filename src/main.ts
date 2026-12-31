#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
import { thisTerminal } from './cli/terminal.ts'
import { VERSION } from './version.ts'

// A reader that stops early (`cliux ... | head`) is no fault of ours.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0)
  throw error
})

const typed = process.argv.slice(2)
if (typed.length === 1 && (typed[0] === '--version' || typed[0] === '-v')) process.stdout.write(`${VERSION}\n`)
else if (Number(process.versions.node.split('.')[0]) < 22) {
  process.stderr.write(`cliux needs Node 22.12 or later. This is ${process.versions.node}.\n`)
  process.exitCode = 1
} else {
  const [{ run }, { COMMANDS }] = await Promise.all([import('./run.ts'), import('./commands/index.ts')])
  process.exitCode = await run(typed, thisTerminal(), { commands: COMMANDS, typedAs: 'cliux' })
}
