import { SLIDE_START, VIBRATO_HZ } from '../core/techniques'
import type { ChartNote } from '../core/types'

export interface Articulation {
  duration: number
  rate: number
  vibrato?: boolean
  wah?: boolean
  slide?: { start: number; end: number; cents: number }
}

// All offsets are in playback seconds. A slide can bridge a gap between notes.
export function articulation(note: ChartNote, next: ChartNote | undefined, rate: number): Articulation | undefined {
  if (!note.slide && !note.wah && !note.vibrato) return
  const duration = note.duration / rate
  const slide = note.slide && next && next.time > note.time && next.midi !== note.midi
    ? { start: duration * SLIDE_START, end: (next.time - note.time) / rate, cents: (next.midi - note.midi) * 100 }
    : undefined
  return { duration, rate, slide, wah: note.wah, vibrato: note.vibrato }
}

export interface Ramp {
  setValueAtTime(value: number, at: number): unknown
  linearRampToValueAtTime(value: number, at: number): unknown
}

export function schedulePitch(pitch: Ramp, fx: Articulation, at: number, length: number) {
  const { slide, duration } = fx
  const until = Math.min(length, slide?.start ?? duration)
  if (fx.vibrato) {
    const cycles = until * VIBRATO_HZ * fx.rate
    const steps = Math.min(4096, Math.max(2, Math.ceil(cycles * 8)))
    const depth = 32 * Math.min(1, until / 0.18)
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
    pitch.linearRampToValueAtTime(slide.cents * progress, at + end)
  }
}

export function scheduleWah(cutoff: Ramp, freq: number, at: number, length: number) {
  const closed = Math.min(3600, Math.max(350, freq * 1.15))
  const open = Math.min(12000, Math.max(2200, freq * 5))
  cutoff.setValueAtTime(closed, at)
  cutoff.linearRampToValueAtTime(open, at + length * 0.5)
  cutoff.linearRampToValueAtTime(closed, at + length)
}
