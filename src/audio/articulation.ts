import { slideStart, slideProgress, vibratoSettings, wahCycles, wahOpening } from '../core/techniques'
import type { ChartNote } from '../core/types'

export interface Articulation {
  duration: number
  rate: number
  vibrato?: ReturnType<typeof vibratoSettings>
  wah?: Pick<ChartNote, 'wahMotion' | 'wahDepth'>
  slide?: { start: number; end: number; cents: number; curve: ChartNote['slideCurve'] }
}

// All offsets are in playback seconds. A slide can bridge a gap between notes.
export function articulation(note: ChartNote, next: ChartNote | undefined, rate: number): Articulation | undefined {
  if (!note.slide && !note.wah && !note.vibrato) return
  const duration = note.duration / rate
  const slide = note.slide && next && next.time > note.time && next.midi !== note.midi
    ? { start: duration * slideStart(note), curve: note.slideCurve, end: (next.time - note.time) / rate, cents: (next.midi - note.midi) * 100 }
    : undefined
  return { duration, rate, slide, wah: note.wah ? { wahMotion: note.wahMotion, wahDepth: note.wahDepth } : undefined,
    vibrato: note.vibrato ? vibratoSettings(note) : undefined }
}

export interface Ramp {
  setValueAtTime(value: number, at: number): unknown
  linearRampToValueAtTime(value: number, at: number): unknown
}

export function schedulePitch(pitch: Ramp, fx: Articulation, at: number, length: number) {
  const { slide, duration } = fx
  const until = Math.min(length, slide?.start ?? duration)
  if (fx.vibrato) {
    const cycles = until * fx.vibrato.hz * fx.rate
    const steps = Math.min(4096, Math.max(2, Math.ceil(cycles * 8)))
    const depth = fx.vibrato.cents * Math.min(1, until / 0.18)
    for (let i = 1; i <= steps; i++) {
      const phase = i / steps
      const cents = i === steps ? 0 : depth * Math.sin(phase * cycles * 2 * Math.PI)
      pitch.linearRampToValueAtTime(cents, at + until * phase)
    }
  }
  if (slide && length > slide.start && slide.end > slide.start) {
    const end = Math.min(length, slide.end)
    const progress = (end - slide.start) / (slide.end - slide.start)
    pitch.setValueAtTime(0, at + slide.start)
    // Sample only the played part of the curve when a loop cuts the slide short.
    const steps = slide.curve === 'smooth' ? 32 : 1
    for (let i = 1; i <= steps; i++) {
      const fraction = i / steps
      const cents = slide.cents * slideProgress(progress * fraction, slide.curve)
      pitch.linearRampToValueAtTime(cents, at + slide.start + (end - slide.start) * fraction)
    }
  }
}

// The recorded mouth opening brings out the body and the speaker's nasal edge.
// Only attenuate the closed mouth since the base voice already emphasizes both bands.
export function scheduleWah(body: Ramp, edge: Ramp, at: number, duration: number, span: number, options: Articulation['wah'] = {}) {
  const length = Math.min(duration, span)
  if (length <= 0) return
  const initial = wahOpening(0, options)
  body.setValueAtTime(10 * (initial - 1), at)
  edge.setValueAtTime(13 * (initial - 1), at)
  const steps = 24 * wahCycles(options)
  for (let i = 1; i <= steps; i++) {
    const elapsed = length * i / steps
    const open = wahOpening(elapsed / duration, options)
    body.linearRampToValueAtTime(10 * (open - 1), at + elapsed)
    edge.linearRampToValueAtTime(13 * (open - 1), at + elapsed)
  }
}
