// SPDX-License-Identifier: Apache-2.0
import { Refusal } from './refusal.ts'

/** Work that waits for somebody, and Ctrl+C in the meantime. `facts` tells the sentence what is left behind. */
export async function orStopped<T>(facts: Record<string, string | number>, work: (stopped: Promise<never>) => Promise<T>): Promise<T> {
  let stop = () => {}
  const stopped = new Promise<never>((_, failed) => {
    stop = () => failed(new Refusal('cancelled', facts))
  })
  // Nobody may be listening at the moment it comes.
  stopped.catch(() => {})
  // Not once: whoever gives the terminal back has to see that somebody is listening (`leave.ts`).
  process.on('SIGINT', stop)
  try {
    return await Promise.race([work(stopped), stopped])
  } finally {
    process.off('SIGINT', stop)
  }
}
