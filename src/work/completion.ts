// SPDX-License-Identifier: Apache-2.0
import type * as z from 'zod'
import { raw, type Said } from '../cli/blocks.ts'
import { flagsOf } from '../cli/input.ts'
import { meaningOf, summaryOf } from '../cli/help.ts'
import type { output as Output } from '../commands/completion.ts'
import { COMMANDS } from '../commands/index.ts'
import { takesProfile, type Context } from '../registry.ts'
import type { Words } from '../words/index.ts'

type Written = z.infer<typeof Output>
type Choice = { word: string; about: string }

/** What can follow each run of words: '' for the start, 'plugins', 'plugins check'. */
function choices(words: Words): Map<string, Choice[]> {
  const after = new Map<string, Choice[]>()
  const add = (path: string, choice: Choice) => {
    const there = after.get(path) ?? []
    if (!there.some((one) => one.word === choice.word)) after.set(path, [...there, choice])
  }
  for (const one of COMMANDS) {
    const parts = one.name.split(' ')
    parts.forEach((word, i) => add(parts.slice(0, i).join(' '), { word, about: i === parts.length - 1 ? summaryOf(one, words) : '' }))
    for (const flag of flagsOf(one)) {
      if (!flag.place) add(one.name, { word: `--${flag.name}`, about: meaningOf(one, flag, words) })
      else for (const word of flag.choices ?? []) add(one.name, { word, about: '' })
    }
    for (const word of [...(takesProfile(one) ? (['profile'] as const) : []), 'help', 'json', 'lang'] as const) add(one.name, { word: `--${word}`, about: words.help.shared[word] })
  }
  return after
}

const quoted = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`

const SCRIPTS: Record<Written['shell'], (after: Map<string, Choice[]>) => string> = {
  // The words typed so far without flags are looked up; a folder is offered where nothing is known.
  bash: (after) => `# cliux completion for bash
_cliux() {
  local cur="\${COMP_WORDS[COMP_CWORD]}" path="" word i
  for ((i = 1; i < COMP_CWORD; i++)); do
    word="\${COMP_WORDS[i]}"
    [[ "$word" == -* ]] || path="\${path:+$path }$word"
  done
  local list=""
  while :; do
    case "$path" in
${[...after].map(([path, list]) => `      ${quoted(path)}) list=${quoted(list.map((one) => one.word).join(' '))}; break ;;`).join('\n')}
    esac
    [[ "$path" == *" "* ]] || break
    path="\${path% *}"
  done
  COMPREPLY=($(compgen -W "$list" -- "$cur"))
  [[ \${#COMPREPLY[@]} -gt 0 ]] || COMPREPLY=($(compgen -f -- "$cur"))
}
complete -o filenames -F _cliux cliux
`,
  zsh: (after) => `#compdef cliux
# cliux completion for zsh
_cliux() {
  local path_="" word
  local -a list
  for word in "\${(@)words[2,CURRENT-1]}"; do
    [[ "$word" == -* ]] || path_="\${path_:+$path_ }$word"
  done
  while :; do
    case "$path_" in
${[...after].map(([path, list]) => `      ${quoted(path)}) list=(${list.map((one) => quoted(one.about ? `${one.word}:${one.about}` : one.word)).join(' ')}); break ;;`).join('\n')}
    esac
    [[ "$path_" == *" "* ]] || break
    path_="\${path_% *}"
  done
  _describe 'cliux' list || _files
}
if [[ "$funcstack[1]" == "_cliux" ]]; then _cliux "$@"; else compdef _cliux cliux; fi
`,
  fish: (after) => `# cliux completion for fish
function __cliux_at
  set -l path
  for word in (commandline -opc)[2..-1]
    string match -q -- '-*' $word; or set -a path $word
  end
  test "$path" = "$argv[1]"
end
function __cliux_under
  set -l path
  for word in (commandline -opc)[2..-1]
    string match -q -- '-*' $word; or set -a path $word
  end
  string match -q -- "$argv[1]*" "$path"
end
${[...after]
  .flatMap(([path, list]) =>
    list.map((one) =>
      one.word.startsWith('--')
        ? `complete -c cliux -n ${quoted(`__cliux_under ${JSON.stringify(path)}`)} -l ${one.word.slice(2)} -d ${quoted(one.about)}`
        : `complete -c cliux -f -n ${quoted(`__cliux_at ${JSON.stringify(path)}`)} -a ${quoted(one.word)} -d ${quoted(one.about)}`
    )
  )
  .join('\n')}
`,
}

export const run = async ({ shell }: { shell: Written['shell'] }, { words }: Context): Promise<Written> => ({ shell, script: SCRIPTS[shell](choices(words)) })
export const show = ({ script }: Written): Said => [raw(script)]
