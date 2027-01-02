// SPDX-License-Identifier: Apache-2.0
//
// Checks the folder of a Cliux plugin the way the upload does, and packs it.
//
//   node check-plugin.mjs <folder>                        look, and say what is wrong
//   node check-plugin.mjs <folder> --zip <file.zip>       and pack it when nothing is
//   node check-plugin.mjs <folder> --slug <id>            the id the plugin has on Cliux
//   node check-plugin.mjs <folder> --after <1.2.3>        the last version uploaded
//   node check-plugin.mjs <folder> --json                 the answer for a program
//
// Node 18 or later and nothing else. It reads the folder you name and the rules
// beside this file, opens no connection, runs nothing it finds, and writes only
// the zip you ask for.
//
// It ends with 0 when the upload would take the plugin, 1 when it would not,
// and 2 when it could not look.
import { lstatSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'
import { deflateRawSync } from 'node:zlib'

const RULES = fileURLToPath(new URL('plugin-rules.json', import.meta.url))
const { platform, manifest: SCHEMA } = rules()
const { limits, sdk } = platform
const MIB = 1024 * 1024
/** So many of one kind are listed. */
const MOST_SAID = 200

function rules() {
  try { return JSON.parse(readFileSync(RULES, 'utf8')) } catch {
    console.error('plugin-rules.json is not beside this program. Install the skill again, with its whole folder.')
    process.exit(2)
  }
}

const kindOf = (path) => (path.includes('.') ? path.slice(path.lastIndexOf('.') + 1).toLowerCase() : '')
const list = (items) => items.join(', ')
const some = (items) => (items.length > 20 ? `${list(items.slice(0, 20))} and ${items.length - 20} more` : list(items))

// ── manifest.json ────────────────────────────────────────────────────────────

/** Fields whose outer spaces do not count. */
const TRIMMED = new Set(['name', 'label', 'help', 'title', 'purpose'])
const typeOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value)

/** Walks a value along the schema and calls `say(where, what)` for each thing that does not fit. */
function fit(value, schema, where, say) {
  const at = where || 'manifest.json'
  if (schema.oneOf) {
    const options = schema.oneOf.map((one) => one.properties.type.const)
    if (typeOf(value) !== 'object') return say(at, 'must be an object')
    const chosen = schema.oneOf[options.indexOf(value.type)]
    return chosen ? fit(value, chosen, where, say) : say(`${at}.type`, `must be one of ${list(options)}`)
  }
  if ('const' in schema && value !== schema.const) return say(at, `must be ${JSON.stringify(schema.const)}`)
  if (schema.enum && !schema.enum.includes(value)) return say(at, `must be one of ${list(schema.enum)}`)
  const type = typeOf(value)
  const wanted = schema.type === 'integer' ? 'number' : schema.type
  if (wanted && type !== wanted) return say(at, `must be ${/^[aeiou]/.test(schema.type) ? 'an' : 'a'} ${schema.type}`)

  if (type === 'string') {
    const length = (TRIMMED.has(where.split('.').pop()) ? value.trim() : value).length
    if (length < (schema.minLength ?? 0)) say(at, `is shorter than ${schema.minLength}`)
    if (length > (schema.maxLength ?? Infinity)) say(at, `is longer than ${schema.maxLength}`)
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) say(at, shapeOf(where, schema.pattern))
  }
  if (type === 'number') {
    if (schema.type === 'integer' && !Number.isInteger(value)) say(at, 'must be a whole number')
    if (value < (schema.minimum ?? -Infinity)) say(at, `is under ${schema.minimum}`)
    if (value > (schema.maximum ?? Infinity)) say(at, `is over ${schema.maximum}`)
    if ('exclusiveMinimum' in schema && value <= schema.exclusiveMinimum) say(at, `must be over ${schema.exclusiveMinimum}`)
  }
  if (type === 'array') {
    if (value.length < (schema.minItems ?? 0)) say(at, `needs at least ${schema.minItems}`)
    if (value.length > (schema.maxItems ?? Infinity)) say(at, `takes at most ${schema.maxItems}`)
    value.forEach((item, i) => fit(item, schema.items ?? {}, `${where}.${i}`, say))
  }
  if (type === 'object') {
    const inside = where ? `${where}.` : ''
    for (const key of schema.required ?? []) if (!(key in value)) say(`${inside}${key}`, 'is missing')
    for (const [key, item] of Object.entries(value)) {
      if (Object.hasOwn(schema.properties ?? {}, key)) fit(item, schema.properties[key], `${inside}${key}`, say)
      else if (schema.additionalProperties === false) say(`${inside}${key}`, 'is no field Cliux knows')
    }
  }
}

function shapeOf(where, pattern) {
  if (where === 'slug') return 'must be 3 to 48 small letters, digits and single hyphens'
  if (where === 'version') return 'must be three plain numbers, like 1.0.0'
  if (where.endsWith('.key')) return 'must start with a letter and hold letters, digits and _, 40 at most'
  if (where.endsWith('.default')) return 'must be a colour like #1a2b3c'
  if (where.startsWith('locales')) return 'must be a language like en or pt-BR'
  return `does not fit ${pattern}`
}

