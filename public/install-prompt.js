window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  window.__tredoInstallPrompt = event
})

window.addEventListener('appinstalled', () => {
  delete window.__tredoInstallPrompt
})
