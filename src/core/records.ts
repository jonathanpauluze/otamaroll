import type { ChartNote } from './types'

/** One finished attempt at a song. */
export interface Attempt {
  score: number
  percent: number
  stars: 0 | 1 | 2 | 3
  /** Epoch milliseconds. */
  at: number
}

export interface SongRecord {
  best: Attempt
  /** Most recent first. */
  recent: Attempt[]
}

export type Records = Record<string, SongRecord>

const RECENT_MAX = 10
const STORAGE_KEY = 'otamaroll-records'

/**
 * A song's key is the shape of its melody, not its title: a built-in song keeps its
 * record when the language changes, and an edited chart starts over.
 */
export function songKey(notes: ChartNote[]): string {
  let h = 0x811c9dc5
  const feed = (n: number) => {
    h ^= n
    h = Math.imul(h, 0x01000193) >>> 0
  }
  for (const n of notes) {
    feed(Math.round(n.midi))
    feed(Math.round(n.time * 1000))
    feed(Math.round(n.duration * 1000))
  }
  return `${notes.length}-${h.toString(36)}`
}

/** Adds an attempt; returns the new records and whether it beat the best score. */
export function addAttempt(records: Records, key: string, attempt: Attempt): { records: Records; isBest: boolean } {
  const prev = records[key]
  const isBest = !prev || attempt.score > prev.best.score
  const rec: SongRecord = {
    best: isBest ? attempt : prev.best,
    recent: [attempt, ...(prev?.recent ?? [])].slice(0, RECENT_MAX),
  }
  return { records: { ...records, [key]: rec }, isBest }
}

/** Only a run that played (nearly) the whole song counts toward the record. */
export function countsForRecord(judged: number, total: number) {
  return total > 0 && judged >= total * 0.9
}

export function loadRecords(): Records {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Records) : {}
  } catch {
    return {}
  }
}

export function saveRecords(records: Records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  } catch {
    // Storage full or blocked (private mode): the record just is not kept.
  }
}
