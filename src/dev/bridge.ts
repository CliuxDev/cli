// SPDX-License-Identifier: Apache-2.0
import platform from '../../contract/plugin-platform.json' with { type: 'json' }

/*
  What Cliux answers a plugin, for the page of `plugins dev`. The names, the
  limits and the permissions are read off the contract; the order of the
  questions is the real one, so a plugin meets the same refusal here first.
*/
export type Surface = 'widget' | 'console'
export type Scope = 'public' | 'console'
type Code = (typeof platform.sdk.errors)[number]

export class Refused extends Error {
  readonly code: Code
  constructor(code: Code, message: string) {
    super(message)
    this.code = code
  }
}

/** What stands behind the questions: the page's own state, or a test's. */
export interface Behind {
  context(): unknown
  settings(): unknown
  resize(height: number): void
  offerLink(url: string): void
  storage: {
    get(scope: Scope, key: string): Promise<unknown>
    set(scope: Scope, key: string, value: unknown): Promise<void>
    delete(scope: Scope, key: string): Promise<void>
    list(scope: Scope): Promise<unknown>
  }
  token(): Promise<string>
}

export interface Heard {
  method: string
  /** 'ok', or the code of the refusal. */
  answer: string
  message?: string
}

const { sdk, storage: STORAGE } = platform
const METHODS = new Map(sdk.methods.map((one) => [one.name, one]))
const KEY = new RegExp(STORAGE.key)

/** The bytes a value takes as JSON; Infinity for what JSON cannot hold. */
export function jsonBytes(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? Infinity
  } catch {
    return Infinity
  }
}

/** Whether a value nests deeper than the limit. Walked without recursion, and given up once it is too large anyway. */
function tooDeep(value: unknown): boolean {
  const todo: Array<[unknown, number]> = [[value, 0]]
  let left = STORAGE.valueBytes
  while (todo.length && left > 0) {
    const [one, depth] = todo.pop()!
    if (one === null || typeof one !== 'object') continue
    if (depth >= STORAGE.valueDepth) return true
    const inside = Object.values(one)
    left -= 2 + inside.length
    for (const next of inside) todo.push([next, depth + 1])
  }
  return false
}

const MAIL_FIELDS: Record<string, number> = { subject: 200, body: 2000 }

/** A link that may be offered, built anew from what was asked for, or null. */
export function offerable(asked: string): string | null {
  const text = asked.trim()
  if (/[\u0000-\u001f\u007f\\]/.test(text)) return null
  try {
    const url = new URL(text)
    if (url.protocol === 'https:') return url.username || url.password ? null : url.href
    const target = decodeURIComponent(url.pathname)
    if (url.protocol === 'tel:') return /^\+?[0-9 ()-]{3,32}$/.test(target) ? `tel:${target.replace(/(?!^\+)\D/g, '')}` : null
    // One address and nobody else: no second recipient, however it is spelled.
    if (url.protocol !== 'mailto:' || !/^[^@\s,;:<>()"/\\]+@[^@\s,;:<>()"/\\]+$/.test(target)) return null
    const fields = [...url.searchParams].map(([name, value]) => [name.toLowerCase(), value] as const)
    if (fields.some(([name]) => !(name in MAIL_FIELDS))) return null
    const query = [...new Map(fields)].map(([name, value]) => `${name}=${encodeURIComponent(value.slice(0, MAIL_FIELDS[name]))}`).join('&')
    return `mailto:${encodeURIComponent(target).replace('%40', '@')}${query ? `?${query}` : ''}`
  } catch {
    return null
  }
}

/** Fifty questions a second, with room for fifty at once. */
class Pace {
  #left = sdk.requestsPerSecond
  #last: number
  constructor(now: number) {
    this.#last = now
  }
  take(now: number): boolean {
    this.#left = Math.min(sdk.requestsPerSecond, this.#left + (Math.max(0, now - this.#last) / 1000) * sdk.requestsPerSecond)
    this.#last = now
    if (this.#left < 1) return false
    this.#left -= 1
    return true
  }
}

export interface BridgeOptions {
  surface: Surface
  permissions: readonly string[]
  /** The secret of this one frame: a message without it is nobody's. */
  handshake: string
  behind: Behind
  post(message: unknown): void
  heard?(one: Heard): void
  now?(): number
}

export class Bridge {
  readonly #with: BridgeOptions
  readonly #now: () => number
  readonly #pace: Pace
  #open = 0
  #closed = false

