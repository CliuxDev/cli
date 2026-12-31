// SPDX-License-Identifier: Apache-2.0
import { spawn } from 'node:child_process'
import { ELSEWHERE, openerOn } from './programs.ts'

/** Asks the system to open an address of ours. No shell reads it, and nothing waits for it. */
export function openUrl(url: string): void {
  const [program, ...before] = openerOn(process.platform)
  const opened = spawn(program, [...before, url], { cwd: ELSEWHERE, stdio: 'ignore', detached: true })
  // No browser on this machine: the address is printed anyway.
  opened.on('error', () => {})
  opened.unref()
}
