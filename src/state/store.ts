import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { player } from '../audio/player'
import { demoChart } from '../core/demo'
import type { NamingStyle } from '../core/pitch'
import {
  activeRange,
  comfortRange,
  factoryCalibration,
  factoryProfiles,
  isFactoryId,
  newProfileId,
  type Profile,
  type SwitchPos,
} from '../core/profile'
import { autoFitShift } from '../core/transpose'
import type { Chart } from '../core/types'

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
  profiles: Profile[]
  activeProfileId: string
  /** Show only the lines of notes the song uses (positions do not change). */
  hideUnused: boolean
  /** Mic practice (not persisted: the browser asks permission each session). */
  micOn: boolean
  toleranceCents: number
  octaveStrict: boolean
  waitMode: boolean
  /** Keep the guide audible while the mic listens (headphones recommended). */
  guideWithMic: boolean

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
  setActiveProfile: (id: string) => void
  /** Replaces a profile (matched by id) and re-fits the song if its range changed. */
  saveProfile: (profile: Profile) => void
  duplicateProfile: (id: string) => string
  deleteProfile: (id: string) => void
  resetProfile: (id: string) => void
  setSwitch: (pos: SwitchPos) => void
  setHideUnused: (on: boolean) => void
  setMicOn: (on: boolean) => void
  setMicSettings: (patch: Partial<Pick<State, 'toleranceCents' | 'octaveStrict' | 'waitMode' | 'guideWithMic'>>) => void
}

export function activeProfile(s: Pick<State, 'profiles' | 'activeProfileId'>): Profile {
  return s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]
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
      profiles: factoryProfiles(),
      activeProfileId: 'standard',
      hideUnused: true,
      micOn: false,
      toleranceCents: 40,
      octaveStrict: false,
      waitMode: false,
      guideWithMic: false,

      loadChart: (chart, notice = null) => {
        player.setChart(chart)
        const p = activeProfile(get())
        const transpose = autoFitShift(chart.notes, comfortRange(p), activeRange(p))
        player.setTranspose(transpose)
        set({ chart, transpose, loopA: null, loopB: null, notice })
      },
      setTranspose: (transpose) => {
        player.setTranspose(transpose)
        set({ transpose })
      },
      autoTranspose: () => {
        const p = activeProfile(get())
        get().setTranspose(autoFitShift(get().chart.notes, comfortRange(p), activeRange(p)))
      },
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

      setActiveProfile: (activeProfileId) => {
        set({ activeProfileId })
        get().autoTranspose()
      },
      saveProfile: (profile) => {
        set({ profiles: get().profiles.map((p) => (p.id === profile.id ? profile : p)) })
        if (profile.id === get().activeProfileId) get().autoTranspose()
      },
      duplicateProfile: (id) => {
        const src = get().profiles.find((p) => p.id === id)!
        const copy: Profile = { ...structuredClone(src), id: newProfileId(), name: `${src.name} (cópia)`, model: 'custom' }
        set({ profiles: [...get().profiles, copy] })
        return copy.id
      },
      deleteProfile: (id) => {
        if (isFactoryId(id)) return
        const profiles = get().profiles.filter((p) => p.id !== id)
        set({ profiles, activeProfileId: get().activeProfileId === id ? profiles[0].id : get().activeProfileId })
        get().autoTranspose()
      },
      resetProfile: (id) => {
        const p = get().profiles.find((x) => x.id === id)
        if (p) get().saveProfile(factoryCalibration(p))
      },
      setSwitch: (pos) => {
        const p = activeProfile(get())
        get().saveProfile({ ...p, switch: pos })
      },
      setHideUnused: (hideUnused) => set({ hideUnused }),
      setMicOn: (micOn) => set({ micOn }),
      setMicSettings: (patch) => set(patch),
    }),
    {
      name: 'otamaroll',
      version: 2,
      // v1 had no profiles/view settings: the new keys fall back to their defaults.
      migrate: (persisted) => persisted as State,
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
        profiles: s.profiles,
        activeProfileId: s.activeProfileId,
        hideUnused: s.hideUnused,
        toleranceCents: s.toleranceCents,
        octaveStrict: s.octaveStrict,
        waitMode: s.waitMode,
        guideWithMic: s.guideWithMic,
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
