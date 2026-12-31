// SPDX-License-Identifier: Apache-2.0
import { spawn } from 'node:child_process'
import { dirname } from 'node:path'
import { revOf } from './copy.ts'

/**
 * What the Git repository around a folder can prove about two commits. It is
 * only asked, never changed, and what it cannot prove is said as that: a copy
 * with part of the history answers `unknown` where a full one answers `no`.
 */
export interface Git {
  head: string
  shallow: boolean
  /** Whether what is checked out holds this commit: it is that one, or came after it. */
  holds(commit: string): Promise<'yes' | 'no' | 'unknown'>
  /** Whether what is checked out is what came before this commit. */
  isBefore(commit: string): Promise<boolean>
  /** Whether a commit that is part of what is checked out, and was made at that moment or later, changed this file so; `before` is what it said until then. */
  changedSince(moment: string, path: string, so: (now: string, before: string | null) => boolean): Promise<boolean>
  /** The texts of files of the folder as a commit has them, by their paths; null for one it has not. */
  texts(commit: string, paths: readonly string[]): Promise<Array<string | null>>
  /** Of these paths, those whose text here is the one in the commit that is checked out. */
  committed(files: ReadonlyArray<{ path: string; rev: string }>): Promise<Set<string>>
}

const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

/** Null outside a repository, without a commit, and where there is no Git. */
export async function gitAt(folder: string): Promise<Git | null> {
  const git = (args: string[], given = '') => told(['-C', folder, ...args], given)
  const about = await git(['rev-parse', '--is-shallow-repository', 'HEAD'])
  const [shallow, head] = about.said.toString('utf8').trim().split('\n')
  if (about.code !== 0 || !head || !COMMIT.test(head)) return null
  // A website's files were mostly sent together, so the same two commits are asked about again and again.
  const known = new Map<string, Promise<number | null>>()
  const isIn = (one: string, other: string) => {
    const asked = `${one} ${other}`
    if (!known.has(asked)) known.set(asked, git(['merge-base', '--is-ancestor', one, other]).then(({ code }) => code))
    return known.get(asked)!
  }
  const texts: Git['texts'] = async (commit, paths) => (COMMIT.test(commit) && paths.length ? batch((await git(['cat-file', '--batch'], paths.map((path) => `${commit}:./${path}\n`).join(''))).said, paths.length) : paths.map(() => null))
  return {
    head,
    shallow: shallow === 'true',
    texts,
    async holds(commit) {
      if (!COMMIT.test(commit)) return 'unknown'
      const code = await isIn(commit, head)
      return code === 0 ? 'yes' : code === 1 && shallow !== 'true' ? 'no' : 'unknown'
    },
    async changedSince(moment, path, so) {
      const from = Math.floor(Date.parse(moment) / 1000)
      const { said } = await git(['log', '-n', '100', '--format=%H %ct', head, '--', path])
      const commits = said.toString('utf8').trim().split('\n').map((line) => line.split(' '))
      const textAt = async (at: number) => (commits[at]?.[0] ? (await texts(commits[at][0], [path]))[0]! : null)
      for (let at = 0; at < commits.length; at += 1) {
        if (!(Number(commits[at]![1]) >= from)) continue
        const now = await textAt(at)
        if (now !== null && so(now, await textAt(at + 1))) return true
      }
      return false
    },
    isBefore: async (commit) => COMMIT.test(commit) && commit !== head && (await isIn(head, commit)) === 0,
    async committed(files) {
      const kept = await texts(head, files.map(({ path }) => path))
      return new Set(files.filter(({ rev }, at) => kept[at] != null && revOf(kept[at]) === rev).map(({ path }) => path))
    },
  }
}

/** `<id> blob <size>`, the bytes, a new line, for each name that was asked; `<name> missing` for one that is not there. */
function batch(said: Buffer, count: number): Array<string | null> {
  let at = 0
  return Array.from({ length: count }, () => {
    const end = said.indexOf(10, at)
    if (end < 0) return null
    const [, bytes] = / blob (\d+)$/.exec(said.subarray(at, end).toString('utf8')) ?? []
    at = end + 1
    if (!bytes) return null
    const text = said.subarray(at, at + Number(bytes)).toString('utf8')
    at += Number(bytes) + 1
    return text
  })
}

function told(args: string[], given: string): Promise<{ code: number | null; said: Buffer }> {
  return new Promise((done) => {
    // Windows looks for a program in the folder it is started from first, and that must not be somebody's project.
    const child = spawn('git', args, { cwd: dirname(process.execPath), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' } })
    const parts: Buffer[] = []
    child.stdout.on('data', (part: Buffer) => parts.push(part))
    child.on('error', () => done({ code: null, said: Buffer.alloc(0) }))
    child.on('close', (code) => done({ code, said: Buffer.concat(parts) }))
    child.stdin.on('error', () => {})
    child.stdin.end(given)
  })
}
