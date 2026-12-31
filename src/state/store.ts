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
import { History, rescaleBpm, type GridDiv } from '../core/editor'
import type { GuideTimbre } from '../audio/timbre'
import { resolveLang, type LangPref } from '../i18n'
import { SONGS } from '../core/songs'

export type ThemePref = 'system' | 'light' | 'dark'
import type { Chart } from '../core/types'

export const RATE_MIN = 0.25
export const RATE_MAX = 1.5
export const ZOOM_MIN = 60
export const ZOOM_MAX = 600

interface State {
  inLibrary: boolean
  practised: boolean
  chart: Chart
  projectId: string | null
  editProjectId: string | null
  transpose: number
  rate: number
  /** Pixels per second of song time (horizontal zoom). */
  zoom: number
  countIn: boolean
  guideVolume: number
  guideMuted: boolean
  highContrast: boolean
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
  keepAwake: boolean
  micDeviceId: string
  toleranceCents: number
  octaveStrict: boolean
  waitMode: boolean
  /** Points, stars and records at the end of a song (off: just the hit count). */
  points: boolean
  /** Keep the guide audible while the mic listens (headphones recommended). */
  guideWithMic: boolean
  guideTimbre: GuideTimbre
  /** Settings panel (side panel on wide screens, bottom sheet on phones). */
  settingsOpen: boolean
  /** Language choice; 'system' follows the browser (English if unsupported). */
  lang: LangPref
  theme: ThemePref
  /** Chart editor (on the railway). */
  editing: boolean
  grid: GridDiv
  /** Index of the selected note in `chart.notes`. */
  selected: number | null
  canUndo: boolean
  canRedo: boolean
  /** The chart as it was when editing started (for Cancel). */
  editBackup: Chart | null

  loadChart: (chart: Chart, notice?: string | null, projectId?: string | null) => void
  setTranspose: (semitones: number) => void
  autoTranspose: () => void
  setRate: (rate: number) => void
  setZoom: (zoom: number) => void
  setCountIn: (on: boolean) => void
  setGuide: (volume: number, muted: boolean) => void
  setHighContrast: (enabled: boolean) => void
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
  setMicSettings: (patch: Partial<Pick<State, 'micDeviceId' | 'toleranceCents' | 'octaveStrict' | 'waitMode' | 'guideWithMic' | 'points'>>) => void
  setGuideTimbre: (timbre: GuideTimbre) => void
  setSettingsOpen: (open: boolean) => void
  setLang: (lang: LangPref) => void
  setTheme: (theme: ThemePref) => void
  setEditing: (on: boolean) => void
  /** Leaves the editor discarding every change made since entering it. */
  cancelEditing: () => void
  setGrid: (grid: GridDiv) => void
  select: (index: number | null) => void
  /** Shows an edited chart without recording it (live drag). */
  previewEdit: (chart: Chart, selected?: number | null) => void
  /** Shows an edited chart and records `before` for undo. */
  commitEdit: (chart: Chart, before: Chart, selected?: number | null) => void
  /** Title, artist, BPM (notes keep their beats) or time signature. */
  editMeta: (patch: Partial<Pick<Chart, 'title' | 'artist' | 'bpm' | 'timeSignature'>>) => void
  undo: () => void
  redo: () => void
}

export function activeProfile(s: Pick<State, 'profiles' | 'activeProfileId'>): Profile {
  return s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]
}

/** Room past the last note the editor can scroll into: 8 bars. */
const editTail = (c: Chart) => (60 / c.bpm) * c.timeSignature[0] * (4 / c.timeSignature[1]) * 8

const history = new History()

/** Same breakpoint as the compact layout in index.css. */
export const isCompact = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(max-width: 700px), (max-height: 520px)').matches

/** Narrow screens (phones held upright). */
const isCompactWidth = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches

