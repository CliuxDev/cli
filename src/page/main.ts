// SPDX-License-Identifier: Apache-2.0
import { Bridge, Refused, type Scope, type Surface } from '../dev/bridge.ts'
import { isHttps, type Field, type Values } from '../dev/fields.ts'
import { MOODS, type DevState, type Mood } from '../dev/state.ts'
import type { Words } from '../words/index.ts'
import platform from '../../contract/plugin-platform.json' with { type: 'json' }

/** The page of `plugins dev`: the plugin in its frame, and what a person would change around it. */
const { secret, words } = JSON.parse(document.getElementById('given')!.textContent!) as { secret: string; words: Words['devPage'] }
const PHONE = 375
const SLOW = 3000

async function ask<Answer>(path: string, body?: unknown): Promise<Answer> {
  const response = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-Cliux-Dev': secret }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  if (!response.ok) throw new Error(String(response.status))
  const answer = (await response.json()) as Answer & { refused?: { code: Refused['code']; message: string } }
  if (answer.refused) throw new Refused(answer.refused.code, answer.refused.message)
  return answer
}

type Child = Node | string | null | false
/** An element with its attributes, listeners and children. Text goes in as text. */
function make<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, given: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(given)) {
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value as EventListener)
    else if (typeof value === 'boolean') element.toggleAttribute(name, value)
    else if (value !== undefined) element.setAttribute(name, String(value))
  }
  element.append(...children.filter((one): one is Node | string => one !== null && one !== false))
  return element
}

let state: DevState
let surface: Surface = 'widget'
let mode: 'published' | 'preview' | 'editor' = 'published'
let phone = false
let mood: Mood = 'normal'
let running: { bridge: Bridge | null; stop: () => void } | null = null

const stage = make('div', { class: 'stage' })
const offered = make('div', { class: 'offered', role: 'status' })
const notStarted = make('div', { class: 'offered', role: 'status' })
const title = make('h1')
const surfaces = make('div', { class: 'choices', role: 'group', 'aria-label': words.surface })
const widths = make('div', { class: 'choices', role: 'group', 'aria-label': words.width })
const settings = make('section')
const checks = make('section')
const data = make('section')
const log = make('ol', { class: 'log' })

const choice = (label: string, chosen: boolean, choose: () => void) => make('button', { type: 'button', 'aria-pressed': String(chosen), onclick: choose }, label)

/** A control under its name, with its help told as help and not as a part of the name. */
let controls = 0
function named(label: string, control: HTMLElement, help?: string, beside = false): HTMLElement {
  const id = `field-${(controls += 1)}`
  control.id = id
  if (help) control.setAttribute('aria-describedby', `${id}-help`)
  const name = make('label', { for: id }, label)
  return make('div', { class: beside ? 'field check' : 'field' }, ...(beside ? [control, name] : [name, control]), help ? make('small', { id: `${id}-help` }, help) : null)
}

function picker<Value extends string>(label: string, options: ReadonlyArray<readonly [Value, string]>, now: Value, choose: (value: Value) => void, help?: string): HTMLElement {
  const select = make('select', { onchange: () => choose(select.value as Value) }, ...options.map(([value, text]) => make('option', { value, selected: value === now }, text)))
  return named(label, select, help)
}

// The frame

