import type { ChartNote } from './types'

export interface Selection { a: number; b: number }
export type Edge = 'a' | 'b'

// Keep a short articulation gap at the end so repeated phrases stay in time.
export function noteSpans(notes: ChartNote[]): Selection[] {
  return notes.map((note, i) => {
    const end = note.time + note.duration
    const next = notes[i + 1]?.time
    return { a: note.time, b: next >= end && next - end < 0.1 ? next : end }
  })
}

function nearest(spans: Selection[], time: number, edge: Edge) {
  let lo = 0
  let hi = spans.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (spans[mid][edge] < time) lo = mid + 1
    else hi = mid
  }
  return lo > 0 && time - spans[lo - 1][edge] <= spans[lo][edge] - time ? lo - 1 : lo
}

export function selectSpan(spans: Selection[], from: number, to: number): Selection {
  const left = Math.min(from, to)
  const right = Math.max(from, to)
  const first = nearest(spans, left, 'b')
  const last = nearest(spans, right, 'a')
  const start = spans[first].b <= left && first + 1 < spans.length ? first + 1 : first
  const end = spans[last].a >= right && last > start ? last - 1 : last
  return { a: spans[start].a, b: spans[Math.max(start, end)].b }
}

export function moveEdge(spans: Selection[], range: Selection, edge: Edge, time: number): Selection {
  const value = spans[nearest(spans, time, edge)][edge]
  const next = { ...range, [edge]: value }
  return next.a < next.b ? next : range
}
