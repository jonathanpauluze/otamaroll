import { useEffect, useSyncExternalStore } from 'react'
import { practice } from '../practice/practice'
import { useStore } from '../state/store'
import { useIsPlaying } from './usePlayback'

const subscribe = (fn: () => void) => practice.subscribe(fn)

export function useScreenWakeLock() {
  const enabled = useStore(s => s.keepAwake)
  const playing = useIsPlaying()
  const waiting = useSyncExternalStore(subscribe, () => practice.snapshot.waiting !== null)
  const active = enabled && (playing || waiting)

  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let version = 0
    async function sync() {
      const request = ++version
      if (document.visibilityState !== 'visible') {
        void lock?.release()
        lock = undefined
        return
      }
      if (lock && !lock.released) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (request === version) lock = next
        else void next.release()
      } catch {
        // Battery saver and browser policy may prevent a screen lock.
      }
    }
    void sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      version++
      document.removeEventListener('visibilitychange', sync)
      void lock?.release()
    }
  }, [active])
}
