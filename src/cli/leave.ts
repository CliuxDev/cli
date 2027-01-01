// SPDX-License-Identifier: Apache-2.0

/*
  Whoever hides the cursor or takes the whole window has to give it back,
  however it ends: at its own end, when it is told to stop, and while it is
  set aside with Ctrl+Z.
*/
const STOPS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const

/** `leave` is called before the window belongs to somebody else, `back` when it is ours again. What comes back ends the watch. */
export function onLeaving(leave: () => void, back: () => void): () => void {
  const stops = STOPS.map((signal) => [signal, () => stop(signal)] as const)
  const stop = (signal: NodeJS.Signals) => {
    over()
    leave()
    // Somebody else may have been listening, and then it is theirs to end.
    if (process.listenerCount(signal)) return
    if (process.platform === 'win32') process.exit(130)
    process.kill(process.pid, signal)
  }
  const aside = () => {
    leave()
    process.once('SIGCONT', back)
    process.kill(process.pid, 'SIGSTOP')
  }
  const over = () => {
    process.off('exit', leave)
    process.off('SIGTSTP', aside)
    process.off('SIGCONT', back)
    for (const [signal, then] of stops) process.off(signal, then)
  }
  process.on('exit', leave)
  if (process.platform !== 'win32') process.on('SIGTSTP', aside)
  for (const [signal, then] of stops) process.on(signal, then)
  return over
}
