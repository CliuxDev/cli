// SPDX-License-Identifier: Apache-2.0
import { emitKeypressEvents, type Interface, type Key as Raw } from 'node:readline'
import { onLeaving } from './leave.ts'

/** A key by its name: 'up', 'return', 'escape', or 'text' for what is written. */
export interface Key {
  name: string
  /** What it writes, which is more than one letter when something is pasted. */
  text: string
}

/** Milliseconds after which an Escape is the key itself, and not the beginning of what an arrow sends. */
const ESCAPE = { escapeCodeTimeout: 50 } as unknown as Interface

/**
 * Every key, one by one, until what comes back is called. Ctrl+C is the key
 * 'stop', since in this mode nobody else turns it into a signal; Ctrl+Z sets
 * the program aside as it always does.
 */
export function keysOf(keyboard: NodeJS.ReadStream, then: (key: Key) => void): () => void {
  const heard = (text: string | undefined, key: Raw) => {
    const name = key.name ?? ''
    if (key.ctrl && (name === 'c' || name === 'd')) return then({ name: 'stop', text: '' })
    if (key.ctrl && name === 'z' && process.platform !== 'win32') return void process.kill(process.pid, 'SIGTSTP')
    if (key.ctrl && name === 'u') return then({ name: 'clear', text: '' })
    if (name === 'enter') return then({ name: 'return', text: '' })
    if (text && !key.ctrl && !key.meta && !/[\u0000-\u001f\u007f]/.test(text)) return then({ name: name === 'space' ? 'space' : 'text', text })
    if (name) then({ name, text: '' })
  }
  const ended = () => then({ name: 'stop', text: '' })
  const raw = (on: boolean) => void keyboard.setRawMode?.(on)
  emitKeypressEvents(keyboard, ESCAPE)
  raw(true)
  const over = onLeaving(() => raw(false), () => raw(true))
  keyboard.on('keypress', heard)
  keyboard.once('end', ended)
  keyboard.resume()
  return () => {
    over()
    keyboard.off('keypress', heard)
    keyboard.off('end', ended)
    raw(false)
    keyboard.pause()
  }
}
