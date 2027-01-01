// SPDX-License-Identifier: Apache-2.0
import { settingsOf } from '../account/profiles.ts'
import { sessionOf, type Session } from '../account/session.ts'
import { ask } from '../api/client.ts'
import type { WebsiteStatus } from '../api/types.ts'
import { silentOn } from '../cli/blocks.ts'
import { keysOf, type Key } from '../cli/keys.ts'
import { Refusal, sentenceOf } from '../cli/refusal.ts'
import { wholeOn } from '../cli/screen.ts'
import { faint } from '../cli/text.ts'
import { MOVE, type Window } from '../cli/window.ts'
import { projectAt } from '../project/file.ts'
import { unsentIn } from '../project/unsent.ts'
import { allSites } from '../project/where.ts'
import type { Context } from '../registry.ts'
import { JOBS, jobsOf, typedFor, whyNot, type Job } from './jobs.ts'
import { chosen, fitting, fresh, inView, itemsOf, type Item, type Seen, type State, type Way } from './state.ts'
import { fits, roomIn, view, WAYS } from './view.ts'

export { fits }

/** Milliseconds for which what is known about a website is good enough to be shown again. */
const GOOD_FOR = 30_000
/** So long somebody has to stay on a website before Cliux is asked about it: who passes ten of them asks about one. */
const SETTLED = 120
const TURN = 80
/** With these there is nothing to show in place of the list. */
const OF_ALL = new Set(['not_signed_in', 'cli_closed', 'upgrade_required'])
/** After these the sites nobody looks at are left alone. */
const AWAY = new Set(['offline', 'server_away', 'rate_limited', 'busy'])

/**
 * What `cliux` alone opens for a person: their sites, how each of them is, and
 * the commands that are typed most, a key each. A command is run as if it had
 * been typed, in the window as it was before, so what it asks and who has to
 * approve it is the same here as everywhere.
 */
