import { player } from '../audio/player'
import { useIsPlaying, useSongTime } from './usePlayback'

/** Shows 4·3·2·1 while the count-in runs (song time before the chosen start). */
export function CountInOverlay() {
  const playing = useIsPlaying()
  const time = useSongTime()
  const remaining = player.countInRemaining(time)
  if (!playing || remaining <= 0) return null
  const beats = Math.ceil(remaining / player.secondsPerBeat)
  return (
    <div className="countin" aria-live="polite">
      {beats}
    </div>
  )
}
