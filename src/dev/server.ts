// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, watch } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }
import { assetUrl } from '../assets.ts'
import type { Finding } from '../commands/plugins-check.ts'
import { lookAt, type PluginFile } from '../plugin/checker.ts'
import type { Words } from '../words/index.ts'
import { Refused, type Scope } from './bridge.ts'
import { valuesOf } from './fields.ts'
import type { DevManifest, DevState } from './state.ts'
import { DevStore } from './store.ts'
import { DevTokens } from './token.ts'

const HOST = '127.0.0.1'
const TYPES: Record<string, string> = {
  avif: 'image/avif', css: 'text/css; charset=utf-8', gif: 'image/gif', html: 'text/html; charset=utf-8', ico: 'image/x-icon',
  jpeg: 'image/jpeg', jpg: 'image/jpeg', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8',
  map: 'application/json; charset=utf-8', md: 'text/markdown; charset=utf-8', mjs: 'text/javascript; charset=utf-8', png: 'image/png',
  svg: 'image/svg+xml', txt: 'text/plain; charset=utf-8', webp: 'image/webp', woff: 'font/woff', woff2: 'font/woff2',
}
const SAFE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }
/** A saved value is 32 KiB at most and a message 64: nothing the page sends is larger. */
const LONGEST_BODY = 256 * 1024

export interface DevServer {
  url: string
  close(): Promise<void>
}

export interface DevOptions {
  folder: string
  port: number | undefined
  words: Words
  language: string
  /** Called after each change of a file, with what the upload would say now. */
  changed(found: DevState['checked']): void
}

/**
 * Two addresses on this computer and none beyond it: one for our page, one for
 * the plugin's files, so the plugin is a stranger to the page as it is to
 * Cliux. Each answers only to its own name, which keeps a site that points its
 * own name at this computer out, and what changes something wants the secret
 * that only our page was given.
 */
