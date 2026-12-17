import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { player } from '../audio/player'
import { demoChart } from '../core/demo'
import { parseNote, type NamingStyle } from '../core/pitch'
import { autoFitShift, type Range } from '../core/transpose'
import type { Chart } from '../core/types'

/**
 * Comfortable range used for auto-transposition until profiles arrive (delivery 2):
 * Otamatone Standard, MID switch, lowest 18 semitones from G#3 (estimated).
 */
export const COMFORT_RANGE: Range = { low: parseNote('G#3'), high: parseNote('G#3') + 18 }

export const RATE_MIN = 0.25
export const RATE_MAX = 1.5
export const ZOOM_MIN = 60
export const ZOOM_MAX = 600

interface State {
  chart: Chart
  transpose: number
  rate: number
  /** Pixels per second of song time (horizontal zoom). */
  zoom: number
  countIn: boolean
  guideVolume: number
  guideMuted: boolean
  naming: NamingStyle
  loopA: number | null
  loopB: number | null
  notice: string | null

  loadChart: (chart: Chart, notice?: string | null) => void
  setTranspose: (semitones: number) => void
  autoTranspose: () => void
  setRate: (rate: number) => void
  setZoom: (zoom: number) => void
  setCountIn: (on: boolean) => void
  setGuide: (volume: number, muted: boolean) => void
  setNaming: (n: NamingStyle) => void
  setLoopA: (t: number | null) => void
  setLoopB: (t: number | null) => void
  clearLoop: () => void
  dismissNotice: () => void
}

function syncLoop(a: number | null, b: number | null) {
  player.setLoop(a !== null && b !== null ? { a, b } : null)
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      chart: demoChart(),
      transpose: 0,
      rate: 1,
      zoom: 180,
      countIn: true,
      guideVolume: 0.6,
      guideMuted: false,
      naming: 'letters',
      loopA: null,
      loopB: null,
      notice: null,

      loadChart: (chart, notice = null) => {
        player.setChart(chart)
        const transpose = autoFitShift(chart.notes, COMFORT_RANGE)
        player.setTranspose(transpose)
        set({ chart, transpose, loopA: null, loopB: null, notice })
      },
      setTranspose: (transpose) => {
        player.setTranspose(transpose)
        set({ transpose })
      },
      autoTranspose: () => get().setTranspose(autoFitShift(get().chart.notes, COMFORT_RANGE)),
      setRate: (rate) => {
        player.setRate(rate)
        set({ rate })
      },
      setZoom: (zoom) => set({ zoom }),
      setCountIn: (countIn) => {
        player.setCountIn(countIn)
        set({ countIn })
      },
      setGuide: (guideVolume, guideMuted) => {
        player.setGuide(guideVolume, guideMuted)
        set({ guideVolume, guideMuted })
      },
      setNaming: (naming) => set({ naming }),
      setLoopA: (loopA) => {
        let { loopB } = get()
        if (loopA !== null && loopB !== null && loopB <= loopA) loopB = null
        syncLoop(loopA, loopB)
        set({ loopA, loopB })
      },
      setLoopB: (loopB) => {
        let { loopA } = get()
        if (loopB !== null && loopA === null) loopA = 0
        if (loopA !== null && loopB !== null && loopB <= loopA) return
        syncLoop(loopA, loopB)
        set({ loopA, loopB })
      },
      clearLoop: () => {
        syncLoop(null, null)
        set({ loopA: null, loopB: null })
      },
      dismissNotice: () => set({ notice: null }),
    }),
    {
      name: 'otamaroll',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        chart: s.chart,
        transpose: s.transpose,
        rate: s.rate,
        zoom: s.zoom,
        countIn: s.countIn,
        guideVolume: s.guideVolume,
        guideMuted: s.guideMuted,
        naming: s.naming,
      }),
      onRehydrateStorage: () => (s) => {
        if (!s) return
        player.setChart(s.chart)
        player.setTranspose(s.transpose)
        player.setRate(s.rate)
        player.setCountIn(s.countIn)
        player.setGuide(s.guideVolume, s.guideMuted)
      },
    },
  ),
)

// Apply defaults when nothing was persisted yet.
{
  const s = useStore.getState()
  player.setChart(s.chart)
  player.setTranspose(s.transpose)
  player.setRate(s.rate)
  player.setCountIn(s.countIn)
  player.setGuide(s.guideVolume, s.guideMuted)
}
