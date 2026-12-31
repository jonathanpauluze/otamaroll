import { MicPitch } from '../audio/micPitch'
import { player } from '../audio/player'
import { addAttempt, countsForRecord, loadRecords, saveRecords, songKey, type Attempt } from '../core/records'
import { DEFAULT_SCORE_SETTINGS, Scorer, starsFor, type NoteStatus, type ScoreSettings, type ScoreStats } from '../core/scoring'
import type { Chart, ChartNote } from '../core/types'

/** What the mic heard at a song time (fractional midi, or null for silence). */
export interface VoiceSample {
  t: number
  midi: number | null
}

/** How a finished run went; kept until the next run starts. */
export interface PracticeResult {
  stats: ScoreStats
  stars: 0 | 1 | 2 | 3
  /** Points mode, outside wait mode: this run has a score. */
  scored: boolean
  /** The run covered the song and went into the history. */
  counted: boolean
  isBest: boolean
  /** Best attempt before this one, if any. */
  previousBest: Attempt | null
  /** Song notes (transposed) with how each was judged, and the voice over them. */
  targets: ChartNote[]
  statuses: NoteStatus[]
  voice: VoiceSample[]
  octaveStrict: boolean
}

/** Gap between voice samples, in real seconds. */
const SAMPLE_EVERY = 0.04

export interface PracticeSnapshot {
  listening: boolean
  /** Fractional midi heard right now, or null. */
  detected: number | null
  /** Index of the note the clock is held at (wait mode), or null. */
  waiting: number | null
  stats: ScoreStats | null
  /** Set when the song reached its end with the mic on. */
  ended: boolean
  result: PracticeResult | null
}

export interface PracticeConfig {
  chart: Chart
  transpose: number
  settings: ScoreSettings
  waitMode: boolean
  /** Points, stars and records (off: plain hit count). */
  points: boolean
}

/**
 * Mic practice: listens, judges notes against the railway clock, and in wait mode
 * holds the clock at each note until it is played. Runs on requestAnimationFrame;
 * the railway and HUD read its state instead of re-rendering React each frame.
 */
export class Practice {
  private mic: MicPitch | null = null
  private scorer: Scorer | null = null
  private targets: ChartNote[] = []
  private config: PracticeConfig | null = null
  private raf = 0
  private lastNow = 0
  private lastT = 0
  private wasPlaying = false
  private lastEmit = 0
  private listeners = new Set<() => void>()
  private voice: VoiceSample[] = []
  private sinceSample = 0

  private snap: PracticeSnapshot = { listening: false, detected: null, waiting: null, stats: null, ended: false, result: null }

  get snapshot() {
    return this.snap
  }

  get statuses(): NoteStatus[] | null {
    return this.snap.listening ? (this.scorer?.status ?? null) : null
  }