export async function serve(options: DevOptions): Promise<DevServer> {
  const store = new DevStore(options.folder)
  const tokens = new DevTokens()
  const key = randomBytes(24).toString('base64url')
  const secret = randomBytes(24).toString('base64url')
  const listeners = new Set<ServerResponse>()
  let files = new Map<string, Buffer>()
  let manifest: DevManifest | null = null
  let checked: DevState['checked'] = { errors: [], warnings: [], notes: [] }

  async function read(): Promise<void> {
    const looked = await lookAt(options.folder, {})
    files = new Map(looked.files.map((one: PluginFile) => [one.path, one.bytes]))
    checked = { errors: looked.checked.errors, warnings: looked.checked.warnings, notes: looked.checked.notes }
    manifest = looked.checked.slug ? (JSON.parse(files.get('manifest.json')!.toString('utf8').replace(/^\ufeff/, '')) as DevManifest) : null
  }
  await read()

  const pluginFiles = createServer((request, response) => {
    const path = decoded(request.url)
    if (!namedAs(request, fileServer) || path === null) return refuse(response, 404)
    if (path === platform.sdk.script) return send(response, 200, readFileSync(assetUrl('sdk/v1.js')), { 'Content-Type': TYPES.js!, ...FOR_FRAMES })
    const own = `/api/plugin-assets/${key}/`
    const bytes = path.startsWith(own) ? files.get(path.slice(own.length)) : undefined
    if (!bytes) return refuse(response, 404)
    const kind = extname(path).slice(1).toLowerCase()
    const asked = request.headers['sec-fetch-dest']
    if (asked === 'document' || asked === 'object' || asked === 'embed' || (asked === 'iframe' && kind !== 'html')) return refuse(response, 403)
    send(response, 200, bytes, { 'Content-Type': TYPES[kind] ?? 'application/octet-stream', 'Content-Security-Policy': frameRules(origin(fileServer), key, manifest, [origin(pageServer), origin(pageServer).replace(HOST, 'localhost')]), ...FOR_FRAMES })
  })

  const page = createServer((request, response) => {
    void answer(request, response).catch((error: unknown) => {
      if (error instanceof Refused) return sendJson(response, 200, { refused: { code: error.code, message: error.message } })
      if (!response.headersSent) refuse(response, 500)
    })
  })

  async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (!namedAs(request, pageServer)) return refuse(response, 404)
    const what = `${request.method} ${decoded(request.url)}`
    if (what === 'GET /') return send(response, 200, html(options, secret), { 'Content-Type': TYPES.html!, 'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-src ${origin(fileServer)}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` })
    if (what === 'GET /page.js' || what === 'GET /page.css') return send(response, 200, readFileSync(assetUrl(`dev${what.slice('GET '.length)}`)), { 'Content-Type': TYPES[what.endsWith('js') ? 'js' : 'css']! })
    if (what === 'GET /keys') return sendJson(response, 200, tokens.keys)
    if (what === 'GET /events') {
      response.writeHead(200, { ...SAFE, 'Content-Type': 'text/event-stream' }).write(': open\n\n')
      listeners.add(response)
      response.on('close', () => listeners.delete(response))
      return
    }

    if (request.headers['x-cliux-dev'] !== secret) return refuse(response, 403)
    if (what === 'GET /state') {
      await read()
      return sendJson(response, 200, state())
    }
    const said = JSON.parse(await bodyOf(request)) as { of: 'widget' | 'installation'; values: Record<string, unknown>; do: string; scope: Scope; key: string; value: unknown; role: 'editor' | 'viewer' }
    if (what === 'POST /settings') {
      store.saveSettings(said.of === 'installation' ? 'installation' : 'widget', said.values)
      return sendJson(response, 200, state().settings)
    }
    if (what === 'POST /token' && manifest) return sendJson(response, 200, { token: tokens.make(manifest, said.role === 'viewer' ? 'viewer' : 'editor') })
    if (what === 'POST /storage') {
      if (said.do === 'set') store.set(said.scope, said.key, said.value)
      if (said.do === 'delete') store.delete(said.scope, said.key)
      if (said.do === 'clear') store.clear()
      return sendJson(response, 200, { storage: store.storage })
    }
    refuse(response, 404)
  }

  const told = (one: Finding): Finding => ({ ...one, message: options.words.check.finding(one.message) })
  const state = (): DevState => ({
    manifest,
    checked: { errors: checked.errors.map(told), warnings: checked.warnings.map(told), notes: checked.notes.map(told) },
    files: `${origin(fileServer)}/api/plugin-assets/${key}/`,
    settings: { widget: valuesOf(manifest?.surfaces.widget?.settings ?? [], store.settings.widget), installation: valuesOf(manifest?.installationSettings ?? [], store.settings.installation) },
    storage: store.storage,
  })

  const fileServer = await listen(pluginFiles, 0)
  let pageServer: Server
  try {
    pageServer = await listen(page, options.port)
  } catch (error) {
    fileServer.close()
    throw error
  }

  // One saved file can be several events, and an editor writes more than one file.
  let waiting: NodeJS.Timeout | undefined
  let last = fingerprint(files)
  const watcher = watch(options.folder, { recursive: true }, (_event, name) => {
    if (/(^|[\\/])(\.|node_modules)/.test(String(name ?? ''))) return
    clearTimeout(waiting)
    waiting = setTimeout(async () => {
      try {
        await read()
      } catch (error) {
        checked = { errors: [{ code: 'folder', message: (error as Error).message }], warnings: [], notes: [] }
      }
      const now = fingerprint(files)
      if (now === last && checked.errors[0]?.code !== 'folder') return
      last = now
      options.changed(checked)
      for (const one of listeners) one.write('event: changed\ndata: {}\n\n')
    }, 80)
  })

  return {
    url: `${origin(pageServer)}/`,
    async close() {
      clearTimeout(waiting)
      watcher.close()
      for (const server of [pageServer, fileServer]) {
        server.close()
        server.closeAllConnections()
      }
    },
  }
}

/** A script module of a frame without an origin is asked for as a stranger would ask. */
const FOR_FRAMES = { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }

/** What a plugin's page may load, as Cliux sends it with every file. */
export function frameRules(at: string, key: string, manifest: DevManifest | null, framedBy: string[]): string {
  const own = `${at}/api/plugin-assets/${key}/`
  const hosts = (use: 'connect' | 'img' | 'media') => (manifest?.network?.[use] ?? []).map((host) => ` https://${host}`).join('')
  const fields = [...(manifest?.surfaces.widget?.settings ?? []), ...(manifest?.installationSettings ?? [])]
  // Here a picture is any https address the developer types; on Cliux it is one of the site's own.
  const pictures = fields.some((field) => field.type === 'image') ? ' https:' : ''
  return [
    'sandbox allow-scripts allow-forms',
    "default-src 'none'",
    `script-src ${own} ${at}${platform.sdk.script}`,
    `style-src ${own} 'unsafe-inline'`,
    `img-src ${own} data: blob:${pictures}${hosts('img')}`,
    `font-src ${own} data:`,
    `media-src ${own} blob:${hosts('media')}`,
    `connect-src ${own}${hosts('connect')}`,
    `form-action${hosts('connect') || " 'none'"}`,
    "worker-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    `frame-ancestors ${framedBy.join(' ')}`,
  ].join('; ')
}

const fingerprint = (files: ReadonlyMap<string, Buffer>) => {
  const hash = createHash('sha256')
  for (const [path, bytes] of files) hash.update(`${path}\0${bytes.length}\0`).update(bytes)
  return hash.digest('hex')
}

const origin = (server: Server) => `http://${HOST}:${(server.address() as AddressInfo).port}`
const namedAs = (request: IncomingMessage, server: Server) => [HOST, 'localhost'].some((name) => request.headers.host === `${name}:${(server.address() as AddressInfo).port}`)

/** The first of ten addresses that is free, or exactly the one that was asked for. */
async function listen(server: Server, port: number | undefined): Promise<Server> {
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
export const FIRST_PORT = 4600

function decoded(url: string | undefined): string | null {
  try {
    return decodeURIComponent(new URL(url ?? '/', 'http://localhost').pathname)
  } catch {
    return null
  }
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const parts: Buffer[] = []
  let bytes = 0
  for await (const part of request) {
    bytes += (part as Buffer).length
    if (bytes > LONGEST_BODY) throw new Refused('failed', 'The request is too large.')
    parts.push(part as Buffer)
  }
  return Buffer.concat(parts).toString('utf8')
}

const send = (response: ServerResponse, status: number, body: string | Buffer, headers: Record<string, string>) => void response.writeHead(status, { ...SAFE, ...headers }).end(body)
const sendJson = (response: ServerResponse, status: number, body: unknown) => send(response, status, JSON.stringify(body), { 'Content-Type': TYPES.json! })
const refuse = (response: ServerResponse, status: number) => send(response, status, `${status}\n`, { 'Content-Type': TYPES.txt! })

/** The words travel as data, where `<` cannot open a tag. */
const html = ({ words, language }: DevOptions, secret: string) => `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Cliux</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/page.css" />
    <script type="application/json" id="given">${JSON.stringify({ secret, words: words.devPage }).replace(/</g, '\\u003c')}</script>
    <script type="module" src="/page.js"></script>
  </head>
  <body></body>
</html>
`
