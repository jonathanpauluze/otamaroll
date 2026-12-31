import { articulation } from '../audio/articulation'
import { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'
import { player } from '../audio/player'
import { createGuideVoice } from '../audio/timbre'
import type { LibrarySong } from '../core/library'
import { midiToFreq } from '../core/pitch'
import { activeRange, comfortRange } from '../core/profile'
import { autoFitShift } from '../core/transpose'
import { activeProfile, useStore } from '../state/store'

export function useSongPreview() {
  const [playing, setPlaying] = useState('')
  const cancel = useRef<AbortController | null>(null)
  useEffect(() => () => cancel.current?.abort(), [])

  function stop() {
    cancel.current?.abort()
    setPlaying('')
  }

  async function toggle(song: LibrarySong) {
    stop()
    if (song.id === playing) return
    player.pause()
    const controller = new AbortController()
    cancel.current = controller
    const { signal } = controller
    setPlaying(song.id)
    try {
      await Tone.start()
      if (signal.aborted) return
      const state = useStore.getState()
      const profile = activeProfile(state)
      const notes = song.chart.notes
      const shift = autoFitShift(notes, comfortRange(profile), activeRange(profile))
      const gain = new Tone.Gain(state.guideVolume).toDestination()
      const voice = createGuideVoice(state.guideTimbre, gain)
      let timer: number
      signal.addEventListener('abort', () => {
        window.clearTimeout(timer)
        voice.dispose()
        gain.dispose()
      }, { once: true })
      const start = Tone.now() + 0.04
      let end = 0
      for (const [index, note] of notes.entries()) {
        const at = note.time - notes[0].time
        if (at >= 6) break
        const fx = articulation(note, notes[index + 1], 1)
        const length = Math.min(fx?.slide?.end ?? note.duration, 6 - at)
        voice.play(midiToFreq(note.midi + shift), length, start + at, fx)
        end = at + length
      }
      timer = window.setTimeout(stop, (end + 0.3) * 1000)
    } catch {
      if (!signal.aborted) stop()
    }
  }
  return { playing, toggle, stop }
}
