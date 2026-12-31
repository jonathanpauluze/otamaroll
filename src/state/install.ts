import { create } from 'zustand'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const key = 'otamaroll.installDismissed'
const standalone = window.matchMedia('(display-mode: standalone)')
export const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

function dismissed() {
  try { return localStorage.getItem(key) === '1' } catch { return false }
}

export const useInstall = create(() => ({
  prompt: null as InstallPrompt | null,
  installed: standalone.matches || ('standalone' in navigator && navigator.standalone === true),
  hidden: dismissed(),
  offline: false,
  failed: false,
}))

export function dismissInstall() {
  useInstall.setState({ hidden: true })
  try { localStorage.setItem(key, '1') } catch { /* Session only. */ }
}

export async function requestInstall() {
  const { prompt } = useInstall.getState()
  if (!prompt) return
  useInstall.setState({ prompt: null })
  const result = await prompt.prompt()
  if (result.outcome === 'dismissed') dismissInstall()
}

export function setupInstall() {
  if (!import.meta.env.PROD) return
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    useInstall.setState({ prompt: event as InstallPrompt })
  })
  function installed() {
    useInstall.setState({ installed: true, prompt: null })
  }
  window.addEventListener('appinstalled', installed)
  standalone.addEventListener('change', () => { if (standalone.matches) installed() })
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    useInstall.setState({ failed: true })
    return
  }
  void navigator.serviceWorker.register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => useInstall.setState({ offline: true }))
    .catch(() => useInstall.setState({ failed: true }))
}