function syncLoop(a: number | null, b: number | null) {
  player.setLoop(a !== null && b !== null ? { a, b } : null)
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      chart: demoChart(),
      projectId: null,
      editProjectId: null,
      inLibrary: true,
      practised: false,
      transpose: 0,
      rate: 1,
      // Phones show less railway: a tighter default zoom keeps a few seconds in view.
      zoom: isCompactWidth() ? 130 : 180,
      countIn: true,
      guideVolume: 0.6,
      guideMuted: false,
      highContrast: true,
      naming: 'letters',
      loopA: null,
      loopB: null,
      notice: null,
      profiles: factoryProfiles(),
      activeProfileId: 'standard',
      hideUnused: true,
      micOn: false,
      keepAwake: true,
      micDeviceId: '',
      toleranceCents: 40,
      octaveStrict: false,
      waitMode: false,
      points: true,
      guideWithMic: false,
      guideTimbre: 'otamatone',
      settingsOpen: false,
      lang: 'system',
      theme: 'system',
      editing: false,
      grid: 8,
      selected: null,
      canUndo: false,
      canRedo: false,
      editBackup: null,

      loadChart: (chart, notice = null, projectId = null) => {
        player.setChart(chart)
        if (get().editing) player.setTailRoom(editTail(chart))
        const p = activeProfile(get())
        const transpose = autoFitShift(chart.notes, comfortRange(p), activeRange(p))
        player.setTranspose(transpose)
        history.clear()
        set({ chart, projectId, transpose, practised: false, loopA: null, loopB: null, notice, selected: null, canUndo: false, canRedo: false })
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
      setHighContrast: (highContrast) => set({ highContrast }),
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
      setGuideTimbre: (guideTimbre) => {
        player.setTimbre(guideTimbre)
        set({ guideTimbre })
      },
      setEditing: (editing) => {
        if (editing) {
          player.pause()
          get().setMicOn(false)
          get().clearLoop()
        }
        player.setTailRoom(editing ? editTail(get().chart) : 0)
        set({ editing, selected: null, editProjectId: editing ? get().projectId : null, editBackup: editing ? get().chart : null })
      },
      cancelEditing: () => {
        const backup = get().editBackup
        if (backup && backup !== get().chart) {
          player.updateChart(backup)
          history.clear()
          set({ chart: backup, projectId: get().editProjectId, canUndo: false, canRedo: false })
        }
        get().setEditing(false)
      },
      setGrid: (grid) => set({ grid }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setLang: (lang) => {
        // A built-in song follows the language (a user's chart keeps its title).
        const { chart } = get()
        const song = !get().projectId && SONGS.find((x) => x.title['pt-BR'] === chart.title || x.title.en === chart.title)
        set(song ? { lang, chart: { ...chart, title: song.title[resolveLang(lang)] } } : { lang })
      },
      setTheme: (theme) => set({ theme }),
      select: (selected) => set({ selected }),
      previewEdit: (chart, selected) => {
        player.updateChart(chart)
        set(selected === undefined ? { chart } : { chart, selected })
      },
      commitEdit: (chart, before, selected) => {
        if (chart !== before) history.push(before)
        player.updateChart(chart)
        player.setTailRoom(get().editing ? editTail(chart) : 0)
        set({ chart, ...(selected === undefined ? {} : { selected }), canUndo: history.canUndo, canRedo: history.canRedo })
      },
      editMeta: (patch) => {
        const before = get().chart
        let chart: Chart = { ...before, ...patch }
        if (patch.bpm !== undefined && patch.bpm !== before.bpm) chart = rescaleBpm({ ...chart, bpm: before.bpm }, patch.bpm)
        get().commitEdit(chart, before)
      },
      undo: () => {
        const prev = history.undo(get().chart)
        if (!prev) return
        player.updateChart(prev)
        player.setTailRoom(get().editing ? editTail(prev) : 0)
        set({ chart: prev, selected: null, canUndo: history.canUndo, canRedo: history.canRedo })
      },
      redo: () => {
        const next = history.redo(get().chart)
        if (!next) return
        player.updateChart(next)
        player.setTailRoom(get().editing ? editTail(next) : 0)
        set({ chart: next, selected: null, canUndo: history.canUndo, canRedo: history.canRedo })
      },
    }),
    {
      name: 'otamaroll',
      version: 3,
      // v1 had no profiles/view settings: the new keys fall back to their defaults.
      // v3: language and theme follow the system unless the user picked one.
      migrate: (persisted, version) => {
        const s = persisted as State
        if (version < 3) {
          s.lang = 'system'
          s.theme = 'system'
        }
        return s
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        chart: s.chart,
        projectId: s.projectId,
        practised: s.practised,
        transpose: s.transpose,
        rate: s.rate,
        zoom: s.zoom,
        countIn: s.countIn,
        guideVolume: s.guideVolume,
        guideMuted: s.guideMuted,
        highContrast: s.highContrast,
        naming: s.naming,
        profiles: s.profiles,
        activeProfileId: s.activeProfileId,
        hideUnused: s.hideUnused,
        toleranceCents: s.toleranceCents,
        octaveStrict: s.octaveStrict,
        waitMode: s.waitMode,
        points: s.points,
        guideWithMic: s.guideWithMic,
        keepAwake: s.keepAwake,
        micDeviceId: s.micDeviceId,
        guideTimbre: s.guideTimbre,

        lang: s.lang,
        theme: s.theme,
        grid: s.grid,
      }),
      onRehydrateStorage: () => (s) => {
        if (!s) return
        s.settingsOpen = false
        player.setChart(s.chart)
        player.setTranspose(s.transpose)
        player.setRate(s.rate)
        player.setCountIn(s.countIn)
        player.setGuide(s.guideVolume, s.guideMuted)
        player.setTimbre(s.guideTimbre)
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
  player.setTimbre(s.guideTimbre)
}