export function home(context: Context, window: Window, run: (typed: readonly string[]) => Promise<number>, flags: readonly string[]): Promise<number> {
  const { terminal, words, language } = context
  const { home: say } = words
  const keyboard = window.keyboard!
  const gone = new AbortController()
  let state: State = fresh()
  const set = (more: Partial<State>) => void (state = { ...state, ...more })
  const quiet: Context = { ...context, stopped: gone.signal, paper: { ...silentOn({ say() {} }), meanwhile: (trouble) => (set({ trouble }), draw()) } }
  let session: Session
  /** A command has the window. */
  let away = false
  /** Cliux could not be reached, so only what somebody looks at is asked about. */
  let alone = false
  let filling = false
  let settling: NodeJS.Timeout | undefined
  let turning: NodeJS.Timeout | undefined
  let silence = () => {}

  const draw = () => {
    if (away) return
    whole.show(view(state, { size: window, words, language, now: new Date() }))
    const waits = state.page.is === 'loading' || (state.on !== null && state.asking.has(state.on))
    if (waits && !turning) {
      set({ turn: 0 })
      turning = setInterval(() => (set({ turn: state.turn + 1 }), draw()), TURN)
    } else if (!waits && turning) {
      clearInterval(turning)
      turning = undefined
    }
  }
  const whole = wholeOn(window, () => draw())

  return new Promise<number>((answered, failed) => {
    const quit = (exit: number) => {
      close()
      answered(exit)
    }
    /** What nobody thought of ends this as it ends a command: the window is given back, and it is said. */
    const broken = (error: unknown) => {
      if (gone.signal.aborted) return
      close()
      failed(error)
    }
    const close = () => {
      gone.abort()
      clearTimeout(settling)
      clearInterval(turning)
      still()
      silence()
      whole.leave()
    }
    const safely = (work: () => Promise<void>) => void work().catch(broken)
    const still = window.onResize(() => {
      whole.forget()
      draw()
    })
    const listen = () => void (silence = keysOf(keyboard, (key) => {
      try {
        pressed(key)
      } catch (error) {
        broken(error)
      }
    }))

    const refused = (refusal: Refusal) => {
      const ways: Way[] = refusal.reason === 'not_signed_in' ? ['login', 'plugin', 'commands'] : refusal.reason === 'cli_closed' || refusal.reason === 'upgrade_required' ? ['again', 'commands'] : ['again', 'doctor', 'commands']
      const first = refusal.reason === 'not_signed_in' && !Object.keys(settingsOf(terminal.env).profiles).length
      set({ page: { is: 'words', title: first ? say.welcome : sentenceOf(refusal, words), text: first ? words.help.about : '', ways }, line: 0, search: null })
    }

    /** From the beginning: who somebody is, and which sites there are. */
    const begin = async () => {
      alone = false
      set({ ...fresh(), on: state.on, keys: false })
      draw()
      try {
        session = await sessionOf(quiet)
        const { profiles } = settingsOf(terminal.env)
        set({ who: session.profile === null ? 'CLIUX_TOKEN' : (profiles[session.profile]?.email ?? session.profile) })
        const items = itemsOf(await allSites(quiet, session, 'sites list'))
        let linked: string | null = null
        // A file that cannot be read is said by the command that needs it.
        try {
          linked = projectAt(terminal.cwd)?.file.website ?? null
        } catch (error) {
          if (!(error instanceof Refusal)) throw error
        }
        const there = (id: string | null) => items.some(({ website }) => website.id === id)
        const on = there(state.on) ? state.on : there(linked) ? linked : (items[0]?.website.id ?? null)
        set(items.length ? { page: { is: 'sites' }, items, linked, on } : { page: { is: 'words', title: say.none, text: '', ways: ['choose', 'plugin', 'commands'] }, line: 0 })
      } catch (error) {
        if (!(error instanceof Refusal) || gone.signal.aborted) throw error
        refused(error)
      }
      draw()
      look()
    }

    const askAbout = async ({ site, website: { id } }: Item) => {
      if (state.asking.has(id)) return
      set({ asking: new Set([...state.asking, id]) })
      draw()
      let seen: Seen | null = null
      try {
        const [status, unsent] = await Promise.all([ask<WebsiteStatus>(quiet, session, 'GET /sites/[siteId]/websites/[websiteId]', { command: 'status', params: { siteId: site.id, websiteId: id } }), state.linked === id ? unsentIn(quiet, session, id) : []])
        seen = { status, why: null, unsent, at: window.now() }
      } catch (error) {
        if (!(error instanceof Refusal) || gone.signal.aborted) throw error
        if (AWAY.has(error.reason)) alone = true
        if (OF_ALL.has(error.reason)) refused(error)
        else seen = { status: null, why: sentenceOf(error, words), unsent: [], at: window.now() }
      }
      set({ asking: new Set([...state.asking].filter((one) => one !== id)), ...(seen ? { seen: new Map([...state.seen, [id, seen]]) } : {}), trouble: null })
      draw()
    }

    /** Asks about the one somebody is on, and then, one after another, about the others in the window. */
    const look = (after = 0) => {
      clearTimeout(settling)
      settling = setTimeout(
        () =>
          safely(async () => {
            const item = state.page.is === 'sites' ? chosen(state) : null
            if (!item || away) return
            const known = state.seen.get(item.website.id)
            if (!known || window.now() - known.at > GOOD_FOR) await askAbout(item)
            await fill()
          }),
        after
      )
    }
    const fill = async () => {
      if (filling) return
      filling = true
      for (;;) {
        const all = fitting(state)
        const { those } = inView(all, all.findIndex(({ website }) => website.id === state.on), roomIn(window, state))
        const next = away || alone || state.page.is !== 'sites' ? undefined : those.find(({ website }) => !state.seen.has(website.id) && !state.asking.has(website.id))
        if (!next) break
        await askAbout(next)
      }
      filling = false
    }

    /** Gives the window to a command, as if it had been typed there, and takes it back when somebody has read what it said. */
    const give = async (typed: readonly string[], about: Item | null) => {
      away = true
      clearTimeout(settling)
      silence()
      whole.leave()
      const all = [...typed, ...flags]
      window.write(`${faint(`$ cliux ${all.join(' ')}`)}\n`)
      await run(all)
      window.write(`\n${faint(say.back)}`)
      const stays = await new Promise<boolean>((done) => {
        const over = keysOf(keyboard, ({ name, text }) => {
          const answer = name === 'return' || name === 'escape' || name === 'space' ? true : name === 'stop' || text.toLowerCase() === 'q' ? false : null
          if (answer === null) return
          over()
          done(answer)
        })
      })
      window.write(MOVE.clearLine)
      if (!stays) return quit(0)
      away = false
      set({ line: null, note: null })
      whole.enter()
      listen()
      // What was known about it may be over now. Who signed in, or linked this folder, sees other sites.
      if (!about) return begin()
      set({ seen: new Map([...state.seen].filter(([id]) => id !== about.website.id)) })
      alone = false
      draw()
      look()
    }
    const start = (typed: readonly string[], about: Item | null) => safely(() => give(typed, about))

    const move = (by: number) => {
      const all = fitting(state)
      if (!all.length) return
      const at = all.findIndex(({ website }) => website.id === state.on)
      // One step goes round the end, a leap stops at it.
      const to = at < 0 ? 0 : Math.abs(by) === 1 ? (at + by + all.length) % all.length : Math.max(0, Math.min(all.length - 1, at + by))
      set({ on: all[to]!.website.id })
      look(SETTLED)
    }
    const searching = (search: string) => {
      set({ search })
      if (!chosen(state)) set({ on: fitting(state)[0]?.website.id ?? state.on })
      look(SETTLED)
    }
    const doing = (job: Job) => {
      const item = chosen(state)
      if (!item) return
      const not = whyNot(job, item, state, words)
      if (not) return set({ note: not })
      start(typedFor(JOBS.find((one) => one.job === job)!, item, state.linked), item)
    }

    function pressed({ name, text }: Key): void {
      set({ note: null })
      const letter = text.toLowerCase()
      const step = name === 'down' || letter === 'j' ? 1 : name === 'up' || letter === 'k' ? -1 : 0
      if (name === 'stop') return quit(130)
      if (!fits(window)) return letter === 'q' ? quit(0) : undefined
      if (state.search !== null && !state.keys) {
        if (name === 'escape' || name === 'return') set({ search: null, on: chosen(state)?.website.id ?? state.on })
        else if (name === 'up' || name === 'down') move(name === 'up' ? -1 : 1)
        else if (name === 'clear') searching('')
        else if (name === 'backspace') state.search ? searching([...state.search].slice(0, -1).join('')) : set({ search: null })
        else if (text) searching(state.search + text)
        return draw()
      }
      if (letter === 'q') return quit(0)
      if (state.keys) set({ keys: false })
      else if (letter === '?') set({ keys: true })
      else if (letter === 'r') return safely(begin)
      else if (state.page.is === 'words') {
        const { ways } = state.page
        const at = state.line ?? 0
        if (step) set({ line: (at + step + ways.length) % ways.length })
        else if (name === 'return') {
          const way = WAYS[ways[at]!]
          return way ? start(way, null) : safely(begin)
        }
      } else if (state.page.is === 'sites') {
        const job = JOBS.find(({ key }) => key === letter)
        const item = chosen(state)
        if (job) doing(job.job)
        else if (state.line !== null) {
          const all = item ? jobsOf(item, state, words) : []
          if (step) set({ line: (state.line + step + all.length) % Math.max(1, all.length) })
          else if (name === 'return' && all[state.line]) return doing(all[state.line]!.job)
          else if (name === 'escape' || name === 'left') set({ line: null })
        } else if (step) move(step)
        else if (name === 'pagedown' || name === 'pageup') move((name === 'pageup' ? -1 : 1) * roomIn(window, state))
        else if (name === 'home' || name === 'end') move(name === 'home' ? -state.items.length : state.items.length)
        else if ((name === 'return' || name === 'right') && item) set({ line: 0 })
        else if (text === '/') set({ search: '' })
      }
      draw()
    }

    whole.enter()
    listen()
    safely(begin)
  })
}
