const KEY = 'note'
const form = document.getElementById('form')
const note = document.getElementById('note')
const save = document.getElementById('save')
const status = document.getElementById('status')
const problem = document.getElementById('problem')

/** What a person can do about each refusal. Every other code gets the last line. */
const REFUSED = {
  'read-only': 'You can look at this site but not change it. Ask its owner to save the note.',
  'quota-exceeded': 'There is no room left for this plugin on this site.',
  timeout: 'Cliux did not answer. Check your connection and save again.',
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  problem.hidden = true
  status.textContent = 'Saving…'
  save.disabled = true
  try {
    // "console" is read only here, by people who work on the site.
    await cliux.storage.set(KEY, note.value, 'console')
    status.textContent = 'Saved.'
  } catch (error) {
    status.textContent = ''
    problem.textContent = REFUSED[error.code] ?? 'The note was not saved. Try again.'
    problem.hidden = false
  } finally {
    save.disabled = false
  }
})

try {
  const kept = await cliux.storage.get(KEY, 'console')
  note.value = typeof kept === 'string' ? kept : ''
  form.hidden = false
} catch {
  problem.textContent = 'The note could not be loaded. Open this screen again.'
  problem.hidden = false
}
// The console gives the frame the height the page asks for. <main> is measured, not the
// document: a document is never shorter than its frame, so it could only ever grow.
const main = document.querySelector('main')
new ResizeObserver(() => cliux.ui.resize(Math.ceil(main.getBoundingClientRect().height))).observe(main)
