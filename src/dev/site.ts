// SPDX-License-Identifier: Apache-2.0
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { Refusal } from '../cli/refusal.ts'
import { audience, closeAll, decoded, follow, isNamedAs, listen, originOf, refuse, send, sendJson, type LocalServer } from './local.ts'

export interface SiteOptions {
  port: number | undefined
  /** The Cliux the pages come from. */
  cliux: string
  /** The folder whose changes the open pages follow. */
  folder: string
  language: string
  /** The page at an address, without the slashes around it, or why there is none. */
  draw(address: string): Promise<{ html: string } | { refusal: Refusal; says: string; pages: Array<{ name: string; address: string }> }>
  /** After something was saved. Says whether the pages have to be drawn again. */
  changed(): Promise<boolean>
  /** Something a page asked for that goes no further than this computer. */
  kept(what: string): void
}

/** What a page is made of, wherever it is opened: its runtime, its fonts and its pictures. */
const PARTS = /^\/(?:_next\/image|api\/fonts\/(?:css2|file\/[^?]+)|api\/ws-rt\/runtime\.js)$/
const FILES = /^\/(?!api\/).+\.(?:avif|gif|ico|jpe?g|mp4|otf|pdf|png|svg|ttf|webm|webp|woff2?)$/i
/** `$cms` reads with a POST. The word at the end is all it can do. */
const READS = /^\/api\/ws-rt\/cms\/[\w-]+\/(?:find|findOne|count)$/
const LONGEST_BODY = 64 * 1024
const TIMEOUT = 30_000
const CHANGED = '/_cliux/changed'
const FOLLOW = `<script>new EventSource('${CHANGED}').addEventListener('changed', () => location.reload())</script>`

/**
 * The website at an address of this computer. Every page is drawn by Cliux
 * when it is opened, so a design saved in the editor is in it too. A page is
 * given what it is made of and what it may read, and nothing else goes on from
 * here: a form that is filled in to try it, a visit that is counted, an order.
 * What does go on carries no key and no cookie; it is what any visitor's
 * browser would ask.
 */
export async function serveSite(options: SiteOptions): Promise<LocalServer> {
  const open = audience()
  const server = createServer((request, response) => {
    void answer(request, response).catch(() => {
      if (!response.headersSent) refuse(response, 502)
    })
  })

  async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = decoded(request.url)
    if (!isNamedAs(request, server) || path === null) return refuse(response, 404)
    const reads = request.method === 'GET' || request.method === 'HEAD'
    if (reads && path === CHANGED) return open.join(response)
    if ((reads && (PARTS.test(path) || FILES.test(path))) || (request.method === 'POST' && READS.test(path))) return pass(request, response)
    if (!reads || path.startsWith('/api/') || path.startsWith('/_')) {
      options.kept(`${request.method} ${path}`)
      return sendJson(response, 403, { error: 'cliux dev: this goes no further than your computer.' })
    }

    const drawn = await options.draw(path.replace(/^\/+|\/+$/g, ''))
    const html = 'html' in drawn ? drawn.html : page(options.language, drawn.says, drawn.pages)
    const end = html.lastIndexOf('</body>')
    const status = 'html' in drawn ? 200 : ['not_found', 'cannot'].includes(drawn.refusal.reason) ? 404 : 502
    // Nobody else's page may show it in a frame.
    send(response, status, end < 0 ? html + FOLLOW : html.slice(0, end) + FOLLOW + html.slice(end), { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "frame-ancestors 'self'" })
  }

  async function pass(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { pathname, search } = new URL(request.url!, 'http://localhost')
    const headers: Record<string, string> = {}
    for (const name of ['accept', 'content-type', 'x-ws-site-token']) if (typeof request.headers[name] === 'string') headers[name] = request.headers[name]
    const body = request.method === 'POST' ? await bodyOf(request) : undefined
    const said = await fetch(options.cliux + pathname + search, { method: request.method!, headers, ...(body ? { body } : {}), redirect: 'error', signal: AbortSignal.timeout(TIMEOUT) })
    const bytes = Buffer.from(await said.arrayBuffer())
    send(response, said.status, bytes, { 'Content-Type': said.headers.get('content-type') ?? 'application/octet-stream', 'Cache-Control': said.ok && request.method === 'GET' ? (said.headers.get('cache-control') ?? 'no-store') : 'no-store' })
  }

  await listen(server, options.port)
  const unfollow = follow(options.folder, async () => {
    if (await options.changed()) open.tell()
  })
  return {
    url: `${originOf(server)}/`,
    async close() {
      unfollow()
      closeAll([server])
    },
  }
}

async function bodyOf(request: IncomingMessage): Promise<Buffer<ArrayBuffer>> {
  const parts: Buffer[] = []
  let bytes = 0
  for await (const part of request) {
    bytes += (part as Buffer).length
    if (bytes > LONGEST_BODY) throw new Error('The request is too large.')
    parts.push(part as Buffer)
  }
  return Buffer.concat(parts)
}

const plainly = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
/** In the place of a page that cannot be shown. It follows the files as well, so putting it right is enough. */
const page = (language: string, says: string, pages: ReadonlyArray<{ name: string; address: string }>) => `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Cliux</title>
    <link rel="icon" href="data:," />
    <style>
      body { margin: 12vh auto; padding: 0 24px; max-width: 560px; font: 16px/1.6 system-ui, sans-serif; background: #f8f8f8; color: #252523; }
      a { color: inherit; }
    </style>
  </head>
  <body>
    <p>${plainly(says)}</p>
    <ul>${pages.map(({ name, address }) => `<li><a href="/${encodeURI(address)}">${plainly(name)}</a></li>`).join('')}</ul>
  </body>
</html>
`