/** What is wrong with a path inside the bundle, or null. */
function pathProblem(path) {
  if (!path) return 'is empty'
  if (path.length > limits.pathLength) return `is longer than ${limits.pathLength} letters`
  if (path.normalize('NFC') !== path) return 'spells a letter in two parts (not Unicode NFC)'
  if (path.includes('\\')) return 'has a backslash'
  if (path.startsWith('/')) return 'starts with /'
  const parts = path.split('/')
  if (parts.length > limits.pathDepth) return `lies deeper than ${limits.pathDepth} folders`
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return 'has an empty part, "." or ".."'
  const odd = path.match(/[^A-Za-z0-9._\-@+~()/\u00C0-\uFFFF]/)
  return odd ? `has a letter that is not taken (${JSON.stringify(odd[0])})` : null
}

const PRIVATE_ENDS = ['localhost', 'local', 'internal', 'test', 'invalid', 'example', 'lan', 'home', 'corp']

function hostProblem(host) {
  const labels = host.split('.')
  const plain = labels.length > 1 && host.length >= 4 && host.length <= 253 && labels.every((l) => /^[a-z0-9-]{1,63}$/.test(l) && !l.startsWith('-') && !l.endsWith('-')) && /^[a-z]{2,63}$/.test(labels.at(-1))
  if (!plain) return `"${host}" is no plain host name. Write api.example.org: no https://, port, path, star or number`
  if (PRIVATE_ENDS.includes(labels.at(-1))) return `"${host}" is not on the public internet`
  if (platform.platformHosts.some((own) => host === own || host.endsWith(`.${own}`))) return `"${host}" belongs to Cliux or to a site on it`
  return null
}

const twice = (items) => items.find((item, i) => items.indexOf(item) !== i)
const httpsAddress = (text) => {
  try {
    const url = new URL(text.trim())
    return url.protocol === 'https:' && !url.username && !url.password && !/[\s\\]/.test(text.trim())
  } catch { return false }
}

/** The rules a schema cannot say. */
function agrees(m, say) {
  if (platform.reservedSlugs.includes(m.slug)) say('slug', 'is a name Cliux keeps for itself')
  const { widget, consolePage } = m.surfaces
  if (!widget && !consolePage) say('surfaces', 'names neither a widget nor a consolePage')
  for (const [where, surface] of [['surfaces.widget.entry', widget], ['surfaces.consolePage.entry', consolePage]]) {
    if (!surface) continue
    const problem = pathProblem(surface.entry)
    if (problem) say(where, `the path ${problem}`)
    else if (kindOf(surface.entry) !== 'html') say(where, 'must be an .html file')
  }
  if (widget?.minSize && (widget.minSize.width > widget.defaultSize.width || widget.minSize.height > widget.defaultSize.height)) say('surfaces.widget.minSize', 'is larger than defaultSize')
  for (const [where, fields] of settingsOf(m)) {
    const again = twice(fields.map((f) => f.key))
    if (again) say(where, `has the key "${again}" twice`)
    for (const f of fields) {
      if (f.type === 'number' && f.min > f.max) say(`${where}.${f.key}.min`, 'is over max')
      if (f.type === 'select' && f.default !== undefined && !f.options.some((o) => o.value === f.default)) say(`${where}.${f.key}.default`, 'is none of the options')
    }
  }
  if (twice(m.permissions ?? [])) say('permissions', `has "${twice(m.permissions)}" twice`)
  for (const [use, hosts] of Object.entries(m.network ?? {})) {
    for (const host of hosts) if (hostProblem(host)) say(`network.${use}`, hostProblem(host))
    if (twice(hosts)) say(`network.${use}`, `has "${twice(hosts)}" twice`)
  }
}

const settingsOf = (m) => [['surfaces.widget.settings', m.surfaces.widget?.settings ?? []], ['installationSettings', m.installationSettings ?? []]]

// ── HTML and scripts ─────────────────────────────────────────────────────────

// A file somebody else made can be built to keep a search busy for hours. So
// each search below goes through a text once and never starts again from behind.

/** Every tag of a page: its name and the text of its attributes. Comments count too, as they do at the upload. */
function tagsOf(html) {
  const out = []
  for (let from = html.indexOf('<'); from >= 0; ) {
    const name = /^[a-z][\w-]*/i.exec(html.slice(from + 1, from + 40))?.[0]
    const next = name && html[from + 1 + name.length]
    if (!next || !/[\s/>]/.test(next)) { from = html.indexOf('<', from + 1); continue }
    const end = html.indexOf('>', from)
    if (end < 0) break
    out.push({ name: name.toLowerCase(), attributes: html.slice(from + 1 + name.length, end) })
    from = html.indexOf('<', end)
  }
  return out
}

const attribute = (text, name) => new RegExp(`(?:^|[\\s"'/])${name}\\s*=\\s*["']?([^"'\\s>]+)`, 'i').exec(text)?.[1]

/** Where a sign stands next, small or capital. Not by way of toLowerCase(): the Turkish letter İ becomes two there, and every place behind it moves. */
function nextOf(sign, text, from) {
  sign.lastIndex = from
  return sign.exec(text)?.index ?? -1
}

/** The scripts of a page: where each comes from, or what stands between its tags. */
function scriptsOf(html) {
  const out = []
  for (let from = nextOf(/<script(?![\w-])/gi, html, 0); from >= 0; ) {
    const end = html.indexOf('>', from)
    if (end < 0) break
    const attributes = html.slice(from + 7, end)
    const close = nextOf(scriptEnd(), html, end)
    // A script that is never closed runs nothing, and what stands behind it is its text.
    if (close < 0) break
    const type = attribute(attributes, 'type')?.toLowerCase()
    out.push({
      src: attribute(attributes, 'src'),
      module: type === 'module',
      runs: !type || /^(?:module|importmap)$|(?:java|ecma)script$/.test(type),
      when: /(?:^|\s)async(?:[\s=/]|$)/i.test(attributes) ? 'any time' : type === 'module' || /(?:^|\s)defer(?:[\s=/]|$)/i.test(attributes) ? 'at the end' : 'at once',
      body: html.slice(end + 1, close).trim(),
    })
    from = nextOf(/<script(?![\w-])/gi, html, close)
  }
  return out
}

