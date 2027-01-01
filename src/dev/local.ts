// SPDX-License-Identifier: Apache-2.0
import { watch } from 'node:fs'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { beside, done, last } from '../cli/blocks.ts'
import { openUrl } from '../cli/open-url.ts'
import { Refusal } from '../cli/refusal.ts'
import { bold } from '../cli/text.ts'
import { MOVE } from '../cli/window.ts'
import type { Context } from '../registry.ts'

/*
  What a server on this computer needs, whatever it shows: an address nobody
  else can reach, an answer only to its own name, and a page that follows the
  files.
*/
export const HOST = '127.0.0.1'
export const FIRST_PORT = 4600
export const SAFE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }

export interface LocalServer {
  url: string
  close(): Promise<void>
}

export const originOf = (server: Server) => `http://${HOST}:${(server.address() as AddressInfo).port}`
/** Asked for by the name it has. A site that points its own name at this computer is kept out. */
export const isNamedAs = (request: IncomingMessage, server: Server) => [HOST, 'localhost'].some((name) => request.headers.host === `${name}:${(server.address() as AddressInfo).port}`)

/** The first of ten addresses that is free, or exactly the one that was asked for. */
export async function listen(server: Server, port: number | undefined): Promise<Server> {
  for (let tried = 0; ; tried += 1) {
    try {
      await new Promise<void>((done, failed) => {
        server.once('error', failed)
        server.listen(port ?? FIRST_PORT + tried, HOST, () => {
          server.off('error', failed)
          done()
        })
      })
      return server
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || port !== undefined || tried === 9) throw error
    }
  }
}

export function decoded(url: string | undefined): string | null {
  try {
    return decodeURIComponent(new URL(url ?? '/', 'http://localhost').pathname)
  } catch {
    return null
  }
}

export const send = (response: ServerResponse, status: number, body: string | Buffer, headers: Record<string, string>) => void response.writeHead(status, { ...SAFE, ...headers }).end(body)
export const sendJson = (response: ServerResponse, status: number, body: unknown) => send(response, status, JSON.stringify(body), { 'Content-Type': 'application/json; charset=utf-8' })
export const refuse = (response: ServerResponse, status: number) => send(response, status, `${status}\n`, { 'Content-Type': 'text/plain; charset=utf-8' })

/** The pages that are open, each waiting to be told that something was saved. */
export function audience() {
  const open = new Set<ServerResponse>()
  return {
    join(response: ServerResponse) {
      response.writeHead(200, { ...SAFE, 'Content-Type': 'text/event-stream' }).write(': open\n\n')
      open.add(response)
      response.on('close', () => open.delete(response))
    },
    tell() {
      for (const one of open) one.write('event: changed\ndata: {}\n\n')
    },
  }
}

/** Calls once for what was saved together: one saved file can be several events, and an editor writes more than one file. */
export function follow(folder: string, changed: () => Promise<void>): () => void {
  let waiting: NodeJS.Timeout | undefined
  const watcher = watch(folder, { recursive: true }, (_event, name) => {
    if (/(^|[\\/])(\.|node_modules)/.test(String(name ?? ''))) return
    clearTimeout(waiting)
    waiting = setTimeout(() => void changed(), 80)
  })
  return () => {
    clearTimeout(waiting)
    watcher.close()
  }
}

export function closeAll(servers: readonly Server[]): void {
  for (const server of servers) {
    server.close()
    server.closeAllConnections()
  }
}

/** Says where the server is and lets it run until it is stopped. `command` is the one to type again with a free port. */
export async function keepOpen(context: Context, { command, port, open, ready, more, start }: { command: string; port: number | undefined; open: boolean; ready: string; more: string[]; start(): Promise<LocalServer> }): Promise<string> {
  const { paper } = context
  let server: LocalServer
  try {
    server = await start()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') throw new Refusal('port_in_use', { port: port ?? FIRST_PORT }, { next: `cliux ${command} --port 0` })
    throw error
  }
  context.event('ready', { url: server.url })
  paper.tell([done(`${ready} ${bold(server.url)}`), ...more.map(beside)])
  if (open) openUrl(server.url)
  await new Promise<void>((stopped) => {
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stopped())
  })
  await server.close()
  // What the terminal writes itself for the two keys would stand in front of the last line.
  context.terminal.window?.write(MOVE.clearLine)
  paper.tell([last(context.words.stopped)])
  return server.url
}
