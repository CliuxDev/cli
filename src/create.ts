#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
import { thisTerminal } from './cli/terminal.ts'
import { pluginsInit } from './commands/plugins-init.ts'
import type { AnyCommand } from './registry.ts'
import { run } from './run.ts'

/** `npm create @cliux/plugin`: the one command `plugins init`, for whoever has not installed `cliux`. */
const typed = process.argv.slice(2)
const asked = typed.length === 1 && /^(?:-v|--version)$/.test(typed[0]!) ? typed : ['plugins', 'init', ...typed]
process.exitCode = await run(asked, thisTerminal(), { commands: [pluginsInit as unknown as AnyCommand], typedAs: 'npx @cliux/cli' })
