import { articulation } from './articulation'
import * as Tone from 'tone'
import { midiToFreq } from '../core/pitch'
import type { Chart, ChartNote } from '../core/types'
import { createGuideVoice, type GuideTimbre, type GuideVoice } from './timbre'

export interface LoopRange {
  a: number
  b: number
}

const LOOKAHEAD = 0.12 // seconds of audio time scheduled ahead
const TICK_MS = 25
const COUNT_IN_CLICKS = 4

/**
 * Playback clock + guide audio. The audio context clock is the master:
 * the railway reads `visualTime()` every frame, so picture and sound cannot drift.
 * Song time is in seconds at 1x tempo; `rate` scales how fast it advances.
 */
export class Player {
  private notes: ChartNote[] = []
  private bpm = 120
  private countInStep = 0.5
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

  private voice: GuideVoice | null = null
  private timbre: GuideTimbre = 'otamatone'
  private tailRoom = 0
  private click: Tone.Synth | null = null
  private guideGain: Tone.Gain | null = null
  private guideVolume = 0.6
  private guideMuted = false
  private guideSuppressed = false

  private listeners = new Set<() => void>()

  /* ---------- setup ---------- */

  setChart(chart: Chart | null) {
    this.stop()
    this.loadNotes(chart)
    this.loop = null
    this.pausedAt = 0
    this.emit()
  }

  /** Swaps the notes in place (editor): the playhead stays where it is. */
  updateChart(chart: Chart) {
    const at = this.visualTime()
    const wasPlaying = this.playing
    this.halt()
    this.loadNotes(chart)
    this.pausedAt = Math.max(0, at)
    if (wasPlaying) this.startAt(this.pausedAt)
    this.emit()
  }

  private loadNotes(chart: Chart | null) {
    this.notes = chart ? [...chart.notes].sort((a, b) => a.time - b.time) : []
    this.bpm = chart?.bpm ?? 120
    const last = this.notes[this.notes.length - 1]
    this.endTime = last ? last.time + last.duration : 0
  }

  /** Extra seconds past the last note that can be scrolled to (room to write in the editor). */
  setTailRoom(seconds: number) {
    this.tailRoom = seconds
    this.emit()
  }

  setTimbre(timbre: GuideTimbre) {
    if (timbre === this.timbre) return
    this.timbre = timbre
    if (!this.voice) return
    this.voice.dispose()
    this.voice = createGuideVoice(timbre, this.guideGain!)
  }

  /** A short phrase to hear the guide's timbre (settings). */
  async previewPhrase() {
    await Tone.start()
    this.ensureAudio()
    if (this.playing) return
    const phrase: [number, number][] = [[67, 0.35], [72, 0.35], [76, 0.35], [79, 0.8], [76, 0.3], [72, 0.9]]
    let at = this.audioNow() + 0.05
    for (const [midi, dur] of phrase) {
      this.voice!.play(midiToFreq(midi), dur - 0.02, at)
      at += dur
    }
  }

  /** Plays one note now (editor feedback), even while paused. */
  async preview(midi: number, seconds = 0.3) {
    await Tone.start()
    this.ensureAudio()
    if (this.playing) return
    this.voice!.play(midiToFreq(midi + this.transpose), seconds, this.audioNow() + 0.01)
  }

  async previewNote(notes: ChartNote[], index: number) {
    const note = notes[index]
    if (!note) return
    const next = notes[index + 1]
    const fx = articulation(note, next, this.rate)
    if (!fx) return this.preview(note.midi)
    await Tone.start()
    this.ensureAudio()
    if (this.playing) return
    const duration = Math.max(0.55, Math.min(1.5, fx.duration))
    const sample = articulation({ ...note, duration }, next && { ...next, time: note.time + duration }, 1)
    this.voice!.play(midiToFreq(note.midi + this.transpose), duration, this.audioNow() + 0.01, sample)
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

  /** Scrollable length: the song plus the editor's tail room. */
  get duration() {
    return this.endTime + this.tailRoom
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
    if (this.voice) return
    this.guideGain = new Tone.Gain(this.guideMuted || this.guideSuppressed ? 0 : this.guideVolume).toDestination()
    this.voice = createGuideVoice(this.timbre, this.guideGain)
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
    if (opts.countIn ?? this.countIn) {
      // Keep four preparation clicks even for short pickup bars. At fast
      // tempos count whole multiples of the beat, keeping the first note on time.
      const beat = this.secondsPerBeat
      this.countInStep = beat * Math.max(1, Math.ceil((0.4 * this.rate) / beat - 1e-9))
      this.startAt(from - COUNT_IN_CLICKS * this.countInStep, from)
    } else this.startAt(from)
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

  /** Cap the display during audio startup and output latency compensation. */
  countInNumber(time: number) {
    if (this.countInTarget === null || time >= this.countInTarget) return 0
    return Math.min(COUNT_IN_CLICKS, Math.ceil((this.countInTarget - time) / this.countInStep))
  }

  /** Song time before which notes are silent (the running count-in), or null. */
  get countInEnd() {
    return this.countInTarget
  }

  /** Count-in clicks are scheduled lazily like notes, so tempo changes apply to them too. */
  private scheduleClicks(from: number, horizon: number, now: number) {
    if (this.countInTarget === null) return
    for (let i = 0; i < COUNT_IN_CLICKS; i++) {
      const songT = this.countInTarget - (COUNT_IN_CLICKS - i) * this.countInStep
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
    const clamped = Math.max(0, Math.min(t, this.duration))
    if (this.playing) {
      this.voice?.release()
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
    this.voice?.release()
  }

  private tick() {
    if (!this.playing) return
    const now = this.audioNow()
    const songNow = this.songTimeAtAudio(now)

    if (this.loop && songNow >= this.loop.b) {
      this.voice?.release()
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
      const fx = articulation(n, this.notes[this.nextNoteIdx], this.rate)
      const length = fx?.slide?.end ?? n.duration / this.rate
      const limit = this.loop ? (this.loop.b - n.time) / this.rate : Infinity
      const dur = Math.max(0.03, Math.min(length, limit) - (fx?.slide ? 0 : 0.01))
      this.voice?.play(midiToFreq(n.midi + this.transpose), dur, start, fx)
    }
    this.scheduledUntil = horizon
  }

  private emit() {
    this.listeners.forEach((fn) => fn())
  }
}

export const player = new Player()