function start(): void {
  running?.stop()
  running = null
  offered.replaceChildren()
  notStarted.replaceChildren()
  const { manifest } = state
  const { widget, consolePage } = manifest?.surfaces ?? {}
  const shown = surface === 'widget' ? widget : consolePage
  if (!manifest || !shown) {
    stage.replaceChildren(make('p', { class: 'empty' }, words.broken))
    return
  }

  const handshake = Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const frame = make('iframe', { sandbox: 'allow-scripts allow-forms', referrerpolicy: 'no-referrer', title: manifest.name, src: `${state.files}${shown.entry}#ws-hs=${handshake}` })
  const box = make('div', { class: `box ${surface}` }, frame)
  if (surface === 'widget' && widget) {
    const { defaultSize, minSize } = widget
    Object.assign(box.style, { width: `${phone ? Math.min(PHONE, defaultSize.width) : defaultSize.width}px`, height: `${defaultSize.height}px`, minWidth: `${Math.min(minSize?.width ?? 20, phone ? PHONE : Infinity)}px`, minHeight: `${minSize?.height ?? 20}px` })
  } else {
    Object.assign(box.style, { width: phone ? `${PHONE}px` : '100%', height: `${platform.sdk.consoleHeight.start}px` })
  }

  const values = () => (surface === 'widget' ? state.settings.widget : state.settings.installation)
  let bridge: Bridge | null = null
  let loaded = 0
  let late = 0
  const hear = (event: MessageEvent) => {
    const said = event.data as { cliux?: unknown; type?: unknown; hs?: unknown } | null
    if (event.source !== frame.contentWindow || said?.cliux !== 1 || said.type !== 'ready' || said.hs !== handshake) return
    const [port] = event.ports
    // A second page in the frame is not the one we opened: Cliux hangs up on it too.
    if (bridge || !port) return bridge?.close()
    bridge = new Bridge({
      surface,
      permissions: manifest.permissions ?? [],
      handshake,
      post: (message) => {
        if (mood !== 'silent') setTimeout(() => port.postMessage(message), mood === 'slow' ? SLOW : 0)
      },
      heard: ({ method, answer, message }) => note(method, mood === 'silent' ? words.unanswered : answer, message),
      behind: {
        context: () => ({
          surface,
          mode: surface === 'console' ? 'console' : mode,
          plugin: { slug: manifest.slug, version: manifest.version },
          locale: 'en',
          instanceId: surface === 'widget' ? 'local-widget' : null,
          site: { seal: 'local-site', ...(manifest.permissions?.includes('site:read-basic') ? { name: words.siteName, url: 'https://example.com' } : {}) },
        }),
        settings: values,
        resize(height) {
          const { min, max } = platform.sdk.consoleHeight
          if (surface === 'console') box.style.height = `${Math.min(max, Math.max(min, height))}px`
          else if (mode === 'preview') box.style.height = `${height}px`
        },
        offerLink: offer,
        storage: {
          get: async (scope, key) => (await stored(scope))[key] ?? null,
          list: stored,
          set: (scope, key, value) => change({ do: 'set', scope, key, value }),
          delete: (scope, key) => change({ do: 'delete', scope, key }),
        },
        token: async () => {
          if (mood === 'failing') throw new Refused('unavailable', 'token.get is not available here.')
          return (await ask<{ token: string }>('/token', { role: mood === 'read-only' ? 'viewer' : 'editor' })).token
        },
      },
    })
    running!.bridge = bridge
    notStarted.replaceChildren()
    port.onmessage = ({ data: message }) => bridge?.receive(message)
    bridge.settingsChanged(values())
  }
  window.addEventListener('message', hear)
  frame.addEventListener('load', () => {
    if ((loaded += 1) > 1) bridge?.close()
    // The SDK says it is there before its page has loaded. Without a word of it the frame is likely empty, and nobody would know why.
    late = window.setTimeout(() => bridge || notStarted.replaceChildren(words.notStarted), 1000)
  })
  running = {
    bridge,
    stop: () => {
      window.clearTimeout(late)
      window.removeEventListener('message', hear)
      bridge?.close()
      frame.remove()
    },
  }
  stage.replaceChildren(box)
}

