// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'

/** What came in, and what to answer: a stand-in for /api/cli/v1 on this computer. */
export interface Heard {
  line: string
  query: Record<string, string>
  headers: IncomingHttpHeaders
  body: any
  /** When whoever asked has gone, or has their answer. */
  over: Promise<void>
}
type Answer = { data: unknown } | { file: string; type: string; cache?: string } | { status: number; error: object; retryAfter?: number } | 'drop'
export type Answers = Record<string, (heard: Heard) => Answer | Promise<Answer>>

export async function fakeCliux(answers: Answers) {
  const heard: Heard[] = []
  /** Headers that stand in every answer. */
  const always: Record<string, string> = {}
  const server = createServer(async (request, response) => {
    let text = ''
    for await (const part of request) text += part
    const url = new URL(request.url!, 'http://localhost')
    const one: Heard = { line: `${request.method} ${url.pathname.replace('/api/cli/v1', '')}`, query: Object.fromEntries(url.searchParams), headers: request.headers, body: text ? JSON.parse(text) : null, over: new Promise((done) => response.once('close', done)) }
    heard.push(one)
    const answer = (await answers[one.line]?.(one)) ?? { status: 404, error: { code: 'refused', message: 'no such line' } }
    if (answer === 'drop') return void request.socket.destroy()
    if ('file' in answer) return void response.writeHead(200, { 'Content-Type': answer.type, ...(answer.cache ? { 'Cache-Control': answer.cache } : {}), 'Set-Cookie': 'visitor=1' }).end(answer.file)
    const status = 'data' in answer ? 200 : answer.status
    response.writeHead(status, { 'Content-Type': 'application/json', ...always, ...('retryAfter' in answer && answer.retryAfter !== undefined ? { 'Retry-After': String(answer.retryAfter) } : {}) }).end(JSON.stringify('data' in answer ? { data: answer.data } : { error: answer.error }))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, heard, answers, always, close: () => new Promise<void>((done) => (server.closeAllConnections(), server.close(() => done()))) }
}

export const digestOf = (verifier: string) => createHash('sha256').update(verifier).digest('base64url')
