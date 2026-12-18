import { MicPitch } from '../audio/micPitch'
import { player } from '../audio/player'
import { Scorer, type NoteStatus, type ScoreSettings, type ScoreStats } from '../core/scoring'
import type { Chart, ChartNote } from '../core/types'

export interface PracticeSnapshot {
  listening: boolean
  /** Fractional midi heard right now, or null. */
  detected: number | null
  /** Index of the note the clock is held at (wait mode), or null. */
  waiting: number | null
  stats: ScoreStats | null
  /** Set when the song reached its end with the mic on. */
  ended: boolean
}

export interface PracticeConfig {
  chart: Chart
  transpose: number
  settings: ScoreSettings
  waitMode: boolean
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

  private snap: PracticeSnapshot = { listening: false, detected: null, waiting: null, stats: null, ended: false }

  get snapshot() {
    return this.snap
  }

  get statuses(): NoteStatus[] | null {
    return this.snap.listening ? (this.scorer?.status ?? null) : null
  }

  get octaveStrict() {
    return this.config?.settings.octaveStrict ?? false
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
      this.update({ waiting: null, ended: false })
    } else {
      this.scorer?.setSettings(config.settings)
    }
    if (prev?.waitMode && !config.waitMode && this.snap.waiting !== null) {
      this.update({ waiting: null })
      void player.play({ countIn: false })
    }
  }

  async start() {
    if (this.mic) return
    const mic = new MicPitch()
    await mic.start()
    this.mic = mic
    this.scorer?.resetFrom(0)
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
    cancelAnimationFrame(this.raf)
    this.mic?.stop()
    this.mic = null
    this.update({ listening: false, detected: null, waiting: null, ended: false })
  }

  /** Clears the score (new attempt). */
  restart() {
    this.scorer?.resetFrom(0)
    this.update({ ended: false, waiting: null, stats: this.scorer?.stats() ?? null })
  }

  dismissResult() {
    this.update({ ended: false })
  }

  private tick(now: number) {
    if (!this.mic || !this.scorer || !this.config) return
    const dt = Math.min(0.1, (now - this.lastNow) / 1000)
    this.lastNow = now
    const reading = this.mic.read()
    const detected = reading ? reading.midi : null
    let t = player.visualTime()
    const playing = player.isPlaying

    // Seek back or loop restart: judge that part again.
    if (t < this.lastT - 0.25) this.scorer.resetFrom(t)
    // Seek forward, or playback (re)started: what is behind was not played.
    if (t > this.lastT + 0.25 || (playing && !this.wasPlaying)) this.scorer.skipBefore(t)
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
    }

    if (waiting !== null && this.scorer.status[waiting] === 'hit') {
      waiting = null
      if (!player.isPlaying) void player.play({ countIn: false })
    }

    // Natural end of the song (not a pause, not a hold).
    let ended = this.snap.ended
    if (this.wasPlaying && !player.isPlaying && waiting === null && t >= player.duration - 1e-3) {
      ended = this.scorer.stats().judged > 0
    }
    this.wasPlaying = player.isPlaying

    const changed = ended !== this.snap.ended || waiting !== this.snap.waiting
    this.snap = { ...this.snap, detected, waiting, ended }
    if (changed || now - this.lastEmit > 90) {
      this.lastEmit = now
      this.update({ stats: this.scorer.stats() })
    }
  }

  private update(patch: Partial<PracticeSnapshot>) {
    this.snap = { ...this.snap, ...patch }
    this.listeners.forEach((fn) => fn())
  }
}

export const practice = new Practice()
