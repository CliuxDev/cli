import { DAYS, KEY, readHours, WORDS } from './hours.js'

const form = document.getElementById('form')
const rows = document.getElementById('rows')
const save = document.getElementById('save')
const status = document.getElementById('status')
const problem = document.getElementById('problem')

/** What a person can do about each refusal. Every other code gets the last line. */
const REFUSED = {
  'read-only': 'You can look at this site but not change it. Ask its owner to save the hours.',
  'quota-exceeded': 'There is no room left for this plugin on this site.',
  timeout: 'Cliux did not answer. Check your connection and save again.',
}
const sayProblem = (code) => {
  problem.textContent = REFUSED[code] ?? 'The hours were not saved. Try again.'
  problem.hidden = false
}

function field(day, name, label, type) {
  const input = document.createElement('input')
  input.type = type
  input.name = `${day}-${name}`
  const wrap = document.createElement('label')
  wrap.append(...(type === 'checkbox' ? [input, label] : [label, input]))
  return { input, wrap }
}

function drawForm(hours) {
  for (const day of DAYS) {
    const kept = hours?.[day] ?? null
    const set = document.createElement('fieldset')
    const legend = document.createElement('legend')
    legend.textContent = WORDS.en.days[day]
    const open = field(day, 'open', 'Open', 'checkbox')
    const from = field(day, 'from', 'From', 'time')
    const to = field(day, 'to', 'To', 'time')
    open.input.checked = Boolean(kept)
    from.input.value = kept?.from ?? '09:00'
    to.input.value = kept?.to ?? '18:00'

    const times = document.createElement('div')
    times.className = 'times'
    times.append(from.wrap, to.wrap)
    // A closed day asks for no times. They keep what was typed, in case the day opens again.
    const show = () => {
      times.hidden = !open.input.checked
      times.style.display = open.input.checked ? '' : 'none'
      from.input.required = to.input.required = open.input.checked
    }
    open.input.addEventListener('change', show)
    show()

    set.append(legend, open.wrap, times)
    rows.append(set)
  }
}

function typed() {
  const data = new FormData(form)
  return Object.fromEntries(DAYS.map((day) => [day, data.has(`${day}-open`) ? { from: data.get(`${day}-from`), to: data.get(`${day}-to`) } : null]))
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  problem.hidden = true
  status.textContent = 'Saving…'
  save.disabled = true
  try {
    // "public" is what the widget can read. Never put anything there a visitor may not see.
    await cliux.storage.set(KEY, typed(), 'public')
    status.textContent = 'Saved. Visitors see it within a minute.'
  } catch (error) {
    status.textContent = ''
    sayProblem(error.code)
  } finally {
    save.disabled = false
  }
})

try {
  drawForm(readHours(await cliux.storage.get(KEY, 'public')))
  form.hidden = false
} catch {
  problem.textContent = 'The hours could not be loaded. Open this screen again.'
  problem.hidden = false
}
// The console gives the frame the height the page asks for. <main> is measured, not the
// document: a document is never shorter than its frame, so it could only ever grow.
const main = document.querySelector('main')
new ResizeObserver(() => cliux.ui.resize(Math.ceil(main.getBoundingClientRect().height))).observe(main)
