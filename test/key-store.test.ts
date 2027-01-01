// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { forgetKey, keepKey, keptKey } from '../src/account/key-store.ts'
import { emptyFolder } from './helper.ts'

/*
  The other tests keep their keys in a file. This one asks the system itself:
  Windows wherever it runs, for what it gives us lies in the folder of the
  test; macOS on GitHub alone, for there it is the keychain of somebody.
*/
const KEY = 'ak_made-up.key+of-the-tests_1234567890'
const place = { win32: 'windows', darwin: process.env.GITHUB_ACTIONS && 'keychain' }[process.platform as string]

test('the system itself keeps the key, gives it back and lets it go', { skip: !place && 'it would be the keychain of a person' }, async (t) => {
  const env = { CLIUX_CONFIG_DIR: emptyFolder() }
  const name = `trial-${process.pid}@example.com`
  // As it is when `cliux` is typed in PowerShell 7.
  const before = process.env.PSModulePath
  process.env.PSModulePath = 'C:\\Program Files\\PowerShell\\7\\Modules'
  try {
    assert.equal(await keepKey(name, KEY, env), place)
    const from = Date.now()
    assert.equal(await keptKey(name, place as 'windows', env), KEY)
    t.diagnostic(`read in ${Date.now() - from} ms`)
    for (const file of readdirSync(env.CLIUX_CONFIG_DIR)) assert.doesNotMatch(readFileSync(join(env.CLIUX_CONFIG_DIR, file), 'utf8'), /made-up/)
  } finally {
    await forgetKey(name, place as 'windows', env)
    if (before === undefined) delete process.env.PSModulePath
    else process.env.PSModulePath = before
  }
  assert.equal(await keptKey(name, place as 'windows', env), null)
})
