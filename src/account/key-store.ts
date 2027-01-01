// SPDX-License-Identifier: Apache-2.0
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { configFolder } from '../cli/places.ts'
import { ELSEWHERE, ofWindows } from '../cli/programs.ts'
import type { Terminal } from '../cli/terminal.ts'
import { readSettings, writeSettings } from './files.ts'

/*
  Where the key of an account lies. The system's own place first: the keychain
  of macOS, the secret service of a Linux desktop, the data protection of
  Windows. A machine without one gets a file that only this person can read,
  and is told so.

  The key is handed to those programs on standard input. As an argument every
  other program on the machine could read it off the list of processes.
*/
export type Place = 'keychain' | 'secret-service' | 'windows' | 'file'

interface Store {
  save(name: string, key: string): Promise<boolean>
  read(name: string): Promise<string | null>
  remove(name: string): Promise<void>
}

const SERVICE = 'cliux'
/** Nothing that could end a quoted word in what the keychain is told. */
const PLAIN = /^[\w@.+-]{1,512}$/

/** Runs a program of the system without a shell. Null when it is not there, fails or takes too long. */
function told(program: string, args: string[], given = '', env = process.env): Promise<string | null> {
  return new Promise((done) => {
    const child = spawn(program, args, { cwd: ELSEWHERE, env, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    let said = ''
    const late = setTimeout(() => child.kill(), 10_000)
    child.stdout.on('data', (part) => (said += part))
    child.on('error', () => (clearTimeout(late), done(null)))
    child.on('close', (code) => (clearTimeout(late), done(code === 0 ? said : null)))
    child.stdin.on('error', () => {})
    child.stdin.end(given)
  })
}

const keychain: Store = {
  async save(name, key) {
    if (!PLAIN.test(name) || !PLAIN.test(key)) return false
    await told('/usr/bin/security', ['-i'], `add-generic-password -U -s "${SERVICE}" -a "${name}" -w "${key}"\n`)
    // `-i` ends well whatever happened, so what counts is what is there now.
    return (await this.read(name)) === key
  },
  read: async (name) => (await told('/usr/bin/security', ['find-generic-password', '-s', SERVICE, '-a', name, '-w']))?.trim() || null,
  remove: async (name) => void (await told('/usr/bin/security', ['delete-generic-password', '-s', SERVICE, '-a', name])),
}

const secretService: Store = {
  save: async (name, key) => (await told('secret-tool', ['store', '--label', `Cliux (${name})`, 'service', SERVICE, 'account', name], key)) !== null,
  read: async (name) => (await told('secret-tool', ['lookup', 'service', SERVICE, 'account', name]))?.trim() || null,
  remove: async (name) => void (await told('secret-tool', ['clear', 'service', SERVICE, 'account', name])),
}

const inFile = (path: string): Store => ({
  async save(name, key) {
    writeSettings(path, { ...(readSettings<Record<string, string>>(path) ?? {}), [name]: key })
    return true
  },
  read: async (name) => readSettings<Record<string, string>>(path)?.[name] ?? null,
  async remove(name) {
    const { [name]: _gone, ...others } = readSettings<Record<string, string>>(path) ?? {}
    writeSettings(path, others)
  },
})

const PROTECT = '[Console]::In.ReadToEnd().Trim() | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString'
const UNPROTECT = "[System.Net.NetworkCredential]::new('', ([Console]::In.ReadToEnd().Trim() | ConvertTo-SecureString)).Password"
/** A newer PowerShell somebody typed `cliux` in hands on where its own modules lie, and the one of Windows cannot load those. */
const withoutModules = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'psmodulepath'))
const powershell = (script: string, given: string) => told(ofWindows('WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script], given, withoutModules())
/** Windows keeps no secret of ours itself: it encrypts one for this person on this machine, and we keep that. */
const windows = (path: string): Store => {
  const file = inFile(path)
  return {
    async save(name, key) {
      const kept = (await powershell(PROTECT, key))?.trim()
      return kept ? file.save(name, kept) : false
    },
    async read(name) {
      const kept = await file.read(name)
      return kept ? (await powershell(UNPROTECT, kept))?.trim() || null : null
    },
    remove: file.remove,
  }
}

const storeAt = (place: Place, env: Terminal['env']): Store => {
  const folder = configFolder(env)
  if (place === 'keychain') return keychain
  if (place === 'secret-service') return secretService
  return place === 'windows' ? windows(join(folder, 'keys-windows.json')) : inFile(join(folder, 'keys.json'))
}

const OWN: Partial<Record<NodeJS.Platform, Place>> = { darwin: 'keychain', linux: 'secret-service', win32: 'windows' }

/** Keeps the key and says where. `CLIUX_KEY_STORE=file` leaves the system's own place alone. */
export async function keepKey(name: string, key: string, env: Terminal['env']): Promise<Place> {
  const own = env.CLIUX_KEY_STORE === 'file' ? undefined : OWN[process.platform]
  if (own && (await storeAt(own, env).save(name, key))) return own
  await storeAt('file', env).save(name, key)
  return 'file'
}
export const keptKey = (name: string, place: Place, env: Terminal['env']): Promise<string | null> => storeAt(place, env).read(name)
export const forgetKey = (name: string, place: Place, env: Terminal['env']): Promise<void> => storeAt(place, env).remove(name)
