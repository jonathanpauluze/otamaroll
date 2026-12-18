import { useLayoutEffect } from 'react'
import App from './App.tsx'
import { setLang } from './i18n'
import { useStore } from './state/store'
import { useDark } from './ui/theme'

/** Applies language and theme. Changing the language re-renders the whole app. */
export function Root() {
  const lang = useStore((s) => s.lang)
  const dark = useDark()
  setLang(lang)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17171a' : '#f4f3ef')
  }, [dark])
  return <App key={lang} />
}
