// SPDX-License-Identifier: Apache-2.0

/*
  Whoever hides the cursor, takes the whole window or reads the keys one by one
  has to give them back, however it ends: at its own end, when it is told to
  stop, and while it is set aside with Ctrl+Z. All of them are told before the
  program stops, so there is one watch for all.
*/
const STOPS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
interface Held {
  leave(): void
  back(): void
}
const held = new Set<Held>()

/** `leave` is called before the terminal belongs to somebody else, `back` when it is ours again. What comes back ends the watch. */
export function onLeaving(leave: () => void, back: () => void): () => void {
  const one = { leave, back }
  if (!held.size) watch(true)
  held.add(one)
  return () => {
    if (held.delete(one) && !held.size) watch(false)
  }
}

function watch(on: boolean): void {
  const say = on ? 'on' : 'off'
  process[say]('exit', letGo)
  for (const signal of STOPS) process[say](signal, stop)
  if (process.platform !== 'win32') process[say]('SIGTSTP', aside)
  if (!on) process.off('SIGCONT', again)
}

/** The last that took something is the first to give it back. */
const letGo = () => [...held].reverse().forEach((one) => one.leave())
const again = () => [...held].forEach((one) => one.back())

function aside(): void {
  letGo()
  process.once('SIGCONT', again)
  process.kill(process.pid, 'SIGSTOP')
}

function stop(signal: NodeJS.Signals): void {
  letGo()
  held.clear()
  watch(false)
  // Somebody else may have been listening, and then it is theirs to end.
  if (process.listenerCount(signal)) return
  if (process.platform === 'win32') process.exit(130)
  process.kill(process.pid, signal)
}
