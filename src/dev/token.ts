// SPDX-License-Identifier: Apache-2.0
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }

const base64url = (value: unknown) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const digest = (text: string) => createHash('sha256').update(text).digest('base64url')

/**
 * Tokens shaped like the ones a console screen gets on Cliux, signed with a
 * key made for this run. A server that is told to read its keys from this
 * computer takes them; one that asks Cliux never does.
 */
export class DevTokens {
  readonly #pair = generateKeyPairSync('ed25519')
  readonly #kid: string
  readonly keys: { keys: object[] }

  constructor() {
    const { x } = this.#pair.publicKey.export({ format: 'jwk' })
    this.#kid = digest(`{"crv":"Ed25519","kty":"OKP","x":"${x}"}`)
    this.keys = { keys: [{ crv: 'Ed25519', kty: 'OKP', x, kid: this.#kid, alg: platform.token.algorithm, use: 'sig' }] }
  }

  make(plugin: { slug: string; version: string }, role: 'editor' | 'viewer'): string {
    const now = Math.floor(Date.now() / 1000)
    const stable = (of: string) => digest(`${of}:${plugin.slug}`).slice(0, 27)
    const said = `${base64url({ alg: platform.token.algorithm, kid: this.#kid, typ: 'JWT' })}.${base64url({
      iss: platform.token.issuer,
      aud: platform.token.audience.replace('<slug>', plugin.slug),
      sub: stable('person'),
      jti: randomUUID(),
      iat: now,
      exp: now + platform.token.seconds,
      ins: stable('installation'),
      ver: plugin.version,
      sit: stable('site'),
      role,
      ent: 'test',
    })}`
    return `${said}.${sign(null, Buffer.from(said), this.#pair.privateKey).toString('base64url')}`
  }
}
