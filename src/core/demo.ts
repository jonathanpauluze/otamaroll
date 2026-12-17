import type { Chart, ChartNote } from './types'

// "Ode to Joy" (Beethoven, public domain), main theme.
const C = 60, D = 62, E = 64, F = 65, G = 67
const MELODY: [number, number][] = [
  [E, 1], [E, 1], [F, 1], [G, 1], [G, 1], [F, 1], [E, 1], [D, 1],
  [C, 1], [C, 1], [D, 1], [E, 1], [E, 1.5], [D, 0.5], [D, 2],
  [E, 1], [E, 1], [F, 1], [G, 1], [G, 1], [F, 1], [E, 1], [D, 1],
  [C, 1], [C, 1], [D, 1], [E, 1], [D, 1.5], [C, 0.5], [C, 2],
]

export function demoChart(): Chart {
  const bpm = 100
  const spb = 60 / bpm
  let beat = 0
  const notes: ChartNote[] = MELODY.map(([midi, beats]) => {
    const n = { midi, time: beat * spb, duration: beats * spb * 0.92 }
    beat += beats
    return n
  })
  return { version: 1, title: 'Ode to Joy (demo)', bpm, timeSignature: [4, 4], offset: 0, notes }
}
