// SPDX-License-Identifier: Apache-2.0
/*
  The lines above a post, between two lines of three dashes. They are the plain
  part of YAML that people write there: a name, a colon and one text, or a list
  of texts. Whatever is more than that is refused with its line, and never read
  as something it does not say.
*/
export type Head = Record<string, string | string[] | null>
/** What is wrong with a file, by a name `words` has a sentence for. */
export class Wrong extends Error {
  readonly rule: string
  readonly line: number | null
  readonly facts: Record<string, string | number>
  constructor(rule: string, line: number | null = null, facts: Record<string, string | number> = {}) {
    super(rule)
    this.rule = rule
    this.line = line
    this.facts = facts
  }
}

const NAMED = /^([A-Za-z_][\w-]*):(?:[ \t]+(.*))?$/
const NOTHING = new Set(['', '~', 'null'])
/** A text that reads the same with nothing around it, for us and for every other program that reads such lines. */
const isPlain = (text: string) => /^[\p{L}\p{N}/(][^\n]*$/u.test(text) && !/: |:$| #|[\s]$|["\\]/.test(text) && !/^(?:null|true|false|yes|no|on|off|[-+.\d][\d.,eE+_-]*|\d{4}-\d\d-\d\d.*)$/i.test(text)
const written = (text: string) => (isPlain(text) ? text : JSON.stringify(text))

export function headText(head: Head): string {
  const lines = Object.entries(head).map(([name, value]) => (value === null ? `${name}:` : `${name}: ${Array.isArray(value) ? `[${value.map((one) => (isPlain(one) && !/[,[\]{}]/.test(one) ? one : JSON.stringify(one))).join(', ')}]` : written(value)}`))
  return `---\n${lines.join('\n')}\n---\n`
}

/** The lines above and the text below them. */
export function headOf(file: string): { head: Head; lineOf: ReadonlyMap<string, number>; body: string } {
  const lines = file.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n')
  if (lines[0]?.trimEnd() !== '---') throw new Wrong('no_head', 1)
  const end = lines.findIndex((line, at) => at > 0 && line.trimEnd() === '---')
  if (end < 0) throw new Wrong('head_open', 1)
  const head: Head = {}
  const lineOf = new Map<string, number>()
  for (let at = 1; at < end; at += 1) {
    const line = lines[at]!.trimEnd()
    if (!line || line.trimStart().startsWith('#')) continue
    const [, name, said = ''] = NAMED.exec(line) ?? []
    if (!name) throw new Wrong('head_line', at + 1)
    if (lineOf.has(name)) throw new Wrong('head_twice', at + 1, { name })
    lineOf.set(name, at + 1)
    const under: string[] = []
    while (NOTHING.has(said) && at + 1 < end && /^\s*- /.test(lines[at + 1]!)) under.push(textOf(lines[(at += 1)]!.replace(/^\s*- /, ''), at + 1) ?? '')
    head[name] = under.length ? under : said.startsWith('[') ? listOf(said, at + 1) : textOf(said, at + 1)
  }
  return { head, lineOf, body: lines.slice(end + 1).join('\n').trim() }
}

function textOf(said: string, line: number): string | null {
  const text = said.trim()
  if (NOTHING.has(text)) return null
  if (text.startsWith('"')) {
    const [whole] = /^"(?:[^"\\]|\\.)*"/.exec(text) ?? []
    if (!whole || !isOver(text.slice(whole.length))) throw new Wrong('head_quotes', line)
    try {
      return JSON.parse(whole) as string
    } catch {
      throw new Wrong('head_quotes', line)
    }
  }
  if (text.startsWith("'")) {
    const [whole] = /^'(?:[^']|'')*'/.exec(text) ?? []
    if (!whole || !isOver(text.slice(whole.length))) throw new Wrong('head_quotes', line)
    return whole.slice(1, -1).replaceAll("''", "'")
  }
  // Several lines, a set, a name for another place: more than one text.
  if (/^[|>{&*!%@`]/.test(text)) throw new Wrong('head_value', line)
  return text.replace(/\s+#.*$/, '')
}
const isOver = (rest: string) => /^\s*(?:#.*)?$/.test(rest)

function listOf(said: string, line: number): string[] {
  const list: string[] = []
  let rest = said.slice(1).trimStart()
  for (;;) {
    if (rest.startsWith(']')) break
    const [one] = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,\]"'[{][^,\]]*)/.exec(rest) ?? []
    if (!one) throw new Wrong('head_list', line)
    const text = textOf(one, line)
    if (text !== null) list.push(text)
    rest = rest.slice(one.length).trimStart()
    if (rest.startsWith(',')) rest = rest.slice(1).trimStart()
    else if (!rest.startsWith(']')) throw new Wrong('head_list', line)
  }
  if (!isOver(rest.slice(1))) throw new Wrong('head_list', line)
  return list
}
