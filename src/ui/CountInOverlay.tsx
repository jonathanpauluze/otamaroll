import { player } from '../audio/player'
import { useIsPlaying, useSongTime } from './usePlayback'

/** Shows 4·3·2·1 while the count-in runs (song time before the chosen start). */
export function CountInOverlay() {
  const playing = useIsPlaying()
  const time = useSongTime()
  const beats = player.countInNumber(time)
  if (!playing || !beats) return null
  return (
    <div className="countin" aria-live="polite">
      {beats}
    </div>
  )
}
