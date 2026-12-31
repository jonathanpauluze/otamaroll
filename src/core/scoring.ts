import type { ChartNote } from './types'

/** `skipped`: jumped over (seek), not counted either way. */
export type NoteStatus = 'pending' | 'hit' | 'miss' | 'skipped'

export interface ScoreSettings {
  /** Max distance from the target, in cents. */
  toleranceCents: number
  /** When false, the right note in any octave counts. */
  octaveStrict: boolean
  /** How long the pitch must be held to count, in real milliseconds. */
  holdMs: number
}

export const DEFAULT_SCORE_SETTINGS: ScoreSettings = { toleranceCents: 40, octaveStrict: false, holdMs: 80 }

/** Timing slack in real seconds (mic detection lags ~80 ms). */
const EARLY = 0.15
const LATE = 0.2

/** Signed distance in semitones from `detected` to `target` (folded to ±6 when octave-agnostic). */
export function pitchDistance(detected: number, target: number, octaveStrict: boolean): number {
  const d = detected - target
  if (octaveStrict) return d
  return ((((d + 6) % 12) + 12) % 12) - 6
}

export function pitchMatches(detected: number, target: number, s: ScoreSettings): boolean {
  // Fractional MIDI values can put an exact boundary a few trillionths of a cent over.
  const cents = Math.abs(pitchDistance(detected, target, s.octaveStrict)) * 100
  return cents <= s.toleranceCents + 1e-9
}

export interface ScoreStats {
  hits: number
  misses: number
  judged: number
  total: number
  streak: number
  bestStreak: number
  /** 0..100, over judged notes. */
  percent: number
  /** Points: each hit is worth 50–100 by how close it was, times the combo multiplier. */
  score: number
  /** Combo multiplier the next hit gets (1–4). */
  multiplier: number
}

/** Hits in a row needed for each step of the multiplier. */
export const COMBO_STEP = 8
export const MAX_MULTIPLIER = 4

export function multiplierFor(streak: number) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / COMBO_STEP))
}

/** Points for one hit: 100 dead on, 50 at the edge of the tolerance. */
export function hitPoints(centsOff: number, toleranceCents: number) {
  const accuracy = 1 - Math.min(1, Math.abs(centsOff) / Math.max(1, toleranceCents))
  return Math.round(50 + 50 * accuracy)
}

/** Percent of notes hit needed for 1, 2 and 3 stars. */
export const STAR_THRESHOLDS = [50, 75, 90] as const

export function starsFor(percent: number): 0 | 1 | 2 | 3 {
  return STAR_THRESHOLDS.filter((p) => percent >= p).length as 0 | 1 | 2 | 3
}

/**
 * Judges each note of a chart against the live pitch. Notes are `targets`
 * (already transposed), in chart order, so index i matches the railway's sprites.
 */
export class Scorer {
  readonly status: NoteStatus[]
  private run: number[]
  /** Sum of |cents off| over the frames of the current run (for the hit's accuracy). */
  private runCents: number[]
  private runFrames: number[]
  /** Points each note earned (0 unless hit). */
  readonly points: number[]
  private targets: ChartNote[]
  private settings: ScoreSettings
  private streak = 0
  private bestStreak = 0

  constructor(targets: ChartNote[], settings: ScoreSettings = DEFAULT_SCORE_SETTINGS) {
    this.targets = targets
    this.settings = settings
    this.status = targets.map(() => 'pending')
    this.run = targets.map(() => 0)
    this.runCents = targets.map(() => 0)
    this.runFrames = targets.map(() => 0)
    this.points = targets.map(() => 0)
  }

  setSettings(settings: ScoreSettings) {
    this.settings = settings
  }

  /**
   * @param t song time
   * @param detected fractional midi from the mic, or null for silence
   * @param dtReal real seconds since the last update
   * @param rate playback rate (slack windows are in real seconds)
   * @param holding wait mode: the clock is stopped at a note, so nothing is missed
   */
  update(t: number, detected: number | null, dtReal: number, rate: number, holding = false) {
    const early = EARLY * rate
    const late = LATE * rate
    for (let i = 0; i < this.targets.length; i++) {
      const n = this.targets[i]
      if (n.time - early > t) break
      if (this.status[i] !== 'pending') continue
      const end = n.time + n.duration
      if (!holding && t > end + late) {
        this.judge(i, 'miss')
        continue
      }
      if (detected !== null && pitchMatches(detected, n.midi, this.settings)) {
        this.run[i] += dtReal
        this.runCents[i] += Math.abs(pitchDistance(detected, n.midi, this.settings.octaveStrict)) * 100
        this.runFrames[i]++
        // Very short notes (fast passages) need less hold, but at least 30 ms.
        const need = holding
          ? this.settings.holdMs / 1000
          : Math.max(0.03, Math.min(this.settings.holdMs / 1000, (n.duration / rate) * 0.5))
        if (this.run[i] >= need) this.judge(i, 'hit')
      } else {
        this.clearRun(i)
      }
    }
  }

  private clearRun(i: number) {
    this.run[i] = 0
    this.runCents[i] = 0
    this.runFrames[i] = 0
  }

  /** First note that reached the hit line but was not played yet (wait mode). */
  waitingAt(t: number): number | null {
    for (let i = 0; i < this.targets.length; i++) {
      const n = this.targets[i]
      if (n.time > t + 1e-6) return null
      if (this.status[i] === 'pending') return i
    }
    return null
  }

  /** Notes that start before `t` and were not judged are left out (seek forward, start mid-song). */
  skipBefore(t: number) {
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i].time >= t - 1e-6) break
      if (this.status[i] === 'pending') this.status[i] = 'skipped'
    }
  }

  /** Clears judgements from song time `t` on (seek back, loop restart); from the top, a new attempt. */
  resetFrom(t: number) {
    if (!this.targets.length || t <= this.targets[0].time) this.bestStreak = 0
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i].time + this.targets[i].duration >= t) {
        this.status[i] = 'pending'
        this.points[i] = 0
        this.clearRun(i)
      }
    }
    this.streak = 0
  }

  stats(): ScoreStats {
    let hits = 0
    let misses = 0
    let score = 0
    for (let i = 0; i < this.status.length; i++) {
      const s = this.status[i]
      if (s === 'hit') hits++
      else if (s === 'miss') misses++
      score += this.points[i]
    }
    const judged = hits + misses
    return {
      hits,
      misses,
      judged,
      total: this.targets.length,
      streak: this.streak,
      bestStreak: this.bestStreak,
      percent: judged ? Math.round((hits / judged) * 100) : 0,
      score,
      multiplier: multiplierFor(this.streak),
    }
  }

  private judge(i: number, s: 'hit' | 'miss') {
    this.status[i] = s
    if (s === 'hit') {
      const cents = this.runFrames[i] ? this.runCents[i] / this.runFrames[i] : 0
      this.points[i] = hitPoints(cents, this.settings.toleranceCents) * multiplierFor(this.streak)
      this.streak++
      this.bestStreak = Math.max(this.bestStreak, this.streak)
    } else {
      this.streak = 0
    }
  }
}
