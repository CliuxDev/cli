// SPDX-License-Identifier: Apache-2.0
import type { Words } from '../words/index.ts'
import type { Block, Paper, Said } from './blocks.ts'
import { patchLines, rowLines, withAside } from './layout.ts'
import { onLeaving } from './leave.ts'
import { bad, bold, brand, cut, faint, good, headed, widthOf, wrapped } from './text.ts'
import { MOVE, type Window } from './window.ts'

/** A longer line is hard to read, however wide the window is. */
const WIDEST = 100
/** Where what stands at the right ends, when the window is wide. */
const EDGE = 76
/** What is over sooner is not announced: a mark that flashes tells nobody anything. */
const PATIENCE = 150
const TURN = 80

/**
 * One line runs down the left from the name of the site to what comes next,
 * and everything a command says hangs on it. What has happened stays; only the
 * last line moves, while somebody waits.
 */
export function drawnOn(window: Window, words: Words): Paper {
  const { signs } = window
  const width = () => Math.min(window.columns - 1, WIDEST) - 3
  const rail = faint(signs.rail)
  /** What is left of a line that ends with this. */
  const besides = (aside: string) => width() - (aside ? widthOf(aside) + 2 : 0)

  /** What the last line was, which decides whether an empty one goes before the next. */
  let before: 'nothing' | 'gap' | Block['is'] | 'fail' = 'nothing'
  let named = false
  let end: string | null = null
  const listed = new Set<string>()
  /** Milliseconds somebody has waited since the last thing that was done. */
  let waited = 0
  let busy: { what: string; now: string | null } | null = null
  /** Since when nothing has been said. Several short waits in a row are one long one to whoever waits. */
  let since = window.now()
  /** How many lines will be drawn over. */
  let moving = 0
  let turned = 0
  let ticking: NodeJS.Timeout | undefined
  let watched: (() => void) | null = null

  /** `Cliux`, and what stands between it and the rest. */
  const room = () => width() - 7
  const head = (name = '', more = '') => `${brand(signs.brand)}  ${bold('Cliux')}${name && `  ${cut(name, room(), signs.more)}`}${more && `  ${faint(more)}`}`
  const gone = () => (moving ? [MOVE.clearLine, ...Array.from({ length: moving - 1 }, () => [MOVE.up, MOVE.clearLine]).flat()] : [])
  const put = (...lines: string[]) => {
    window.write(...gone(), ...lines.map((line) => `${line}\n`))
    moving = 0
    since = window.now()
  }
  const gap = () => {
    if (before !== 'gap') put(rail)
    before = 'gap'
  }
  const begin = () => {
    if (named) return
    put(head(), rail)
    named = true
    before = 'gap'
  }
  /** Lines beside the rail, the first of them with a sign on it. */
  const hung = (lines: readonly string[], sign = rail, then = rail) => lines.map((line, at) => `${at ? then : sign}${line && `  ${line}`}`)
  const beside = (...given: Parameters<typeof hung>) => put(...hung(...given))
  /** Over what moved before, and to be drawn over itself. */
  const paint = (lines: readonly string[]) => {
    window.write(MOVE.hold, MOVE.hideCursor, ...gone(), lines.join('\n'), MOVE.release)
    moving = lines.length
  }
  const wipe = () => {
    if (moving) window.write(...gone(), MOVE.showCursor)
    moving = 0
  }

  const letEnd = () => {
    if (end === null) return
    const said = end
    end = null
    write({ is: 'text', text: said, to: 'say' })
  }

  function write(one: Block): void {
    letEnd()
    if (one.is === 'title') {
      if (named) return
      const fits = widthOf(one.name) + widthOf(one.more) + 2 <= room()
      put(head(one.name, fits ? one.more : ''), rail)
      named = true
      before = 'gap'
      if (!fits && one.more) write({ is: 'address', url: one.more, to: 'result' })
      return
    }
    if (one.is === 'last') return void (end = one.text)
    if (one.is === 'page') {
      for (const part of one.said) {
        if (!part) continue
        if (named) gap()
        write(part)
      }
      return
    }
    // What was listed to be asked about is not listed again when it is done.
    if (one.is === 'rows' && !one.head) {
      const list = JSON.stringify(one.rows)
      if (listed.has(list)) return
      listed.add(list)
    }
    if (one.is === 'raw') {
      window.write(...gone(), one.text.endsWith('\n') ? one.text : `${one.text}\n`)
      moving = 0
      return
    }
    begin()
    const close = one.is === 'text' ? ['done', 'step', 'text', 'address', 'fail'] : one.is === 'rows' && !one.head ? ['done', 'step', 'text'] : one.is === 'done' || one.is === 'step' ? ['done', 'step'] : []
    if (!close.includes(before)) gap()
    if (one.is === 'done' || one.is === 'step') {
      const spent = waited ? faint(words.spent(waited / 1000)) : ''
      const [first, ...rest] = wrapped(one.text, besides(spent))
      beside([withAside(first!, spent, Math.min(EDGE, width())), ...rest], good(signs.ok))
      waited = 0
    } else if (one.is === 'text') beside(wrapped(one.text, width()))
    else if (one.is === 'rows') beside([...(one.head ? wrapped(headed(one.head), width()) : []), ...rowLines(one, width() - (one.head ? 2 : 0), signs).map((line) => (one.head ? `  ${line}` : line))])
    else if (one.is === 'patch') beside(patchLines(one, width(), EDGE, signs))
    // Too long for its line it stands at the edge, where a terminal still takes it for one address.
    else if (one.is === 'address') put(widthOf(one.url) <= width() ? `${rail}  ${bold(one.url)}` : faint(one.url))
    before = one.is
  }

  /** The line that moves, below all that stays. */
  function turn(): void {
    if (!busy) return
    const seconds = Math.floor((window.now() - since) / 1000)
    const spent = seconds >= 1 ? faint(words.spent(seconds)) : ''
    const what = cut(busy.now ?? busy.what, besides(spent), signs.more)
    paint([...(named ? (before === 'gap' ? [] : [rail]) : [head(), rail]), `${signs.turn[(turned += 1) % signs.turn.length]}  ${withAside(what, spent, Math.min(EDGE, width()))}`])
  }
  const rest = () => {
    clearTimeout(ticking)
    ticking = undefined
    watched?.()
    watched = null
    wipe()
  }
  const go = (after: number) => {
    ticking = setTimeout(() => {
      watched ??= onLeaving(wipe, turn)
      turn()
      go(TURN)
    }, after)
    // The work is what the program stays for, never the sign of it.
    ticking.unref()
  }

  const tell = (said: Said) => {
    const moved = moving > 0
    for (const one of said) if (one) write(one)
    if (moved) turn()
  }

  return {
    tell,
    warn: (text) => tell([{ is: 'text', text, to: 'say' }]),
    async during(what, work, aloud) {
      if (busy) return work()
      busy = { what, now: null }
      const from = window.now()
      go(Math.max(0, PATIENCE - (from - since)))
      try {
        return await work()
      } finally {
        rest()
        // How long a person took says nothing about the work.
        waited = aloud ? 0 : waited + Math.max(window.now() - from, 1)
        busy = null
      }
    },
    meanwhile(what) {
      if (!busy) return
      busy.now = what
      if (moving) turn()
    },
    async aside(work) {
      const was = busy
      rest()
      busy = null
      letEnd()
      begin()
      gap()
      let drawn: string[] = []
      const over = onLeaving(wipe, () => paint(drawn))
      try {
        return await work({
          window,
          get width() {
            return width()
          },
          paint: (sign, lines) => paint((drawn = hung(lines, sign))),
          stay(sign, lines) {
            beside(lines, sign)
            window.write(MOVE.showCursor)
          },
        })
      } finally {
        over()
        wipe()
        before = 'text'
        since = window.now()
        if (was) {
          busy = was
          go(PATIENCE)
        }
      }
    },
    fail({ message, next, stopped }) {
      letEnd()
      begin()
      gap()
      if (stopped) end = message
      else {
        // What happened, and below it what there is to know about it.
        const [, first = message, more = ''] = /^(.+?)(?:\n|(?<=[.!?])\s+(?=["'`\p{Lu}]))(.+)$/su.exec(message) ?? []
        beside(wrapped(bold(first), width()), bad(signs.no))
        if (more) beside(wrapped(more, width()))
        before = 'fail'
        if (next) end = `${words.next} ${bold(next)}`
      }
    },
    close() {
      if (end !== null) {
        begin()
        gap()
        beside(wrapped(end, width()), faint(signs.end), ' ')
      } else if (named) put(faint(signs.end))
      end = null
    },
  }
}
