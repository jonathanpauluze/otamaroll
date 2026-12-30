import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import type { LibrarySong } from './core/library'
import App from './App.tsx'
import { detectLang, setLang } from './i18n'
import { useStore } from './state/store'
import { useDark } from './ui/theme'

/** Applies language and theme. Changing the language re-renders the whole app. */
export function Root() {
  const [library, setLibrary] = useState<LibrarySong[]>([])
  const pref = useStore((s) => s.lang)
  // System language, re-read when the browser's changes; English if unsupported.
  const systemLang = useSyncExternalStore(subscribeLanguage, detectLang, () => 'en' as const)
  const lang = pref === 'system' ? systemLang : pref
  const dark = useDark()
  setLang(lang)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17171a' : '#f4f3ef')
  }, [dark])
  return <App key={lang} library={library} onLibrary={setLibrary} />
}

function subscribeLanguage(fn: () => void) {
  window.addEventListener('languagechange', fn)
  return () => window.removeEventListener('languagechange', fn)
}
