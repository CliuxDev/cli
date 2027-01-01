// SPDX-License-Identifier: Apache-2.0
import { shown, type Colour } from './text.ts'

/*
  The window somebody looks at, where there is one. It takes texts, which pass
  `shown` like every other, and moves, which are made here and nowhere else:
  no text can become one.
*/
class Move {
  readonly code: string
  constructor(code: string) {
    this.code = code
  }
}
export type { Move }
const at = (code: string) => new Move(`\u001b[${code}`)
export const MOVE = {
  /** To the beginning of this line, with nothing on it. */
  clearLine: at('2K\u001b[G'),
  up: at('A'),
  clearBelow: at('J'),
  hideCursor: at('?25l'),
  showCursor: at('?25h'),
  /** A screen of its own, and back to what was there before. */
  enter: at('?1049h\u001b[H'),
  leave: at('?1049l'),
  /** What is between the two is shown at once. A terminal that does not know them leaves them out. */
  hold: at('?2026h'),
  release: at('?2026l'),
  toLine: (line: number) => at(`${line + 1};1H`),
} as const

export interface Window {
  readonly columns: number
  readonly rows: number
  readonly signs: Signs
  write(...parts: ReadonlyArray<string | Move>): void
  /** Milliseconds, for how long something takes. */
  now(): number
  /** Where keys are typed, or null when nobody can. */
  readonly keyboard: NodeJS.ReadStream | null
  /** Called whenever its size changes, until what comes back is called. */
  onResize(then: () => void): () => void
}

const UNICODE = { brand: '◆', rail: '│', end: '└', ok: '✓', no: '✗', on: '●', off: '○', at: '›', more: '…', dot: '·', line: '─', tee: '┬', foot: '┴', turn: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] }
export type Signs = typeof UNICODE
/** For a terminal that draws only letters. */
const LETTERS: Signs = { brand: '*', rail: '|', end: '+', ok: '+', no: 'x', on: '*', off: 'o', at: '>', more: '...', dot: '-', line: '-', tee: '+', foot: '+', turn: ['-', '\\', '|', '/'] }

type Env = Readonly<Record<string, string | undefined>>

/** Whether it can draw more than letters. The old console of Windows cannot, and says so only by not being one of these. */
function drawsSigns(env: Env): boolean {
  if (process.platform === 'win32') return Boolean(env.WT_SESSION || env.TERM_PROGRAM || env.ConEmuTask || env.TERMINAL_EMULATOR || /^(?:xterm|alacritty|rxvt)/.test(env.TERM ?? ''))
  return env.TERM !== 'linux' && /utf-?8/i.test(env.LC_ALL || env.LC_CTYPE || env.LANG || 'UTF-8')
}

/** Colour is decoration here: nothing is said by it alone. */
export function colourOf(stream: Pick<NodeJS.WriteStream, 'isTTY' | 'getColorDepth'>, env: Env): Colour {
  if (env.NO_COLOR) return false
  const depth = stream.isTTY === true && env.TERM !== 'dumb' ? stream.getColorDepth(env as object) : 1
  if (env.FORCE_COLOR) return env.FORCE_COLOR === '0' ? false : depth > 4 ? (depth as Colour) : true
  return depth === 1 ? false : (depth as Colour)
}

/** Narrower than this nothing can be lined up, and what is said is said plainly. */
const NARROWEST = 40

type Screen = Pick<NodeJS.WriteStream, 'isTTY' | 'columns' | 'rows' | 'getColorDepth' | 'write' | 'on' | 'off'>

/**
 * The window of these two, or null: nothing is drawn into a pipe, a file or a
 * build, nor for whoever asks for plain text, as somebody does whose screen is
 * read to them.
 */
export function windowOn({ stdin, stdout, stderr }: { stdin: NodeJS.ReadStream; stdout: Screen; stderr: Pick<Screen, 'isTTY'> }, env: Env): Window | null {
  if (!stdout.isTTY || !stderr.isTTY || env.CI || env.CLIUX_PLAIN || env.TERM === 'dumb' || (stdout.columns || 80) < NARROWEST) return null
  const colour = colourOf(stdout, env)
  return {
    // One that does not say how large it is has the size they all once had.
    get columns() {
      return stdout.columns || 80
    },
    get rows() {
      return stdout.rows || 24
    },
    signs: drawsSigns(env) ? UNICODE : LETTERS,
    write: (...parts) => void stdout.write(parts.map((part) => (typeof part === 'string' ? shown(part, colour) : part.code)).join('')),
    now: () => performance.now(),
    keyboard: stdin.isTTY ? stdin : null,
    onResize(then) {
      stdout.on('resize', then)
      return () => void stdout.off('resize', then)
    },
  }
}
