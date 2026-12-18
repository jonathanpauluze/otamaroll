import * as Tone from 'tone'
import { midiToFreq } from '../core/pitch'
import type { Chart, ChartNote } from '../core/types'

export interface LoopRange {
  a: number
  b: number
}

const LOOKAHEAD = 0.12 // seconds of audio time scheduled ahead
const TICK_MS = 25

/**
 * Playback clock + guide audio. The audio context clock is the master:
 * the railway reads `visualTime()` every frame, so picture and sound cannot drift.
 * Song time is in seconds at 1x tempo; `rate` scales how fast it advances.
 */
export class Player {
  private notes: ChartNote[] = []
  private bpm = 120
  private beatsPerBar = 4
  private endTime = 0

  private playing = false
  private pausedAt = 0
  private anchorAudio = 0
  private anchorSong = 0
  private scheduledUntil = 0
  private nextNoteIdx = 0
  private timer: ReturnType<typeof setInterval> | null = null

  private rate = 1
  private transpose = 0
  private loop: LoopRange | null = null
  private countIn = true
  /** Song time where the running count-in ends (null when not counting in). */
  private countInTarget: number | null = null

  private synth: Tone.Synth | null = null
  private click: Tone.Synth | null = null
  private guideGain: Tone.Gain | null = null
  private guideVolume = 0.6
  private guideMuted = false
  private guideSuppressed = false

  private listeners = new Set<() => void>()

  /* ---------- setup ---------- */

  setChart(chart: Chart | null) {
    this.stop()
    this.notes = chart ? [...chart.notes].sort((a, b) => a.time - b.time) : []
    this.bpm = chart?.bpm ?? 120
    this.beatsPerBar = chart?.timeSignature[0] ?? 4
    const last = this.notes[this.notes.length - 1]
    this.endTime = last ? last.time + last.duration : 0
    this.loop = null
    this.pausedAt = 0
    this.emit()
  }

  setRate(rate: number) {
    this.reanchor()
    this.rate = rate
  }

  setTranspose(semitones: number) {
    this.transpose = semitones
  }

  setLoop(loop: LoopRange | null) {
    this.loop = loop && loop.b > loop.a ? loop : null
  }

  setCountIn(on: boolean) {
    this.countIn = on
  }

  setGuide(volume: number, muted: boolean) {
    this.guideVolume = volume
    this.guideMuted = muted
    this.applyGuideGain()
  }

  get duration() {
    return this.endTime
  }

  get isPlaying() {
    return this.playing
  }

  get currentRate() {
    return this.rate
  }

  get secondsPerBeat() {
    return 60 / this.bpm
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /* ---------- clock ---------- */

  private audioNow() {
    return Tone.getContext().rawContext.currentTime
  }

  /** Song time of what is being heard right now (compensates output latency). */
  visualTime(): number {
    if (!this.playing) return this.pausedAt
    const ctx = Tone.getContext().rawContext as AudioContext
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0)
    return this.anchorSong + (this.audioNow() - latency - this.anchorAudio) * this.rate
  }

  private songTimeAtAudio(audioTime: number) {
    return this.anchorSong + (audioTime - this.anchorAudio) * this.rate
  }

  private audioTimeAtSong(songTime: number) {
    return this.anchorAudio + (songTime - this.anchorSong) / this.rate
  }

  private reanchor() {
    if (!this.playing) return
    const now = this.audioNow()
    this.anchorSong = this.songTimeAtAudio(now)
    this.anchorAudio = now
    // What is already scheduled stays scheduled; never schedule it twice.
    this.scheduledUntil = Math.max(this.scheduledUntil, this.anchorSong)
    this.nextNoteIdx = this.firstNoteAtOrAfter(Math.max(this.scheduledUntil, this.countInTarget ?? -Infinity))
  }

  private firstNoteAtOrAfter(t: number) {
    let lo = 0
    let hi = this.notes.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.notes[mid].time < t - 1e-6) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  /* ---------- transport ---------- */