  constructor(options: BridgeOptions) {
    this.#with = options
    this.#now = options.now ?? (() => performance.now())
    this.#pace = new Pace(this.#now())
  }

  close(): void {
    this.#closed = true
  }

  settingsChanged(values: unknown): void {
    this.#post({ type: 'event', event: 'settings.changed', data: values })
  }

  /** One message off the port. What is not a well formed question is not answered. */
  receive(data: unknown): void {
    const said = data as { cliux?: unknown; hs?: unknown; type?: unknown; id?: unknown; method?: unknown; params?: unknown } | null
    if (this.#closed || !said || typeof said !== 'object' || said.cliux !== 1 || said.hs !== this.#with.handshake) return
    if (said.type === 'bye') return this.close()
    const { id, method } = said
    if (said.type !== 'request' || typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id) || typeof method !== 'string' || method.length > 40) return
    if (jsonBytes(said) > sdk.messageBytes) return this.#with.heard?.({ method, answer: 'dropped' })

    if (!this.#pace.take(this.#now())) return this.#refuse(id, method, new Refused('rate-limited', 'Too many requests.'))
    if (this.#open >= sdk.requestsAtOnce) return this.#refuse(id, method, new Refused('too-many-pending', 'Too many requests are still open.'))
    this.#open += 1
    this.#answer(method, said.params)
      .then((result) => {
        this.#post({ type: 'response', id, ok: true, result: result ?? null })
        this.#with.heard?.({ method, answer: 'ok' })
      })
      .catch((error: unknown) => this.#refuse(id, method, error instanceof Refused ? error : new Refused('failed', 'The request failed.')))
      .finally(() => (this.#open -= 1))
  }

  #post(message: object): void {
    if (!this.#closed) this.#with.post({ cliux: 1, hs: this.#with.handshake, ...message })
  }

  #refuse(id: string, method: string, { code, message }: Refused): void {
    this.#post({ type: 'response', id, ok: false, error: { code, message } })
    this.#with.heard?.({ method, answer: code, message })
  }

  async #answer(method: string, params: unknown): Promise<unknown> {
    const { surface, permissions, behind } = this.#with
    const known = METHODS.get(method)
    if (!known) throw new Refused('unknown-method', `Unknown method: ${method}`)
    if (!known[surface]) throw new Refused('not-allowed', `${method} is not available to a ${surface}.`)
    if (known.permission && !permissions.includes(known.permission)) throw new Refused('needs-permission', `${method} needs the "${known.permission}" permission in the manifest.`)

    const given = params && typeof params === 'object' && !Array.isArray(params) ? (params as Record<string, unknown>) : {}
    const wrong = (what: string) => new Refused('bad-params', what)
    switch (method) {
      case 'context.get':
        return behind.context()
      case 'settings.get':
        return behind.settings()
      case 'token.get':
        return { token: await behind.token() }
      case 'ui.resize': {
        const { height } = given
        if (typeof height !== 'number' || !(height >= 1 && height <= 10_000)) throw wrong('height must be a number of pixels between 1 and 10000')
        return behind.resize(Math.round(height))
      }
      case 'ui.openLink': {
        if (typeof given.url !== 'string' || given.url.length > 2048) throw wrong('url must be a string')
        const url = offerable(given.url)
        if (!url) throw wrong('Only https, mailto and tel links can be opened.')
        return behind.offerLink(url)
      }
    }

    const scope = surface === 'widget' ? (given.scope === undefined ? 'public' : given.scope) : (given.scope ?? 'console')
    if (surface === 'widget' && scope !== 'public') throw wrong('a widget reads the public scope only')
    if (scope !== 'public' && scope !== 'console') throw wrong("scope must be 'public' or 'console'")
    if (method === 'storage.list') return behind.storage.list(scope)
    const { key, value } = given
    if (typeof key !== 'string' || !KEY.test(key)) throw wrong('key must be 1 to 100 characters: letters, digits and . _ : -, starting with a letter or digit')
    if (method === 'storage.get') return behind.storage.get(scope, key)
    if (method === 'storage.delete') return behind.storage.delete(scope, key)
    if (tooDeep(value)) throw wrong(`value is nested more than ${STORAGE.valueDepth} levels deep`)
    const bytes = jsonBytes(value)
    if (bytes === Infinity) throw wrong('value must be JSON')
    if (bytes > STORAGE.valueBytes) throw wrong(`value is larger than ${STORAGE.valueBytes / 1024} KiB`)
    return behind.storage.set(scope, key, value)
  }
}