function offer(url: string): void {
  offered.replaceChildren(make('span', {}, words.offered), make('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, url), make('button', { type: 'button', onclick: () => offered.replaceChildren() }, words.close))
}

async function stored(scope: Scope): Promise<Record<string, unknown>> {
  if (mood === 'failing') throw new Refused('failed', 'The request failed.')
  return state.storage[scope]
}

async function change(what: { do: 'set' | 'delete'; scope: Scope; key: string; value?: unknown }): Promise<void> {
  if (mood === 'failing') throw new Refused('failed', 'The request failed.')
  if (mood === 'read-only') throw new Refused('read-only', 'This site is view-only for you.')
  if (mood === 'full' && what.do === 'set') throw new Refused('quota-exceeded', `This scope holds at most ${platform.storage[what.scope].maxKeys} keys.`)
  state.storage = (await ask<Pick<DevState, 'storage'>>('/storage', what)).storage
  drawData()
}

function note(method: string, answer: string, message?: string): void {
  log.prepend(make('li', answer === 'ok' ? {} : { class: 'refused' }, make('time', {}, new Date().toLocaleTimeString('en-GB')), make('code', {}, method), make('span', {}, answer), message ? make('small', {}, message) : null))
  while (log.childElementCount > 100) log.lastElementChild!.remove()
}

// The panel

function drawTop(): void {
  const { manifest } = state
  title.textContent = manifest ? `${manifest.name} ${manifest.version}` : words.broken
  const has = manifest?.surfaces ?? {}
  if (surface === 'widget' && !has.widget && has.consolePage) surface = 'console'
  if (surface === 'console' && !has.consolePage && has.widget) surface = 'widget'
  const pick = (next: Surface) => () => {
    surface = next
    drawAll()
  }
  surfaces.replaceChildren(...(has.widget ? [choice(words.widget, surface === 'widget', pick('widget'))] : []), ...(has.consolePage ? [choice(words.console, surface === 'console', pick('console'))] : []))
  const wide = (next: boolean) => () => {
    phone = next
    drawTop()
    start()
  }
  widths.replaceChildren(choice(words.computer, !phone, wide(false)), choice(words.phone, phone, wide(true)))
}

let saving: ReturnType<typeof setTimeout> | undefined
function drawSettings(): void {
  const { manifest } = state
  const of = surface === 'widget' ? 'widget' : 'installation'
  const fields = (of === 'widget' ? manifest?.surfaces.widget?.settings : manifest?.installationSettings) ?? []
  const values: Values = { ...state.settings[of] }
  const save = (key: string, value: Values[string]) => {
    values[key] = value
    clearTimeout(saving)
    saving = setTimeout(async () => {
      state.settings = await ask<DevState['settings']>('/settings', { of, values })
      // The editor tells a widget of a change; a console screen reads its settings when it opens.
      if (of === 'widget') running?.bridge?.settingsChanged(state.settings.widget)
      else start()
    }, 150)
  }
  settings.replaceChildren(
    make('h2', {}, words.settings),
    ...(surface === 'widget' ? [picker(words.mode, [['published', words.modes.published], ['editor', words.modes.editor], ['preview', words.modes.preview]], mode, (next) => ((mode = next), start()))] : []),
    picker(words.mood, MOODS.map((one) => [one, words.moods[one]] as const), mood, (next) => ((mood = next), start())),
    ...fields.map((field) => control(field, values[field.key]!, (value) => save(field.key, value)))
  )
}

function control(field: Field, value: Values[string], save: (value: Values[string]) => void): HTMLElement {
  if (field.type === 'select') return picker(field.label, (field.options ?? []).map((one) => [one.value, one.label] as const), String(value), save, field.help)
  if (field.type === 'boolean') {
    const box = make('input', { type: 'checkbox', checked: value === true, onchange: () => save(box.checked) })
    return named(field.label, box, field.help, true)
  }
  if (field.type === 'textarea') {
    const area = make('textarea', { rows: 3, maxlength: field.maxLength, placeholder: field.placeholder, oninput: () => save(area.value) }, String(value))
    return named(field.label, area, field.help)
  }
  const type = { number: 'number', color: 'color', url: 'url', image: 'url', text: 'text' }[field.type]
  const input = make('input', { type, value, maxlength: field.maxLength, min: field.min, max: field.max, step: field.step ?? (field.type === 'number' ? 'any' : undefined), placeholder: field.placeholder ?? (type === 'url' ? 'https://' : undefined) })
  input.addEventListener('input', () => {
    if (field.type === 'number') {
      if (input.value !== '' && input.checkValidity()) save(Number(input.value))
      return
    }
    // As in the editor: an address that is not one yet is not handed over.
    if (type === 'url' && input.value && !isHttps(input.value)) return
    save(input.value)
  })
  return named(field.label, input, field.help)
}

function drawChecks(): void {
  const { errors, warnings, notes } = state.checked
  const part = (name: string, found: DevState['checked']['errors']) => (found.length ? [make('h3', {}, name), make('ul', {}, ...found.map((one) => make('li', {}, one.file ? make('code', {}, one.file) : null, one.file ? ' ' : null, one.message)))] : [])
  const all = [...part(words.errors, errors), ...part(words.warnings, warnings), ...part(words.notes, notes)]
  checks.replaceChildren(make('h2', {}, words.upload), ...(all.length ? all : [make('p', {}, words.taken)]))
}

function drawData(): void {
  const rows = (['public', 'console'] as const).flatMap((scope) => Object.entries(state.storage[scope]).map(([key, value]) => make('tr', {}, make('td', {}, scope), make('td', {}, key), make('td', {}, make('code', {}, JSON.stringify(value))))))
  data.hidden = !state.manifest?.permissions?.includes('storage')
  const clear = async () => {
    state.storage = (await ask<Pick<DevState, 'storage'>>('/storage', { do: 'clear' })).storage
    drawAll()
  }
  data.replaceChildren(make('h2', {}, words.data), ...(rows.length ? [make('div', { class: 'scroll' }, make('table', {}, ...rows)), make('button', { type: 'button', onclick: clear }, words.clearData)] : [make('p', {}, words.noData)]))
}

function drawAll(): void {
  drawTop()
  drawSettings()
  drawChecks()
  drawData()
  start()
}

async function load(): Promise<void> {
  state = await ask<DevState>('/state')
  drawAll()
}

document.body.append(
  make('header', {}, title, surfaces, widths, make('button', { type: 'button', onclick: load }, words.reload)),
  make('main', {}, stage, notStarted, offered),
  make('aside', {}, settings, checks, data, make('section', {}, make('h2', {}, words.log), log))
)
await load()
const events = new EventSource('/events')
events.addEventListener('changed', () => void load())
// The program was stopped and started again: what it knows may have changed.
let away = false
events.onerror = () => (away = true)
events.onopen = () => {
  if (away) location.reload()
}
