// SPDX-License-Identifier: Apache-2.0
import { onLeaving } from './leave.ts'
import { MOVE, type Window } from './window.ts'

/** The whole window, as lines that are drawn over where they changed. What was in it before is there again afterwards. */
export interface Whole {
  enter(): void
  show(lines: readonly string[]): void
  /** What is on it can no longer be counted on: its size has changed. */
  forget(): void
  leave(): void
}

/** `redraw` is called when the window is ours again after it was set aside with Ctrl+Z. */
export function wholeOn(window: Window, redraw: () => void): Whole {
  let now: string[] = []
  let ours = false
  let over: (() => void) | null = null
  const out = () => {
    if (!ours) return
    ours = false
    window.write(MOVE.leave, MOVE.showCursor)
  }
  const into = () => {
    ours = true
    now = []
    window.write(MOVE.enter, MOVE.hideCursor, MOVE.clearBelow)
  }
  return {
    enter() {
      over = onLeaving(out, () => (into(), redraw()))
      into()
    },
    show(lines) {
      if (!ours) return
      const next = Array.from({ length: window.rows }, (_, at) => lines[at] ?? '')
      const changed = next.flatMap((line, at) => (line === (now[at] ?? '') ? [] : [MOVE.toLine(at), MOVE.clearLine, line]))
      if (changed.length) window.write(MOVE.hold, ...changed, MOVE.release)
      now = next
    },
    forget() {
      if (!ours) return
      now = []
      window.write(MOVE.toLine(0), MOVE.clearBelow)
    },
    leave() {
      over?.()
      over = null
      out()
    },
  }
}
