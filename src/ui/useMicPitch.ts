import { useEffect, useRef, useState } from 'react'
import { MicPitch, type PitchReading } from '../audio/micPitch'
import { useStore } from '../state/store'
import { t } from '../i18n'

const STABLE_MS = 350

export interface MicState {
  on: boolean
  error: string | null
  reading: PitchReading | null
  /** Note held steadily for a moment (rounded midi), or null. */
  stableNote: number | null
  toggle: () => void
}

/** Live pitch from the microphone while `on`; also reports a "held" note. */
export function useMicPitch(): MicState {
  const deviceId = useStore(s => s.micDeviceId)
  const [on, setOn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<PitchReading | null>(null)
  const [stableNote, setStableNote] = useState<number | null>(null)
  const micRef = useRef<MicPitch | null>(null)

  useEffect(() => {
    if (!on) return
    let raf = 0
    let cancelled = false
    let candidate: number | null = null
    let since = 0
    const mic = new MicPitch()
    micRef.current = mic

    mic
      .start(deviceId, () => {
        if (cancelled) return
        setError(t.micUnavailable)
        setOn(false)
      })
      .then(() => {
        if (cancelled) return mic.stop()
        const loop = (now: number) => {
          if (cancelled) return
          const r = mic.read()
          setReading(r)
          const note = r ? Math.round(r.midi) : null
          if (note !== candidate) {
            candidate = note
            since = now
          } else if (note !== null && now - since >= STABLE_MS) {
            setStableNote(note)
          }
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error && e.name === 'NotAllowedError' ? t.micDenied : t.micUnavailable)
        setOn(false)
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      mic.stop()
      micRef.current = null
      setReading(null)
    }
  }, [on, deviceId])

  const toggle = () => {
    if (!on) {
      if (!window.isSecureContext || !MicPitch.supported()) {
        setError(t.micNeedsHttps)
        return
      }
      setError(null)
      setStableNote(null)
    }
    setOn(!on)
  }

  return { on, error, reading, stableNote, toggle }
}
