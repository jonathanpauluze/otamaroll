import { useSyncExternalStore } from 'react'
import { useStore } from '../state/store'

const query = () => window.matchMedia('(prefers-color-scheme: dark)')

function subscribe(fn: () => void) {
  const mq = query()
  mq.addEventListener('change', fn)
  return () => mq.removeEventListener('change', fn)
}

/** Whether the dark theme is in effect (the user's choice, or the system's). */
export function useDark(): boolean {
  const pref = useStore((s) => s.theme)
  const systemDark = useSyncExternalStore(subscribe, () => query().matches, () => false)
  return pref === 'dark' || (pref === 'system' && systemDark)
}
