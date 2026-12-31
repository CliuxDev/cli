// SPDX-License-Identifier: Apache-2.0
import { dirname, win32 } from 'node:path'
import type { Terminal } from './terminal.ts'

/*
  Which program is started when one is started. Windows looks for a bare name in
  the folder it is started from before anywhere else, and that folder may be a
  project somebody sent: a `powershell.exe` lying in it would be handed the key.
*/

/** Where programs are started: with this one, and never in the folder of a project. */
export const ELSEWHERE = dirname(process.execPath)

/** A program of Windows itself, by its whole path. */
export const ofWindows = (path: string, env: Terminal['env'] = process.env): string => win32.join(env.SystemRoot || env.windir || 'C:\\Windows', 'System32', path)

/** What opens an address, and how it is told. */
export function openerOn(platform: NodeJS.Platform, env: Terminal['env'] = process.env): [string, ...string[]] {
  if (platform === 'darwin') return ['/usr/bin/open']
  return platform === 'win32' ? [ofWindows('rundll32.exe', env), 'url.dll,FileProtocolHandler'] : ['xdg-open']
}