const TAG_NAME = /[a-z][^\t\n\f\r />]*/iy
const ATTRIBUTE = /[\t\n\f\r /]*(?:(>)|([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*(=)[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'>][^\t\n\f\r >]*))?)?)/y
/** Where the text of a script ends. New for each search: a search remembers its place, and matchAll() begins there. */
const scriptEnd = () => /<\/script(?=[\t\n\f\r />])/gi

/**
 * Every place of a page that reads as a tag, wherever it stands: in a comment,
 * in an attribute, in the text of another tag. Whether a browser comes by there
 * depends on all that stands before it, and a page can be written to make that
 * hard to tell. So nothing is skipped, and each tag is read as a browser reads
 * it. Null when tags stand in tags over and over, which no page needs.
 */
function marksOf(html) {
  const out = []
  let left = 8 * html.length + 100_000
  for (const { index: at } of html.matchAll(/</g)) {
    TAG_NAME.lastIndex = at + 1
    const name = TAG_NAME.exec(html)?.[0]
    if (!name) continue
    const attributes = new Map()
    let end = at + 1 + name.length
    let closed = false
    while (!closed) {
      ATTRIBUTE.lastIndex = end
      const one = ATTRIBUTE.exec(html)
      if (!one) { end = html.length; break }
      end = ATTRIBUTE.lastIndex
      if (one[1]) closed = true
      // A quote that is never closed takes the rest of the page with it, and the tag is none.
      else if (one[3] && /["']/.test(html[end] ?? '') && one[4] === undefined && one[5] === undefined && one[6] === undefined) { end = html.length; break }
      else if (!attributes.has(one[2].toLowerCase())) attributes.set(one[2].toLowerCase(), spelledOut(one[4] ?? one[5] ?? one[6] ?? ''))
    }
    left -= end - at
    if (left < 0) return null
    if (closed) out.push({ name: name.toLowerCase(), attributes, end })
  }
  return out
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', sol: '/', bsol: '\\', period: '.', Tab: '\t', NewLine: '\n', lpar: '(', rpar: ')', num: '#', quest: '?', equals: '=', semi: ';', comma: ',', lowbar: '_', nbsp: '\u00a0' }

/** A value with its &#58; and &colon; written out. */
const spelledOut = (value) => value.includes('&')
  ? value.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));?/gi, (all, hex, digits, name) => {
    if (name) return Object.hasOwn(NAMED, name) ? NAMED[name] : all
    const code = hex ? parseInt(hex, 16) : Number(digits)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\ufffd'
  })
  : value

/** An address as a browser goes by it: no blanks around it, no line breaks in it, and \ for /. */
const asGoneTo = (address) => address.replace(/[\t\n\r]/g, '').replace(/^[\0- ]+|[\0- ]+$/g, '').replaceAll('\\', '/')

/** Attributes that hold words and never an address. */
const WORDS = /^(?:title|alt|label|placeholder|value|content|summary|aria-.*|data-.*)$/

/** The types a browser runs. Any other makes the text of a script plain data. */
const SCRIPT_TYPES = new Set([
  '', 'module', 'importmap', 'speculationrules', 'text/jscript', 'text/livescript',
  ...[0, 1, 2, 3, 4, 5].map((version) => `text/javascript1.${version}`),
  ...['java', 'ecma'].flatMap((language) => ['text/', 'text/x-', 'application/', 'application/x-'].map((kind) => `${kind}${language}script`)),
])

/** What a browser may run or load out of a page, wherever in it that stands. */
function runningIn(html) {
  const marks = marksOf(html)
  if (!marks) return null
  const ends = [...html.matchAll(scriptEnd())].map((end) => end.index)
  const found = { inline: false, sources: [], handler: false, javascript: false, refresh: false, frame: false }
  // Inside an <svg> the address of a script stands in href. Its src means nothing there: what is written between the tags runs.
  const drawing = marks.some((mark) => mark.name === 'svg' || mark.name.endsWith(':svg'))
  let next = 0
  for (const { name, attributes, end } of marks) {
    for (const [key, value] of attributes) {
      if (/^on[a-z]+$/.test(key) && value) found.handler = true
      if (!WORDS.test(key) && /^javascript:/i.test(asGoneTo(value))) found.javascript = true
    }
    if (name === 'meta' && /^refresh$/i.test(attributes.get('http-equiv')?.trim() ?? '')) found.refresh = true
    if (['iframe', 'frame', 'object', 'embed'].includes(name)) found.frame = true
    if (name !== 'script' && !name.endsWith(':script')) continue
    const src = attributes.get('src')
    for (const source of [src, attributes.get('href'), attributes.get('xlink:href')]) if (source) found.sources.push(asGoneTo(source))
    if ((src !== undefined && !drawing) || found.inline || !SCRIPT_TYPES.has((attributes.get('type') ?? '').trim().toLowerCase())) continue
    while (next > 0 && ends[next - 1] >= end) next -= 1
    while (next < ends.length && ends[next] < end) next += 1
    const text = nextOf(/\S/g, html, end)
    // A script that is never closed runs nothing.
    if (next < ends.length && text < ends[next]) found.inline = true
  }
  return found
}

const LINES = [
  ['eval', /\beval\s*\(|\bnew\s+Function\s*\(|\bset(?:Timeout|Interval)\s*\(\s*["'`]/, 'runs text as code. It throws for every visitor'],
  ['browser-storage', /\bdocument\.cookie\b|\b(?:localStorage|sessionStorage|indexedDB)\b/, 'uses cookies or the storage of the browser. Both throw in a plugin; keep data with cliux.storage'],
  ['navigation', /\bwindow\.(?:open\s*\(|top\b)|\b(?:top|parent)\.location\b/, 'opens a window or moves the page around it. Both are blocked; a link goes through cliux.ui.openLink'],
  ['worker', /\bnew\s+(?:Shared)?Worker\s*\(|\bimportScripts\s*\(/, 'starts a worker, which is blocked'],
]

const TRACKERS = [
  ['Google Analytics', /googletagmanager\.com|google-analytics\.com|\bgtag\s*\(/],
  ['Hotjar', /static\.hotjar\.com|\bhj\s*\(\s*["']/],
  ['Mixpanel', /cdn\.mxpnl\.com|\bmixpanel\.(?:init|track)\s*\(/],
  ['Segment', /cdn\.segment\.com|\banalytics\.(?:identify|page|track)\s*\(/],
  ['the Meta Pixel', /connect\.facebook\.net|\bfbq\s*\(/],
  ['a known tracker', /plausible\.io\/js|clarity\.ms\/tag|snap\.licdn\.com|analytics\.tiktok\.com/],
]

// ── The whole plugin ─────────────────────────────────────────────────────────

/**
 * `files` is a list of { path, bytes }. The answer has three lists of
 * { code, path?, what }: `errors` keep the version out, `warnings` are read by
 * the reviewer beside your code, and `advice` is what the upload does not look
 * at and a visitor or a reviewer would find.
 */
export function checkFiles(files, { slug, after } = {}) {
  const found = { errors: [], warnings: [], advice: [] }
  const said = new Set()
  const add = (level, code, path, what) => {
    const one = JSON.stringify([level, code, path, what])
    if (said.has(one) || found[level].length > MOST_SAID) return
    said.add(one)
    found[level].push(found[level].length < MOST_SAID ? { code, ...(path ? { path } : {}), what } : { code: 'more', what: 'there is more of this. Put these right first' })
  }
  const error = (...one) => add('errors', ...one)
  const warn = (...one) => add('warnings', ...one)
  const advise = (...one) => add('advice', ...one)

  // The files themselves. What is over a limit is refused before it is opened, here and at the upload.
  const there = new Map()
  const names = new Set()
  const sizeOf = (file) => file.size ?? file.bytes.length
  const total = files.reduce((sum, file) => sum + sizeOf(file), 0)
  if (!files.length) error('zip', undefined, 'the folder is empty')
  if (files.length > limits.files) error('zip', undefined, `${files.length} files, over ${limits.files}`)
  for (const file of files) if (sizeOf(file) > limits.fileBytes) error('zip', file.path, `is over ${limits.fileBytes / MIB} MiB`)
  if (total > limits.totalBytes) error('zip', undefined, `the files are over ${limits.totalBytes / MIB} MiB together`)
  if (files.length && found.errors.length) return { ...found, manifest: null }
  for (const { path, bytes } of files) {
    const problem = pathProblem(path)
    if (problem) error('zip', path, `the path ${problem}`)
    if (names.has(path.toLowerCase())) error('zip', path, 'is there twice, when capital letters do not count')
    names.add(path.toLowerCase())
    if (!platform.fileTypes.includes(kindOf(path))) error('zip', path, `is a type of file that is not taken. Taken are ${list(platform.fileTypes)}`)
    if (['html', 'js', 'mjs', 'css', 'json', 'svg'].includes(kindOf(path)) && (bytes[0] === 0xff && bytes[1] === 0xfe || bytes[0] === 0xfe && bytes[1] === 0xff)) error('not-utf8', path, 'is saved as UTF-16, so a browser reads something else in it than the upload does. Save it as UTF-8')
    there.set(path, ['html', 'js', 'mjs', 'css', 'json', 'svg', 'txt', 'md'].includes(kindOf(path)) ? bytes.toString('utf8') : null)
  }

  // The manifest.
  let m = null
  if (!there.has('manifest.json')) error('manifest-missing', undefined, 'there is no manifest.json at the top of the folder')
  else {
    let raw
    try { raw = JSON.parse(there.get('manifest.json').replace(/^\uFEFF/, '')) } catch (e) { error('manifest', 'manifest.json', `is not JSON: ${e.message}`) }
    if (raw !== undefined) {
      const before = found.errors.length
      const say = (where, what) => error('manifest', 'manifest.json', `${where} ${what}`)
      fit(raw, SCHEMA, '', say)
      if (found.errors.length === before) agrees(raw, say)
      if (found.errors.length === before) m = raw
    }
  }
  if (m) {
    if (slug && m.slug !== slug) error('slug-mismatch', 'manifest.json', `slug is "${m.slug}", and the plugin on Cliux is "${slug}"`)
    if (after) {
      const [now, last] = [m.version, after].map((v) => v.split('.').map(Number))
      const step = now.map((n, i) => n - last[i]).find((d) => d !== 0) ?? 0
      if (step === 0) error('version-exists', 'manifest.json', `version ${m.version} is uploaded already. An uploaded version never changes; raise the number`)
      if (step < 0) error('version-older', 'manifest.json', `version ${m.version} is older than ${after}`)
    }
    const { widget, consolePage } = m.surfaces
    if (widget && widget.entry === consolePage?.entry) error('shared-entry', 'manifest.json', 'the widget and the console screen name the same file. Each needs its own')
    for (const surface of [widget, consolePage].filter(Boolean)) {
      if (!there.has(surface.entry)) error('entry-missing', 'manifest.json', `names ${surface.entry}, which is not there`)
      else {
        if (!there.get(surface.entry).includes(sdk.script)) warn('no-sdk', surface.entry, `does not load ${sdk.script}, so it cannot read its settings or its data`)
        if (/[^A-Za-z0-9._/-]/.test(surface.entry)) advise('entry-name', surface.entry, 'is taken by the upload and never opens. Name an entry with letters, digits, dot, hyphen and _ only')
      }
    }
    for (const [where, fields] of settingsOf(m)) for (const f of fields) if (f.type === 'url' && f.default && !httpsAddress(f.default)) error('setting-default', 'manifest.json', `${where}.${f.key}: the default is no https address`)
  }

  // The code.
  const declared = new Set(Object.values(m?.network ?? {}).flat())
  const strangers = new Set()
  const trackers = new Set()
  for (const [path, text] of there) {
    const kind = kindOf(path)
    if (text === null || !['html', 'js', 'mjs', 'css'].includes(kind)) continue
    if (kind === 'html') page(path, text)
    if (kind !== 'css') for (const [code, sign, what] of LINES) if (sign.test(text)) warn(code, path, what)
    if (kind !== 'css' && kind !== 'html' && Buffer.byteLength(text) > 20 * 1024 && text.length / text.split('\n').length > 300 && !there.has(`${path}.map`) && !text.includes('sourceMappingURL=')) warn('minified', path, 'is packed into long lines and has no source map. The reviewer reads the code; send the readable file, or its .map')
    for (const [, host] of text.matchAll(/\bhttps?:\/\/([a-z0-9.-]+\.[a-z]{2,63})(?![a-z0-9.-])/gi)) if (!declared.has(host.toLowerCase()) && !/^(?:www\.)?w3\.org$/i.test(host)) strangers.add(host.toLowerCase())
    if (m && !m.tracking) for (const [name, sign] of TRACKERS) if (sign.test(text)) trackers.add(name)
  }
  if (strangers.size) warn('undeclared-hosts', undefined, `the code names ${some([...strangers].sort())}, and network in the manifest does not. A request there is blocked`)
  if (trackers.size) warn('undeclared-tracking', undefined, `the code looks like it loads ${list([...trackers])}, and the manifest declares no tracking. That alone is a reason to refuse a version`)

  function page(path, html) {
    const scripts = scriptsOf(html)
    const tags = tagsOf(html)
    const running = runningIn(html)
    if (!running) return error('tangled', path, 'has tags inside of tags, over and over, and cannot be read. Write it again without them')
    if (running.inline || scripts.some((s) => !s.src && s.runs && s.body)) error('inline-script', path, 'has code between <script> tags. Move it into a .js file. In data or in a comment, write \\u003cscript or leave it out')
    for (const src of new Set([...scripts.flatMap((s) => s.src ?? []), ...running.sources])) {
      if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(src)) error('external-script', path, `loads ${src}. Every script ships in the bundle`)
      else if (src.startsWith('/') && src !== sdk.script) error('rooted-script', path, `loads ${src}. Only ${sdk.script} starts with /; name your own files from where the page lies`)
    }
    if (running.handler || tags.some((t) => /\son[a-z]+\s*=/i.test(t.attributes))) error('inline-handler', path, 'has onclick= or the like. Add the listener in a .js file')
    if (/<base\b/i.test(html)) error('base-tag', path, 'has <base>, which moves every path of the page')
    if (running.javascript || /\b(?:href|src|action|formaction)\s*=\s*(?:["']\s*)?javascript:/i.test(html)) error('javascript-url', path, 'has a javascript: address')
    if (running.refresh || tags.some((t) => t.name === 'meta' && /http-equiv\s*=\s*["']?refresh/i.test(t.attributes))) warn('meta-refresh', path, 'moves on by itself. A frame that moves loses its line to Cliux')
    if (running.frame || tags.some((t) => ['iframe', 'object', 'embed'].includes(t.name))) warn('nested-frame', path, 'has a frame or an object inside, which is blocked')
  }

  if (m) further(m, there, advise)
  return { ...found, manifest: m }
}

/** Why a browser stops at once in a script that is loaded without type="module", or null. The script is read here and never run. */
function stopsAt(text) {
  try { new Script(text); return null } catch (e) { return e.message }
}

/** Whether a script of the page can run before the SDK is there. What waits for the end keeps the order of the page, and `async` keeps none. */
function runsBefore(own, sdkScript, isAbove) {
  if (sdkScript.when === 'any time') return true
  if (own.when === 'any time') return isAbove || sdkScript.when === 'at the end'
  return own.when === sdkScript.when ? isAbove : sdkScript.when === 'at the end'
}

/** Every address a module imports from: what the first quotes after `import` hold, with nothing or a `from` before them. */
function importsOf(text) {
  const out = []
  let begun = -1
  for (const mark of text.matchAll(/^[ \t]*(?:import|export)(?![\w$])|["'`;=(]/gm)) {
    const at = mark.index + mark[0].length
    if (mark[0].length > 1) { begun = at; continue }
    if (begun >= 0 && /["']/.test(mark[0]) && /^$|(?:^|[\s}*])from$/.test(text.slice(begun, mark.index).trim())) {
      const end = text.indexOf(mark[0], at)
      if (end > at) out.push(text.slice(at, end))
    }
    begun = -1
  }
  return out
}

/** What the upload does not look at. */
function further(m, there, advise) {
  const { widget, consolePage } = m.surfaces
  const permissions = m.permissions ?? []
  const code = [...there].filter(([path, text]) => text !== null && ['html', 'js', 'mjs'].includes(kindOf(path)))
  const all = code.map(([, text]) => text).join('\n')
  const opensLinks = /\bopenLink\b/.test(all)
  const stops = new Map()
  const whyItStops = (file) => { if (!stops.has(file)) stops.set(file, stopsAt(there.get(file))); return stops.get(file) }

  for (const [path, html] of code.filter(([path]) => kindOf(path) === 'html')) {
    const scripts = scriptsOf(html)
    const first = scripts.findIndex((s) => s.src === sdk.script)
    const early = scripts.find((s, i) => first >= 0 && i !== first && s.src && s.runs && runsBefore(s, scripts[first], i < first))
    if (early) advise('sdk-late', path, `can run ${early.src} before ${sdk.script} is there. Load the SDK first, with a plain <script src="${sdk.script}"></script>: no async, no defer, no type`)
    for (const { src, module, runs } of scripts) {
      const file = src && !/^(?:[a-z][\w+.-]*:|\/)/i.test(src) ? posix.normalize(posix.join(posix.dirname(path), src.split(/[?#]/)[0])) : null
      const why = file && runs && !module && typeof there.get(file) === 'string' ? whyItStops(file) : null
      if (why) advise('does-not-run', file, `stops before its first line where ${path} loads it (${why}). A script with import, or with await outside a function, is loaded with <script type="module" src="${src}">`)
    }
    const body = html.search(/<body\b/i)
    for (const { src, when, module, runs } of scripts) {
      const file = src && !/^(?:[a-z][\w+.-]*:|\/)/i.test(src) ? posix.normalize(posix.join(posix.dirname(path), src.split(/[?#]/)[0])) : null
      const text = file && runs && !module && !['at the end', 'any time'].includes(when) && html.indexOf(src) < body ? there.get(file) : null
      if (typeof text === 'string' && /\bdocument\s*\.\s*(?:getElementById|querySelector|body)\b/.test(text) && !/DOMContentLoaded|\bonload\b|['"]load['"]/.test(text)) advise('too-early', file, `looks for elements before ${path} has them: it is loaded in the head and runs at once. Load it with <script type="module" src="${src}">, or at the end of the body`)
    }
    if (!tagsOf(html).some((t) => t.name === 'html' && attribute(t.attributes, 'lang'))) advise('no-language', path, 'does not say its language (<html lang="en">), so a screen reader guesses')
    for (const { name, attributes } of tagsOf(html)) {
      const target = attribute(attributes, ['link', 'a'].includes(name) ? 'href' : 'src')
      if (!target) continue
      if (name === 'a' && /^(?:https?:|mailto:|tel:)/i.test(target) && !opensLinks) advise('plain-link', path, `links to ${target}. A link in the frame opens nothing; call cliux.ui.openLink on the click`)
      if (name !== 'a' && !/^(?:[a-z][\w+.-]*:|\/|#)/i.test(target)) {
        const file = posix.normalize(posix.join(posix.dirname(path), target.split(/[?#]/)[0]))
        if (!there.has(file)) advise('missing-file', path, `asks for ${target}, and the folder has no ${file}`)
      }
    }
  }
  for (const [path, text] of code.filter(([path]) => kindOf(path) !== 'html')) {
    for (const from of importsOf(text)) {
      if (/^(?:https?:)?\/\//i.test(from)) advise('missing-file', path, `imports ${from}. Every script ships in the bundle`)
      else if (!/^\.{0,2}\//.test(from)) advise('missing-file', path, `imports "${from}". A browser finds a file only by a path that starts with ./; put the library in the folder`)
      else if (!there.has(posix.normalize(posix.join(posix.dirname(path), from.split(/[?#]/)[0])))) advise('missing-file', path, `imports ${from}, and the folder does not have it`)
    }
  }
  for (const [path, text] of code) if (/(?<![.\w])(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(text)) advise('dialog', path, 'calls alert, confirm or prompt. The browser shows none of them in a plugin, and confirm() answers no; draw the question in your page')

  // Who may ask Cliux for what.
  const reads = (name) => new RegExp(`\\.\\s*${name}\\b|[{,]\\s*${name}\\s*[,:}=]`).test(all)
  const uses = (text, method) => new RegExp(`\\b${method.replace('.', '\\s*\\.\\s*')}\\s*\\(`).test(text)
  if (widget) for (const path of reachedFrom(widget.entry, there)) for (const { name } of sdk.methods.filter((one) => !one.widget)) if (uses(there.get(path), name)) advise('widget-asks-too-much', path, `calls ${name}, which only the console screen may. In the widget it answers "not-allowed"`)
  if (widget?.settings?.length && !reachedFrom(widget.entry, there).some((path) => uses(there.get(path), 'settings.get') || /\bsettings\b[^=\n]*=\s*(?:window\.)?cliux\b/.test(there.get(path)))) advise('settings-not-read', widget.entry, 'has settings and never calls settings.get(). settings.onChange only tells of changes in the editor, so a visitor would see none of what the owner set')
  for (const { name, permission } of sdk.methods) if (permission && !permissions.includes(permission) && uses(all, name)) advise('permission-missing', 'manifest.json', `the code calls ${name}, which needs "${permission}" in permissions`)
  if (widget && consolePage && ['storage.get', 'storage.list'].some((name) => reachedFrom(widget.entry, there).some((path) => uses(there.get(path), name)))) {
    const screen = reachedFrom(consolePage.entry, there)
    if (screen.some((path) => uses(there.get(path), 'storage.set')) && !screen.some((path) => /[,=(:?]\s*["']public["']/.test(there.get(path)))) advise('data-out-of-reach', consolePage.entry, 'saves without the scope "public", so it goes to "console" and the widget never sees it: storage.set(key, value, "public")')
  }
  if (permissions.includes('storage') && !reads('storage')) advise('permission-unused', 'manifest.json', 'asks for "storage" and no file uses it. A reviewer asks what for')
  if (permissions.includes('site:read-basic') && !reads('site')) advise('permission-unused', 'manifest.json', 'asks for "site:read-basic" and no file reads context.site. A reviewer asks what for')
  const everything = [...there].filter(([path, text]) => text !== null && path !== 'manifest.json').map(([, text]) => text).join('\n').toLowerCase()
  for (const host of new Set(Object.values(m.network ?? {}).flat())) if (!everything.includes(host)) advise('host-unused', 'manifest.json', `declares ${host}, and no file names it. A reviewer asks what for`)
  if (m.tracking && !/\bmode\b/.test(all)) advise('tracks-in-the-editor', undefined, 'declares tracking and never looks at context.mode. Measure only when it is "published"')
  if (widget && consolePage && (m.installationSettings ?? []).length) {
    const files = reachedFrom(widget.entry, there).map((path) => there.get(path)).join('\n')
    for (const { key } of m.installationSettings) if (!widget.settings?.some((f) => f.key === key) && new RegExp(`\\.${key}\\b`).test(files)) advise('setting-out-of-reach', widget.entry, `reads ${key} from installationSettings. Those reach the console screen only`)
  }
}

/** The page and every script it loads, by script tags and by import. */
function reachedFrom(entry, there) {
  const reached = new Set()
  const visit = (path) => {
    if (reached.has(path) || typeof there.get(path) !== 'string') return
    reached.add(path)
    const text = there.get(path)
    const next = kindOf(path) === 'html' ? scriptsOf(text).map((s) => s.src) : [...text.matchAll(/\b(?:from|import)\s*(?:\(\s*)?["']([^"'\n]+)["']/g)].map(([, one]) => one)
    for (const one of next) if (one && !/^(?:[a-z][\w+.-]*:|\/)/i.test(one)) visit(posix.normalize(posix.join(posix.dirname(path), one)))
  }
  visit(entry)
  return [...reached]
}

// ── The folder and the zip ───────────────────────────────────────────────────

/** In a folder with more files than this nobody keeps one plugin. */
const MOST_FILES = 3000

/**
 * Every file of a folder. What starts with a dot, and node_modules, stays
 * behind. A file is opened only while the whole keeps to the limits: past them
 * its size is enough to refuse it, and `bytes` is empty.
 */
export function readFolder(folder) {
  const files = []
  const left = []
  let total = 0
  const walk = (under) => {
    for (const { name } of readdirSync(join(folder, under), { withFileTypes: true })) {
      const path = under ? `${under}/${name}` : name
      if (name.startsWith('.') || name === 'node_modules' || name === '__MACOSX') { left.push(path); continue }
      const it = lstatSync(join(folder, path))
      if (it.isSymbolicLink()) throw new Error(`${path} is a symbolic link. Put the file itself there`)
      if (it.isDirectory()) { walk(path); continue }
      if (!it.isFile()) throw new Error(`${path} is no ordinary file. Take it out`)
      if (files.length >= MOST_FILES) throw new Error(`There are over ${MOST_FILES} files in this folder. Name the folder that holds nothing but the plugin`)
      total += it.size
      const fits = files.length < limits.files && it.size <= limits.fileBytes && total <= limits.totalBytes
      files.push({ path, size: it.size, bytes: fits ? readFileSync(join(folder, path)) : Buffer.alloc(0) })
    }
  }
  walk('')
  return { files: files.sort((a, b) => (a.path < b.path ? -1 : 1)), left }
}

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
const checksum = (bytes) => {
  let sum = 0xffffffff
  for (const byte of bytes) sum = TABLE[(sum ^ byte) & 0xff] ^ (sum >>> 8)
  return (sum ^ 0xffffffff) >>> 0
}

/** The same files give the same zip, to the byte. */
export function packZip(files) {
  const parts = []
  const index = []
  let at = 0
  for (const { path, bytes } of files) {
    const name = Buffer.from(path, 'utf8')
    const small = deflateRawSync(bytes, { level: 9 })
    // A file that shrinks too well is refused as no real file, so it goes in as it is.
    const packed = small.length < bytes.length && bytes.length / small.length < limits.compressionRatio
    const data = packed ? small : bytes
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(0x0800, 2)
    common.writeUInt16LE(packed ? 8 : 0, 4)
    common.writeUInt16LE(0x21, 8)
    common.writeUInt32LE(checksum(bytes), 10)
    common.writeUInt32LE(data.length, 14)
    common.writeUInt32LE(bytes.length, 18)
    common.writeUInt16LE(name.length, 22)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(at, 10)
    parts.push(Buffer.from('PK\u0003\u0004', 'latin1'), common, name, data)
    index.push(Buffer.from('PK\u0001\u0002\u0014\u0000', 'latin1'), common, tail, name)
    at += 4 + common.length + name.length + data.length
  }
  const directory = Buffer.concat(index)
  const end = Buffer.alloc(18)
  end.writeUInt16LE(files.length, 4)
  end.writeUInt16LE(files.length, 6)
  end.writeUInt32LE(directory.length, 8)
  end.writeUInt32LE(at, 12)
  return Buffer.concat([...parts, directory, Buffer.from('PK\u0005\u0006', 'latin1'), end])
}

/**
 * Where the zip goes, and whether an earlier one is there. It never lands in
 * the plugin's folder, never goes where a link leads, and takes the place of
 * nothing but the zip of a plugin.
 */
function placeForZip(zip, folder) {
  if (!/\.zip$/i.test(zip)) throw new Error('--zip takes a name that ends in .zip')
  const place = join(realpathSync.native(dirname(zip)), basename(zip))
  if (place.startsWith(realpathSync.native(folder) + sep)) throw new Error('Put the zip outside the folder of the plugin, or the next one has this one inside')
  const it = lstatSync(place, { throwIfNoEntry: false })
  if (!it) return { place, flag: 'wx' }
  if (!it.isFile()) throw new Error(`${zip} is there already and is no ordinary file. Nothing was written`)
  const old = it.size <= limits.zipBytes ? readFileSync(place).toString('latin1') : ''
  if (!old.startsWith('PK') || !old.includes('manifest.json')) throw new Error(`${zip} is there already and is no zip of a plugin. Nothing was written`)
  return { place, flag: 'w' }
}

/** Letters that steer a terminal, or turn the order of a line around, are shown and do nothing. Names and texts of a plugin come from whoever made it. */
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g
const spelled = (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`
const plain = (text) => { const shown = text.slice(0, 600).replace(UNSEEN, spelled); return text.length > 600 ? `${shown}…` : shown }

function main(words) {
  const value = (name) => {
    const i = words.indexOf(name)
    if (i < 0) return undefined
    const [, said] = words.splice(i, 2)
    if (!said || said.startsWith('--')) throw new Error(`${name} needs a value after it`)
    return said
  }
  const flag = (name) => { const i = words.indexOf(name); return i >= 0 && !!words.splice(i, 1) }
  const [slug, after, zip] = [value('--slug'), value('--after'), value('--zip')]
  const asJson = flag('--json')
  const [folder, ...rest] = words
  if (!folder || rest.length || folder.startsWith('-')) throw new Error('Say which folder: node check-plugin.mjs <folder> [--zip <file.zip>] [--slug <id>] [--after <1.2.3>] [--json]')
  if (after !== undefined && !/^\d+\.\d+\.\d+$/.test(after)) throw new Error('--after takes a version like 1.2.3')

  const goes = zip ? placeForZip(resolve(zip), resolve(folder)) : null

  const { files, left } = readFolder(resolve(folder))
  const { errors, warnings, advice, manifest } = checkFiles(files, { slug, after })
  let written = null
  if (zip && !errors.length) {
    const packed = packZip(files)
    if (packed.length > limits.zipBytes) errors.push({ code: 'zip', what: `the zip is over ${limits.zipBytes / MIB} MiB` })
    else { writeFileSync(goes.place, packed, { flag: goes.flag }); written = resolve(zip) }
  }
  if (asJson) console.log(JSON.stringify({ taken: !errors.length, errors, warnings, advice, leftOut: left, zip: written }, null, 2).replace(UNSEEN, (letter) => (letter === '\n' ? letter : spelled(letter))))
  else {
    const show = (title, items) => { if (items.length) console.log(`${title}\n${items.map((i) => `  ${i.code.padEnd(20)} ${plain(`${i.path ? `${i.path}: ` : ''}${i.what}`)}`).join('\n')}\n`) }
    show('The upload refuses this:', errors)
    show('Taken, and the reviewer sees this beside your code:', warnings)
    show('The upload does not look at this. You should:', advice)
    if (left.length) console.log(`Left out of the zip: ${plain(some(left))}\n`)
    const size = files.reduce((sum, f) => sum + f.size, 0)
    console.log(errors.length ? `Not ready: ${errors.length} to put right.` : `The upload takes ${plain(manifest.name)} ${manifest.version}: ${files.length} files, ${Math.ceil(size / 1024)} KiB.${advice.length ? ` ${advice.length} above ${advice.length === 1 ? 'is' : 'are'} still yours to put right.` : ''}`)
    if (written) console.log(`Packed: ${plain(written)}`)
    else if (zip) console.log('Nothing was packed.')
  }
  return errors.length ? 1 : 0
}

/** A skill is often installed as a link, and the name this was called by is then another one than its own. */
function isCalled() {
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
}

if (isCalled()) {
  try { process.exitCode = main(process.argv.slice(2)) } catch (error) {
    console.error(plain(error.message))
    process.exitCode = 2
  }
}
