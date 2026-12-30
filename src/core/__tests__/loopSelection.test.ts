import { describe, expect, it } from 'vitest'
import { moveEdge, noteSpans, selectSpan } from '../loopSelection'

const notes = [0, 0.5, 1, 3, 4].map(time => ({ midi: 60, time, duration: 0.47 }))
const spans = noteSpans(notes)

describe('loop selection', () => {
  it('selects complete notes in either direction', () => {
    expect(selectSpan(spans, 0.2, 0.85)).toEqual({ a: 0, b: 1 })
    expect(selectSpan(spans, 0.85, 0.2)).toEqual({ a: 0, b: 1 })
  })
  it('keeps short articulation gaps but excludes long rests', () => {
    expect(selectSpan(spans, 0.5, 1)).toEqual({ a: 0.5, b: 1 })
    expect(selectSpan(spans, 1, 1.3)).toEqual({ a: 1, b: 1.47 })
  })
  it('snaps a tap to a single note and bounds selections to the chart', () => {
    expect(selectSpan(spans, 0.5, 0.5)).toEqual({ a: 0.5, b: 1 })
    expect(selectSpan(spans, -10, 15)).toEqual({ a: 0, b: 4.47 })
  })
  it('adjusts edges independently without reversing the loop', () => {
    const range = { a: 0.5, b: 1.47 }
    expect(moveEdge(spans, range, 'a', 0.1)).toEqual({ a: 0, b: 1.47 })
    expect(moveEdge(spans, range, 'b', 3.5)).toEqual({ a: 0.5, b: expect.closeTo(3.47, 8) })
    expect(moveEdge(spans, range, 'a', 4)).toEqual(range)
    expect(moveEdge(spans, range, 'b', 0)).toEqual(range)
  })
})
