// SPDX-License-Identifier: Apache-2.0
import { spawn } from 'node:child_process'

/** Asks the system to open an address of ours. No shell reads it, and nothing waits for it. */
export function openUrl(url: string): void {
  const [program, ...before] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler'] : ['xdg-open']
  const opened = spawn(program!, [...before, url], { stdio: 'ignore', detached: true })
  // No browser on this machine: the address is printed anyway.
  opened.on('error', () => {})
  opened.unref()
}