  get scoreSettings() {
    return this.config?.settings ?? DEFAULT_SCORE_SETTINGS
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  configure(config: PracticeConfig) {
    const prev = this.config
    this.config = config
    const notesChanged = !prev || prev.chart !== config.chart || prev.transpose !== config.transpose
    if (notesChanged) {
      this.targets = config.chart.notes.map((n) => ({ ...n, midi: n.midi + config.transpose }))
      this.scorer = new Scorer(this.targets, config.settings)
      this.voice = []
      this.update({ waiting: null, ended: false, result: null })
    } else {
      this.scorer?.setSettings(config.settings)
    }
    if (prev?.waitMode && !config.waitMode && this.snap.waiting !== null) {
      this.update({ waiting: null })
      void player.play({ countIn: false })
    }
  }

  private inputRequest = 0

  async start(deviceId: string, onEnded: () => void) {
    const request = ++this.inputRequest
    const mic = new MicPitch()
    try {
      await mic.start(deviceId, () => {
        if (this.mic === mic) onEnded()
      })
    } catch (error) {
      mic.stop()
      if (request === this.inputRequest) throw error
      return
    }
    if (request !== this.inputRequest) return mic.stop()
    this.mic?.stop()
    this.mic = mic
    // Switching inputs keeps the current attempt and its animation loop.
    if (this.snap.listening) return
    this.scorer?.resetFrom(0)
    this.voice = []
    this.lastNow = performance.now()
    this.lastT = player.visualTime()
    this.update({ listening: true, ended: false, stats: this.scorer?.stats() ?? null })
    const loop = (now: number) => {
      this.tick(now)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.inputRequest++
    cancelAnimationFrame(this.raf)
    this.mic?.stop()
    this.mic = null
    this.update({ listening: false, detected: null, waiting: null, ended: false })
  }

  /** Clears the score (new attempt). */
  restart() {
    this.scorer?.resetFrom(0)
    this.voice = []
    this.update({ ended: false, result: null, waiting: null, stats: this.scorer?.stats() ?? null })
  }

  dismissResult() {
    this.update({ ended: false })
  }

  private tick(now: number) {
    if (!this.mic || !this.scorer || !this.config) return
    const elapsed = (now - this.lastNow) / 1000
    const dt = Math.min(0.1, elapsed)
    this.lastNow = now
    const reading = this.mic.read()
    const detected = reading ? reading.midi : null
    let t = player.visualTime()
    const playing = player.isPlaying

    // At its natural end the player runs a little past the last note, then parks the
    // clock at the song's end: that step back is not a seek.
    const naturalEnd = this.wasPlaying && !playing && t >= player.duration - 1e-3
    // Seek back or loop restart: judge that part again.
    if (!naturalEnd && t < this.lastT - 0.25) {
      this.scorer.resetFrom(t)
      this.voice = this.voice.filter((v) => v.t < t)
    }
    // Seek forward, or playback (re)started: what is behind was not played.
    // A slow frame moves the clock by its own length: only a bigger jump is a seek.
    const expected = this.wasPlaying ? elapsed * player.currentRate : 0
    if (t > this.lastT + expected + 0.25 || (playing && !this.wasPlaying)) this.scorer.skipBefore(t)
    this.lastT = t

    let waiting = this.snap.waiting
    // The user moved away from the held note (seek while held): let go.
    if (waiting !== null && !playing && Math.abs(t - this.targets[waiting].time) > 0.01) waiting = null

    if (this.config.waitMode && playing) {
      const idx = this.scorer.waitingAt(t)
      if (idx !== null) {
        waiting = idx
        t = this.targets[idx].time
        player.holdAt(t)
      }
    }

    if (playing || waiting !== null) {
      this.scorer.update(t, detected, dt, player.currentRate, waiting !== null)
      this.sinceSample += dt
      if (this.sinceSample >= SAMPLE_EVERY) {
        this.sinceSample = 0
        this.voice.push({ t, midi: detected })
      }
    }

    if (waiting !== null && this.scorer.status[waiting] === 'hit') {
      waiting = null
      if (!player.isPlaying) void player.play({ countIn: false })
    }

    // Natural end of the song (not a pause, not a hold).
    let ended = this.snap.ended
    let result = this.snap.result
    if (naturalEnd && waiting === null) {
      ended = this.scorer.stats().judged > 0
      if (ended) result = this.finish()
    }
    this.wasPlaying = player.isPlaying

    const changed = ended !== this.snap.ended || waiting !== this.snap.waiting
    this.snap = { ...this.snap, detected, waiting, ended, result }
    if (changed || now - this.lastEmit > 90) {
      this.lastEmit = now
      this.update({ stats: this.scorer.stats() })
    }
  }

  /** Builds the result of a run that reached the end, and records it. */
  private finish(): PracticeResult {
    const scorer = this.scorer!
    const config = this.config!
    const stats = scorer.stats()
    const stars = starsFor(stats.percent)
    const scored = config.points && !config.waitMode
    const counted = scored && countsForRecord(stats.judged, stats.total)
    const key = songKey(config.chart.notes)
    const records = loadRecords()
    const previousBest = records[key]?.best ?? null
    let isBest = false
    if (counted) {
      const added = addAttempt(records, key, { score: stats.score, percent: stats.percent, stars, at: Date.now() })
      saveRecords(added.records)
      isBest = added.isBest
    }
    return {
      stats,
      stars,
      scored,
      counted,
      isBest,
      previousBest,
      targets: this.targets,
      statuses: [...scorer.status],
      voice: this.voice,
      octaveStrict: config.settings.octaveStrict,
    }
  }

  private update(patch: Partial<PracticeSnapshot>) {
    this.snap = { ...this.snap, ...patch }
    this.listeners.forEach((fn) => fn())
  }
}

export const practice = new Practice()
