import { useSyncExternalStore } from 'react'
import { useStore } from '../state/store'

const query = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null)

function subscribe(fn: () => void) {
  const mq = query()
  mq?.addEventListener('change', fn)
  return () => mq?.removeEventListener('change', fn)
}

/** Whether the dark theme is in effect (the user's choice, or the system's). */
export function useDark(): boolean {
  const pref = useStore((s) => s.theme)
  // Without the media query (old browsers), the system theme falls back to light.
  const systemDark = useSyncExternalStore(subscribe, () => query()?.matches ?? false, () => false)
  return pref === 'dark' || (pref === 'system' && systemDark)
}