  private ensureAudio() {
    if (this.synth) return
    this.guideGain = new Tone.Gain(this.guideMuted || this.guideSuppressed ? 0 : this.guideVolume).toDestination()
    this.synth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.1, sustain: 0.7, release: 0.08 },
    }).connect(this.guideGain)
    this.click = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
      volume: -12,
    }).toDestination()
  }

  /** Starts playback; `countIn: false` resumes immediately (wait mode). */
  async play(opts: { countIn?: boolean } = {}) {
    if (this.playing) return
    await Tone.start()
    this.ensureAudio()
    let from = this.pausedAt
    if (from >= this.endTime) from = this.loop ? this.loop.a : 0
    if (opts.countIn ?? this.countIn) this.startAt(from - this.beatsPerBar * this.secondsPerBeat, from)
    else this.startAt(from)
    this.emit()
  }

  /**
   * Starts the clock at `songTime`. With `countInTarget`, the time before it is a
   * count-in: clicks only, the notes of that bar stay silent.
   */
  private startAt(songTime: number, countInTarget: number | null = null) {
    this.anchorAudio = this.audioNow() + 0.05
    this.anchorSong = songTime
    this.scheduledUntil = songTime
    this.countInTarget = countInTarget
    this.nextNoteIdx = this.firstNoteAtOrAfter(Math.max(songTime, countInTarget ?? -Infinity))
    this.playing = true
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS)
    this.tick()
  }

  /** Song seconds left in the running count-in (0 when none). */
  countInRemaining(time: number) {
    return this.countInTarget === null ? 0 : Math.max(0, this.countInTarget - time)
  }

  /** Song time before which notes are silent (the running count-in), or null. */
  get countInEnd() {
    return this.countInTarget
  }

  /** Count-in clicks are scheduled lazily like notes, so tempo changes apply to them too. */
  private scheduleClicks(from: number, horizon: number, now: number) {
    if (this.countInTarget === null) return
    const spb = this.secondsPerBeat
    for (let i = 0; i < this.beatsPerBar; i++) {
      const songT = this.countInTarget - (this.beatsPerBar - i) * spb
      if (songT < from - 1e-6 || songT >= horizon) continue
      this.click?.triggerAttackRelease(i === 0 ? 1760 : 1320, 0.04, Math.max(this.audioTimeAtSong(songT), now))
    }
  }

  pause() {
    if (!this.playing) return
    this.pausedAt = Math.max(0, this.visualTime())
    this.halt()
    this.emit()
  }

  /** Stops the clock exactly at song time `t` (wait mode: hold at a note). */
  holdAt(t: number) {
    if (!this.playing) return
    this.pausedAt = t
    this.halt()
    this.emit()
  }

  /** Mutes the guide without touching the user's volume (mic listening). */
  setGuideSuppressed(on: boolean) {
    this.guideSuppressed = on
    this.applyGuideGain()
  }

  private applyGuideGain() {
    if (!this.guideGain) return
    const off = this.guideMuted || this.guideSuppressed
    this.guideGain.gain.rampTo(off ? 0 : this.guideVolume, 0.05)
  }

  toggle() {
    return this.playing ? this.pause() : this.play()
  }

  stop() {
    this.halt()
    this.pausedAt = 0
    this.emit()
  }

  seek(t: number) {
    const clamped = Math.max(0, Math.min(t, this.endTime))
    if (this.playing) {
      this.synth?.triggerRelease()
      this.startAt(clamped)
    } else {
      this.pausedAt = clamped
    }
    this.emit()
  }

  private halt() {
    this.playing = false
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.synth?.triggerRelease()
  }

  private tick() {
    if (!this.playing) return
    const now = this.audioNow()
    const songNow = this.songTimeAtAudio(now)

    if (this.loop && songNow >= this.loop.b) {
      this.synth?.triggerRelease()
      this.startAt(this.loop.a)
      return
    }
    if (!this.loop && songNow > this.endTime + 1) {
      this.halt()
      this.pausedAt = this.endTime
      this.emit()
      return
    }

    let horizon = this.songTimeAtAudio(now + LOOKAHEAD)
    if (this.loop) horizon = Math.min(horizon, this.loop.b)
    this.scheduleClicks(this.scheduledUntil, horizon, now)
    while (this.nextNoteIdx < this.notes.length && this.notes[this.nextNoteIdx].time < horizon) {
      const n = this.notes[this.nextNoteIdx++]
      if (n.time < this.scheduledUntil - 1e-6) continue
      const start = Math.max(this.audioTimeAtSong(n.time), now)
      let end = n.time + n.duration
      if (this.loop) end = Math.min(end, this.loop.b)
      const dur = Math.max(0.03, (end - n.time) / this.rate - 0.01)
      this.synth?.triggerAttackRelease(midiToFreq(n.midi + this.transpose), dur, start)
    }
    this.scheduledUntil = horizon
  }

  private emit() {
    this.listeners.forEach((fn) => fn())
  }
}

export const player = new Player()
