// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Refusal } from '../cli/refusal.ts'

/*
  How a browser on this computer hands a yes to this program, and to nobody
  else. The page of Cliux sends the browser to 127.0.0.1 with a code that is
  good once and for two minutes. The code alone is worth nothing: the server
  wants the secret this program made at the start, of which only the digest
  went out with the browser.
*/
export interface Waiting {
  port: number
  state: string
  challenge: string
  verifier: string
  /** The code of the person's yes. */
  code: Promise<string>
  close(): void
}

const random = () => randomBytes(32).toString('base64url')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export async function waitForYes(options: { port: number; minutes: number; after: string }): Promise<Waiting> {
  const [state, verifier] = [random(), random()]
  let said!: (code: string) => void
  let refused!: (error: Refusal) => void
  const code = new Promise<string>((done, failed) => ([said, refused] = [done, failed]))
  code.catch(() => {})

  const server = createServer((request, response) => {
    const { port } = server.address() as AddressInfo
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    const [given, its] = [url.searchParams.get('code'), url.searchParams.get('state')]
    // A page that guesses the port has no state. It is answered with nothing, and the waiting goes on.
    if (request.method !== 'GET' || request.headers.host !== `127.0.0.1:${port}` || url.pathname !== '/' || !its || !same(its, state)) return void response.writeHead(404).end()
    const yes = given !== null && /^[\w-]{20,200}$/.test(given)
    response.writeHead(303, { Location: yes ? options.after : `${options.after}?declined`, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', Connection: 'close' }).end()
    if (yes) said(given)
    else refused(new Refusal('login_cancelled'))
  })
  await new Promise<void>((done, failed) => server.once('error', failed).listen(options.port, '127.0.0.1', done))
  const late = setTimeout(() => refused(new Refusal('login_cancelled')), options.minutes * 60_000)
  return {
    port: (server.address() as AddressInfo).port,
    state,
    challenge: createHash('sha256').update(verifier).digest('base64url'),
    verifier,
    code,
    close() {
      clearTimeout(late)
      server.close()
      server.closeAllConnections()
    },
  }
}
