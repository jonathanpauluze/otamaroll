import { cleanSlides, readTechniques } from './techniques'
import type { Chart, ChartNote } from './types'

/** Grid subdivisions offered by the editor: 1/4, 1/8 and 1/16 notes. */
export type GridDiv = 4 | 8 | 16
export const GRID_DIVS: GridDiv[] = [4, 8, 16]

/** Length in seconds of one grid cell (the chart's BPM counts quarter notes). */
export function gridStep(bpm: number, div: GridDiv): number {
  return (60 / bpm) * (4 / div)
}

/** Snaps a time to the grid line at or before it (clicking inside a cell picks that cell). */
export function snapFloor(t: number, step: number): number {
  return Math.max(0, Math.floor(t / step + 1e-6) * step)
}

/** Snaps a time to the nearest grid line. */
export function snapRound(t: number, step: number): number {
  return Math.max(0, Math.round(t / step) * step)
}

const EPS = 1e-6
const MIN_DUR = 0.02

/**
 * Sorts notes and keeps the chart monophonic. The note at `keep` (an index into
 * the input) wins: notes it overlaps get trimmed, or removed when nothing is left.
 * Returns the notes and the new index of the kept note.
 */
export function normalizeNotes(notes: ChartNote[], keep: number | null = null): { notes: ChartNote[]; index: number | null } {
  const tagged = notes.map((n, i) => ({ n: { ...n }, kept: i === keep }))
  const winner = tagged.find((x) => x.kept)?.n ?? null
  let list = tagged
  if (winner) {
    const ws = winner.time
    const we = winner.time + winner.duration
    list = []
    for (const x of tagged) {
      if (x.kept) {
        list.push(x)
        continue
      }
      const s = x.n.time
      const e = x.n.time + x.n.duration
      if (e <= ws + EPS || s >= we - EPS) list.push(x) // no overlap
      else if (s < ws - EPS) {
        // Starts before the winner: cut it where the winner starts.
        x.n.duration = ws - s
        if (x.n.duration >= MIN_DUR) list.push(x)
      }
      // Starting inside the winner: removed.
    }
  }
  list.sort((a, b) => a.n.time - b.n.time || (a.kept ? -1 : b.kept ? 1 : 0))
  // Any remaining overlap (e.g. imported data): the earlier note ends where the next starts.
  const out: ChartNote[] = []
  let index: number | null = null
  for (const x of list) {
    const prev = out[out.length - 1]
    if (prev && x.n.time < prev.time + prev.duration - EPS) {
      if (x.n.time - prev.time < MIN_DUR) continue
      prev.duration = x.n.time - prev.time
    }
    if (x.kept) index = out.length
    out.push(x.n)
  }
  return { notes: cleanSlides(out), index }
}

/** Adds a note; it replaces whatever it overlaps. */
export function addNote(notes: ChartNote[], note: ChartNote) {
  return normalizeNotes([...notes, note], notes.length)
}

/** Replaces note `index` (moved or resized); it wins over what it now overlaps. */
export function replaceNote(notes: ChartNote[], index: number, note: ChartNote) {
  const next = notes.slice()
  next[index] = note
  return normalizeNotes(next, index)
}

export function deleteNote(notes: ChartNote[], index: number): ChartNote[] {
  const next = notes.filter((_, i) => i !== index)
  // Removing a destination must not redirect a slide to a different note.
  if (notes[index] && next[index - 1]?.slide) {
    next[index - 1] = { ...next[index - 1] }
    delete next[index - 1].slide
  }
  return next
}

/** New BPM keeping every note on the same beat (times and lengths scale). */
export function rescaleBpm(chart: Chart, bpm: number): Chart {
  const f = chart.bpm / bpm
  return { ...chart, bpm, notes: chart.notes.map((n) => ({ ...n, time: n.time * f, duration: n.duration * f })) }
}

export function blankChart(title: string, bpm = 100): Chart {
  return { version: 1, title, bpm, timeSignature: [4, 4], offset: 0, notes: [] }
}

/* ---------- JSON ---------- */

const round = (v: number) => Math.round(v * 10000) / 10000

export function chartToJson(chart: Chart): string {
  const clean: Chart = {
    ...chart,
    notes: chart.notes.map((n) => ({ ...n, time: round(n.time), duration: round(n.duration) })),
  }
  return JSON.stringify(clean, null, 2)
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Reads a chart saved by the editor. Throws on anything that is not one. */
export function parseChartJson(text: string, fallbackTitle = 'Untitled'): Chart {
  const d = JSON.parse(text) as Record<string, unknown>
  if (!d || typeof d !== 'object' || d.version !== 1 || !Array.isArray(d.notes)) throw new Error('not a chart')
  const bpm = isNum(d.bpm) && d.bpm > 0 ? d.bpm : 120
  const ts = Array.isArray(d.timeSignature) && d.timeSignature.length === 2 && d.timeSignature.every(isNum)
    ? ([d.timeSignature[0], d.timeSignature[1]] as [number, number])
    : ([4, 4] as [number, number])
  const notes: ChartNote[] = []
  for (const raw of d.notes as Record<string, unknown>[]) {
    if (!raw || !isNum(raw.midi) || !isNum(raw.time) || !isNum(raw.duration)) throw new Error('bad note')
    if (raw.duration <= 0 || raw.time < 0) continue
    notes.push({ midi: Math.round(raw.midi), time: raw.time, duration: raw.duration, ...readTechniques(raw) })
  }
  return {
    version: 1,
    title: typeof d.title === 'string' && d.title.trim() ? d.title : fallbackTitle,
    ...(typeof d.artist === 'string' && d.artist ? { artist: d.artist } : {}),
    bpm,
    timeSignature: ts,
    offset: isNum(d.offset) ? d.offset : 0,
    notes: normalizeNotes(notes).notes,
    ...(typeof d.audio === 'string' ? { audio: d.audio } : {}),
  }
}

/* ---------- undo ---------- */

/** Undo/redo stacks of charts (most recent last). */
export class History {
  private past: Chart[] = []
  private future: Chart[] = []
  private limit: number

  constructor(limit = 200) {
    this.limit = limit
  }

  /** Records `before` as the state to return to; clears redo. */
  push(before: Chart) {
    this.past.push(before)
    if (this.past.length > this.limit) this.past.shift()
    this.future = []
  }

  undo(current: Chart): Chart | null {
    const prev = this.past.pop()
    if (!prev) return null
    this.future.push(current)
    return prev
  }

  redo(current: Chart): Chart | null {
    const next = this.future.pop()
    if (!next) return null
    this.past.push(current)
    return next
  }

  clear() {
    this.past = []
    this.future = []
  }

  get canUndo() {
    return this.past.length > 0
  }

  get canRedo() {
    return this.future.length > 0
  }
}
