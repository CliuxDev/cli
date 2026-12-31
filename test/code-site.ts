// SPDX-License-Identifier: Apache-2.0
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { OnlineFile } from '../src/api/types.ts'
import { revOf } from '../src/code/copy.ts'
import { computer, KEY, yes } from './computer.ts'
import type { Answers } from './fake-cliux.ts'
import { cliux, emptyFolder } from './helper.ts'

/*
  A website whose code can be read, sent and changed in a panel, deciding as
  Cliux does: a push names the stamp of each file, and all of it goes or none.
*/
interface Held {
  id: string
  kind: OnlineFile['kind']
  name: string
  address: string | null
  code: string | null
  by: string | null
  from: string | null
  sent: OnlineFile['sent']
}
const NOW = new Date(Date.now() - 2000).toISOString()
const stampOf = ({ code, sent }: Held) => createHash('sha256').update(JSON.stringify([code, sent?.rev ?? null, sent?.commit ?? null])).digest('hex').slice(0, 32)

export function website(id: string, files: Array<Pick<Held, 'id' | 'kind' | 'name'> & Partial<Held>>, site = { id: 's1', name: 'Bakery' }) {
  const held: Held[] = files.map((one) => ({ address: null, code: null, by: null, from: null, sent: null, ...one }))
  let made = 0
  const find = (key: string) => held.find((one) => one.id === key || one.name === key)!
  const it = {
    held,
    pushes: [] as any[],
    /** Runs once, right before the next push is looked at. */
    before: null as (() => void) | null,
    says: (key: string) => find(key)?.code ?? null,
    commitOf: (key: string) => find(key)?.sent?.commit ?? null,
    panel(key: string, code: string) {
      Object.assign(find(key), { code, by: 'Can', from: 'panel' })
    },
    remove: (key: string) => void held.splice(held.indexOf(find(key)), 1),
    answers: {
      [`GET /sites/${site.id}/websites/${id}/code`]: () => ({ data: { site, website: { id, name: 'Main' }, files: held.map(({ by, from, ...one }) => ({ ...one, rev: one.code === null ? null : revOf(one.code), stamp: stampOf({ by, from, ...one }), changed: one.code === null ? null : { at: NOW, by, from } })) } }),
      [`GET /sites/${site.id}/websites/${id}/code/elements`]: () => ({ data: { pages: held.filter(({ kind }) => kind === 'page').map((one) => ({ id: one.id, names: ['title'] })) } }),
      [`POST /sites/${site.id}/websites/${id}/code`]: ({ body }) => {
        it.before?.()
        it.before = null
        it.pushes.push(body)
        const moved = [...body.files, ...body.remove].filter((one: any) => !find(one.id) || stampOf(find(one.id)) !== one.stamp)
        if (moved.length || body.add.some((one: any) => find(one.name))) return { status: 409, error: { code: 'changed_online', data: { files: [] } } }
        for (const { id: key, code, commit } of body.files) Object.assign(find(key), { code, by: 'Ada', from: 'cli', sent: { rev: revOf(code), commit: commit ?? (find(key).sent?.rev === revOf(code) ? find(key).sent!.commit : null), at: NOW } })
        for (const { kind, name, code, commit } of body.add) held.push({ id: `module:new${(made += 1)}`, kind, name, address: null, code, by: 'Ada', from: 'cli', sent: { rev: revOf(code), commit, at: NOW } })
        for (const { id: key } of body.remove) it.remove(key)
        return { data: { files: [...body.files.map((one: any) => find(one.id)), ...body.add.map((one: any) => find(one.name))].map((one: Held) => ({ id: one.id, name: one.kind === 'public' || one.kind === 'canvas' ? `${one.kind}/${one.name}` : one.name, rev: revOf(one.code!) })) } }
      },
    } as Answers,
  }
  return it
}

export function git(folder: string, ...typed: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', ['-C', folder, '-c', 'user.name=Ada', '-c', 'user.email=ada@example.com', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-c', 'core.hooksPath=/dev/null', ...typed], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`git ${typed.join(' ')}: ${stderr}`)
  return stdout.trim()
}

/** A signed-in computer whose folder is linked to the website, inside a repository. */
export async function linked(site: ReturnType<typeof website>, more: Answers = {}) {
  const it = await computer({ ...site.answers, 'GET /sites': () => ({ data: { sites: [{ id: 's1', name: 'Bakery', agency: null, canWrite: true, websites: [{ id: 'w1', name: 'Main', address: null, published: true }] }], next: null } }), ...more })
  await it.signIn(yes)
  const cwd = join(emptyFolder(), 'site')
  mkdirSync(cwd)
  git(cwd, 'init', '-q')
  const at = folderAt(cwd, it.env)
  const { exit, out } = await at.run('link', '--site', 'Bakery', '--json')
  if (exit !== 0) throw new Error(out)
  return { ...it, ...at }
}

export function folderAt(cwd: string, env: Record<string, string>) {
  const run = (...typed: string[]) => cliux(typed, { env, cwd })
  const at = (path: string) => join(cwd, path)
  return {
    cwd,
    env,
    run,
    ask: async (...typed: string[]) => (await run(...typed, '--json')).json,
    read: (path: string) => (existsSync(at(path)) ? readFileSync(at(path), 'utf8') : null),
    write(path: string, text: string) {
      mkdirSync(dirname(at(path)), { recursive: true })
      writeFileSync(at(path), text)
    },
    remove: (path: string) => rmSync(at(path)),
    commit(message = 'work') {
      git(cwd, 'add', '-A')
      git(cwd, 'commit', '-q', '--allow-empty', '-m', message)
      return git(cwd, 'rev-parse', 'HEAD')
    },
    /** The same repository somewhere else, at a commit: a colleague's, or a build's, which has only the key it was given. */
    clone(commit: string | null, who: 'build' | 'colleague' = 'build', depth?: number) {
      const to = join(emptyFolder(), 'clone')
      git(cwd, 'clone', '-q', ...(depth ? [`--depth=${depth}`] : []), `file://${cwd}`, to)
      if (commit) git(to, 'checkout', '-q', commit)
      const { CLIUX_SERVER } = env
      return folderAt(to, who === 'build' ? { CLIUX_CONFIG_DIR: emptyFolder(), CLIUX_KEY_STORE: 'file', CLIUX_SERVER: CLIUX_SERVER!, CLIUX_SERVER_TOKEN: KEY, CI: '1', LANG: 'en_US.UTF-8' } : env)
    },
  }
}
