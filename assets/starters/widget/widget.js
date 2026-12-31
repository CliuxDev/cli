const text = document.getElementById('text')
const open = document.getElementById('open')
let link = ''

/** Drawn once at the start, and again each time the owner changes a setting. */
function draw(settings) {
  document.documentElement.style.setProperty('--ground', settings.ground)
  document.documentElement.style.setProperty('--ink', settings.ink)
  // Text goes in as text, never as HTML: the owner's words are not our markup.
  text.textContent = settings.text
  open.textContent = settings.linkLabel
  link = settings.link
  open.hidden = !settings.linkLabel || !link
}

// Cliux shows the visitor where the link goes, and the visitor opens it there.
open.addEventListener('click', () => cliux.ui.openLink(link))

cliux.settings.onChange(draw)
draw(await cliux.settings.get())
