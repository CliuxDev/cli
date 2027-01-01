// SPDX-License-Identifier: Apache-2.0
import { PassThrough } from 'node:stream'

/** A keyboard, and somebody at it. */
export function keyboard() {
  let raw = false
  const keys = Object.assign(new PassThrough(), { isTTY: true, setRawMode: (on: boolean) => void (raw = on) }) as unknown as NodeJS.ReadStream & PassThrough
  return {
    keys,
    isRaw: () => raw,
    /** Presses these one after another, each once the one before has been taken in. */
    async press(...typed: string[]) {
      for (const one of typed) {
        keys.write(NAMES[one] ?? one)
        await new Promise((done) => setTimeout(done, one === 'escape' ? 80 : 2))
      }
    },
  }
}
const NAMES: Record<string, string> = { up: '\u001b[A', down: '\u001b[B', right: '\u001b[C', left: '\u001b[D', enter: '\r', escape: '\u001b', backspace: '\u007f', stop: '\u0003', tab: '\t' }
