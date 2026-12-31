import { DAYS, KEY, readHours, WORDS } from './hours.js'

const heading = document.getElementById('heading')
const message = document.getElementById('message')
const list = document.getElementById('days')

let settings = {}
let hours = null
let failed = false

/** Text goes in as text, never as HTML: the owner's words are not our markup. */
function element(name, text, className) {
  const made = document.createElement(name)
  made.textContent = text
  if (className) made.className = className
  return made
}

function draw() {
  const words = WORDS[settings.language] ?? WORDS.en
  document.documentElement.lang = settings.language ?? 'en'
  document.documentElement.style.setProperty('--ink', settings.ink)
  document.documentElement.style.setProperty('--accent', settings.accent)

  heading.textContent = settings.heading ?? ''
  heading.hidden = !settings.heading

  message.textContent = failed ? words.failed : hours ? '' : words.empty
  message.hidden = !message.textContent
  list.hidden = !hours
  if (!hours) return

  // getDay() starts at Sunday; our list starts at Monday.
  const today = DAYS[(new Date().getDay() + 6) % 7]
  list.replaceChildren(
    ...DAYS.map((day) => {
      const row = element('div', '', day === today ? 'day today' : 'day')
      const name = day === today ? `${words.days[day]} (${words.today})` : words.days[day]
      row.append(element('dt', name), element('dd', hours[day] ? `${hours[day].from}–${hours[day].to}` : words.closed))
      return row
    })
  )
}

// The owner changes a setting in the editor: draw again, without loading again.
cliux.settings.onChange((next) => {
  settings = next
  draw()
})

try {
  settings = await cliux.settings.get()
  hours = readHours(await cliux.storage.get(KEY))
} catch {
  failed = true
}
draw()
