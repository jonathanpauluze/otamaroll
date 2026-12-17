import { useEffect, useState, useSyncExternalStore } from 'react'
import { player } from '../audio/player'

/** Whether the player is running (event-driven). */
export function useIsPlaying() {
  return useSyncExternalStore(
    (fn) => player.subscribe(fn),
    () => player.isPlaying,
  )
}

/** Current song time, refreshed with requestAnimationFrame (UI throttled to ~20 fps). */
export function useSongTime() {
  const [time, setTime] = useState(() => player.visualTime())
  useEffect(() => {
    let raf = 0
    let last = 0
    const loop = (now: number) => {
      if (now - last > 50) {
        last = now
        setTime(player.visualTime())
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return time
}

export function formatTime(t: number) {
  const s = Math.max(0, t)
  const m = Math.floor(s / 60)
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`
}
