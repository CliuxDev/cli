// SPDX-License-Identifier: Apache-2.0
import { Parser, type Node } from 'acorn'
import page from '../../contract/page.json' with { type: 'json' }
import type { Found } from '../commands/code-check.ts'
import { isModuleName, type CodeText } from './files.ts'

const GLOBALS = page.globals as Record<string, string[]>
const ELEMENT_NAME = new RegExp(page.elementName)

/** Keys that open an account. A page's code is read by everybody who opens the page. */
const SECRETS: ReadonlyArray<readonly [string, RegExp]> = [
  ['Stripe', /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/],
  ['Cliux', /\b(?:cxwh|ak)_[\w-]{20,}/],
  ['AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50,})/],
  ['Slack', /\bxox[abprs]-[\w-]{20,}/],
  ['OpenAI', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['private key', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
]

/*
  A page runs its code in a function of its own that is not async: `return` is
  allowed at the top and `await` is not. The parser lets every module wait at
  its top, so that is taken back here.
*/
const { get: parserSays } = Object.getOwnPropertyDescriptor(Parser.prototype, 'canAwait')!
const PageCode = Parser.extend((Base) => {
  const Read = class extends Base {}
  Object.defineProperty(Read.prototype, 'canAwait', {
    get(this: { inFunction: boolean }): boolean {
      return this.inFunction && parserSays!.call(this)
    },
  })
  return Read
})

type Said = { errors: Found[]; warnings: Found[] }

/**
 * Everything that is wrong with the code of one website, file by file.
 * `elements` is null where they are not known. `online` are the modules the
 * website will have, `prices.js`, when these files are about to be sent there.
 */
export function checkCode(files: readonly CodeText[], elements: Record<string, string[]> | null, online?: readonly string[]): Said {
  const said: Said = { errors: [], warnings: [] }
  const here = files.filter((one) => one.kind === 'public').map((one) => inside(one.file, 'public'))
  const names = { there: new Set((online ?? here).map(bare)), here: new Set(here.map(bare)) }
  for (const file of files) checkFile(file, names, elements, said)
  return said
}

/** The part of a path after the folder of its kind: 'code/public/prices.js' is 'prices.js'. */
const inside = (file: string, folder: string) => file.slice(file.indexOf(`${folder}/`) + folder.length + 1)
const bare = (name: string) => name.replace(/\.js$/, '')

function checkFile({ file, kind, code, bytes }: CodeText, modules: { there: ReadonlySet<string>; here: ReadonlySet<string> }, elements: Record<string, string[]> | null, said: Said): void {
  const at = (index: number) => {
    const before = code.slice(0, index)
    return { line: before.split('\n').length, column: index - before.lastIndexOf('\n') }
  }
  const add = (level: keyof Said, rule: string, index: number, facts: Found['facts'] = {}) => said[level].push({ rule, file, ...at(index), facts })

  if (bytes > page.fileBytes) add('errors', 'too_large', 0, { kb: Math.ceil(bytes / 1024), most: page.fileBytes / 1024 })
  if (kind === 'public' || kind === 'canvas') {
    const name = inside(file, kind).replace(kind === 'canvas' ? /\.canvas\.js$/i : /\.js$/i, '')
    if (!isModuleName(name)) add('errors', 'module_name', 0, { name })
  }
  for (const [whose, shape] of SECRETS) {
    const found = shape.exec(code)
    if (found) add('errors', 'secret', found.index, { whose })
  }

  let tree: Node
  try {
    tree = (kind === 'canvas' ? Parser : PageCode).parse(code, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true })
  } catch (error) {
    add('errors', 'syntax', (error as { pos?: number }).pos ?? 0, { why: (error as Error).message.replace(/ \(\d+:\d+\)$/, '') })
    return
  }
  if (kind === 'canvas') return

  const own = declared(tree)
  walk(tree, (node) => {
    if (/^(?:Import|ExportAll|ExportNamed)Declaration$/.test(node.type) && node.source) {
      const from = String(node.source.value)
      if (from.startsWith('backend/')) add('errors', 'import_backend', node.start, { from })
      else if (!from.startsWith('public/')) add('errors', 'import_unknown', node.start, { from })
      else {
        const name = bare(from.slice('public/'.length))
        if (!modules.there.has(name)) add('errors', modules.here.has(name) ? 'import_unsent' : 'import_missing', node.start, { from })
      }
    }
    if (node.type === 'MemberExpression' && !node.computed) {
      const whose = node.object
      const name = String(node.property.name)
      // `$w` is called and has nothing of its own, but what every function has.
      const has = whose.type !== 'Identifier' || own.has(whose.name!) ? null : whose.name === '$w' ? Object.getOwnPropertyNames(Function.prototype) : Object.hasOwn(GLOBALS, whose.name!) ? GLOBALS[whose.name!]! : null
      if (has && !has.includes(name)) {
        const instead = Object.keys(GLOBALS).find((other) => other !== whose.name && GLOBALS[other]!.includes(name))
        add('errors', 'unknown_call', node.start, { call: `${whose.name}.${name}`, ...(instead ? { instead: `${instead}.${name}` } : {}) })
      }
      const picked = own.has('$w') ? null : pickedBy(whose)
      if (picked && !(picked.startsWith('#') ? page.element : page.elements).includes(name)) add('errors', 'unknown_call', node.property.start, { call: `$w('${picked}').${name}` })
    }
    const picked = own.has('$w') ? null : pickedBy(node)
    if (picked === null) return
    if (!picked.startsWith('#')) {
      if (!page.kinds.includes(picked)) add('errors', 'unknown_kind', node.start, { kind: picked, kinds: page.kinds.join(', ') })
    } else if (elements) {
      const known = kind === 'page' ? elements[inside(file, 'pages')] : Object.values(elements).flat()
      // An element without a name of its own can be called by its id, which is not on the list.
      if (known && ELEMENT_NAME.test(picked.slice(1)) && !known.includes(picked.slice(1))) add('warnings', 'unknown_element', node.start, { element: picked })
    }
  })
}

/** Acorn's nodes, as loosely as a walk needs them. */
interface Loose {
  type: string
  start: number
  name?: string
  computed?: boolean
  value?: unknown
  source: Loose | null
  object: Loose
  property: Loose
  callee: Loose
  arguments: Loose[]
}

/** What `$w('…')` was asked for, when it is written there as a plain text. */
function pickedBy(node: Loose): string | null {
  if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier' || node.callee.name !== '$w') return null
  const [first] = node.arguments
  return first?.type === 'Literal' && typeof first.value === 'string' ? first.value : null
}

function walk(tree: Node, visit: (node: Loose) => void): void {
  const todo: unknown[] = [tree]
  while (todo.length) {
    const one = todo.pop()
    if (Array.isArray(one)) todo.push(...one.toReversed())
    else if (one && typeof one === 'object' && typeof (one as Loose).type === 'string') {
      visit(one as Loose)
      todo.push(...Object.values(one).toReversed())
    }
  }
}

/** Names the file gives a meaning of its own, so `$page` in it may be something else. */
function declared(tree: Node): Set<string> {
  const names = new Set<string>()
  walk(tree, (node) => {
    const own = node as unknown as { id?: Loose; params?: Loose[]; local?: Loose }
    for (const one of [node.type === 'VariableDeclarator' || /Function|Class/.test(node.type) ? own.id : undefined, own.local, ...(own.params ?? [])]) if (one?.type === 'Identifier') names.add(one.name!)
  })
  return names
}
