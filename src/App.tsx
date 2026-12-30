import { cancelSelection, playSelection, useLoopEditor } from './state/loopEditor'
import { LoopBar } from './ui/LoopEditor'
import { useEffect, useRef, useState } from 'react'
import { Maximize, Check, ChevronDown, FolderOpen, Info, Pencil, X } from 'lucide-react'
import type { LibrarySong } from './core/library'
import { SongList } from './ui/SongList'
import { About } from './ui/About'
import { LogoLockup, LogoMark } from './ui/Logo'
import { player } from './audio/player'
import { parseMidi, trackToChart, type ParsedMidi } from './core/midiImport'
import { parseChartJson } from './core/editor'
import { editorKey } from './editor/editorInput'
import { EditorBar } from './ui/EditorBar'
import { getLang, t } from './i18n'
import { isCompact, useStore } from './state/store'
import { Calibration } from './ui/Calibration'
import { firstVisit, rememberLesson } from './state/firstVisit'
import { FirstNote } from './ui/FirstNote'
import { Controls } from './ui/Controls'
import { SettingsPanel } from './ui/SettingsPanel'
import { CountInOverlay } from './ui/CountInOverlay'
import { PracticeHud, PracticeResult } from './ui/PracticeHud'
import { RailwayView } from './ui/RailwayView'
import { RotateHint } from './ui/RotateHint'
import { TrackPicker } from './ui/TrackPicker'

export default function App({ library, onLibrary }: { library: LibrarySong[]; onLibrary: (songs: LibrarySong[]) => void }) {
  const selecting = useLoopEditor(s => !!s.draft)
  const fileRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedMidi | null>(null)
  const [calibrating, setCalibrating] = useState(false)
  const [songsOpen, setSongsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useAboutHash()
  const artist = useStore((s) => s.chart.artist)
  const title = useStore((s) => s.chart.title)
  const notice = useStore((s) => s.notice)
  const loadChart = useStore((s) => s.loadChart)
  const dismissNotice = useStore((s) => s.dismissNotice)
  const editing = useStore((s) => s.editing)
  const setEditing = useStore((s) => s.setEditing)

  function cancelEdit() {
    const s = useStore.getState()
    if (s.editBackup && s.chart !== s.editBackup && !confirm(t.discardConfirm)) return
    s.cancelEditing()
  }

  async function onFile(file: File) {
    if (/\.json$/i.test(file.name) || file.type === 'application/json') {
      try {
        loadChart(parseChartJson(await file.text(), t.untitled))
      } catch {
        useStore.setState({ notice: t.invalidChart })
      }
      return
    }
    try {
      const p = parseMidi(await file.arrayBuffer(), file.name)
      if (p.tracks.length === 0) return useStore.setState({ notice: t.noTracks })
      const melodic = p.tracks.filter((tr) => !tr.isPercussion)
      if (melodic.length === 1) return pick(p, melodic[0].index)
      setParsed(p)
    } catch {
      useStore.setState({ notice: t.invalidMidi })
    }
  }

  function pick(p: ParsedMidi, index: number) {
    const { chart, droppedChordNotes } = trackToChart(p, index)
    loadChart(chart, droppedChordNotes > 0 ? t.droppedNotice(droppedChordNotes) : null)
    setParsed(null)
  }

  const [welcome, setWelcome] = useState(() => !aboutOpen && firstVisit())
  const [lesson, setLesson] = useState(false)
  const [focused, setFocused] = useState(false)
  useKeyboardShortcuts(focused, setFocused)

  if (lesson && !aboutOpen) {
    return <FirstNote onExit={calibrate => {
      setLesson(false)
      if (calibrate) setCalibrating(true)
    }} />
  }

  return (
    <div className={focused ? "app practice-view" : "app"}>
      <header className="topbar" inert={selecting}>
        <span className="logo">
          <span className="logo-full">
            <LogoLockup />
          </span>
          <span className="logo-small">
            <LogoMark />
          </span>
        </span>
        {/* The title is the song picker: what is playing and where to change it, in one place. */}
        <div className="song-slot">
          <button
            className="song-picker"
            onClick={() => setSongsOpen(true)}
            aria-label={`${t.songs}: ${title}`}
            aria-haspopup="dialog"
            data-tip={t.songsTip}
            data-tip-pos="bottom"
          >
            <span className="song-title">
              {title}
              {artist && <span className="muted"> · {artist}</span>}
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
        <div className="group">
          {!editing && (
            <button className="tb icon-only" aria-label={t.focusMode} data-tip={t.focusMode} data-tip-pos="bottom" onClick={() => setFocused(true)}>
              <Maximize size={18} />
            </button>
          )}
          {editing ? (
            <>
              <button className="tb" onClick={cancelEdit} aria-label={t.cancelEdit} data-tip={t.cancelEditHint} data-tip-pos="bottom" data-tip-align="end">
                <X size={18} /> <span className="tb-label">{t.cancelEdit}</span>
              </button>
              <button className="tb on" onClick={() => setEditing(false)} aria-label={t.done} data-tip={t.doneHint} data-tip-pos="bottom" data-tip-align="end">
                <Check size={18} /> <span className="tb-label">{t.done}</span>
              </button>
            </>
          ) : (
            <button className="tb" onClick={() => setEditing(true)} aria-label={t.edit} data-tip={t.editHint} data-tip-pos="bottom" data-tip-align="end">
              <Pencil size={18} /> <span className="tb-label">{t.edit}</span>
            </button>
          )}
          <button className="tb" onClick={() => fileRef.current?.click()} aria-label={t.open} data-tip={t.openHint} data-tip-pos="bottom" data-tip-align="end">
            <FolderOpen size={18} /> <span className="tb-label">{t.open}</span>
          </button>
          {/* On phones the link sits at the end of the settings sheet instead. */}
          <button className="tb icon-only only-wide" onClick={() => setAboutOpen(true)} aria-label={t.about} aria-haspopup="dialog" data-tip={t.aboutTip} data-tip-pos="bottom" data-tip-align="end">
            <Info size={18} />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".mid,.midi,.json,audio/midi,audio/x-midi,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onFile(f)
            e.target.value = ''
          }}
        />
      </header>

      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button className="ghost icon-only" onClick={dismissNotice} aria-label={t.close}><X size={18} /></button>
        </div>
      )}

      {editing && <EditorBar />}

      <div className="workspace">
        <main className="stage">
          <RailwayView />
          <CountInOverlay />
          {!selecting && <PracticeHud />}
          {!focused && !selecting && <RotateHint />}
        </main>
        <SettingsPanel
          onLesson={() => {
            player.pause()
            const s = useStore.getState()
            if (s.micOn) s.setMicOn(false)
            s.setSettingsOpen(false)
            setLesson(true)
          }}
          onCalibrate={() => {
            player.pause()
            const st = useStore.getState()
            st.setMicOn(false)
            // The sheet would sit over the calibration on phones.
            if (isCompact()) st.setSettingsOpen(false)
            setCalibrating(true)
          }}
          onAbout={() => {
            if (isCompact()) useStore.getState().setSettingsOpen(false)
            setAboutOpen(true)
          }}
        />
      </div>

      {selecting ? <LoopBar /> : <Controls focused={focused} onRestore={() => setFocused(false)} />}

      {welcome && !aboutOpen && <Welcome onChoose={showLesson => {
        rememberLesson()
        setWelcome(false)
        setLesson(showLesson)
      }} />}
      <PracticeResult />
      {calibrating && <Calibration onClose={() => setCalibrating(false)} />}
      {songsOpen && <SongList library={library} onLibrary={onLibrary} onClose={() => setSongsOpen(false)} />}
      {aboutOpen && <About onClose={() => setAboutOpen(false)} />}
      {parsed && <TrackPicker parsed={parsed} onPick={(i) => pick(parsed, i)} onCancel={() => setParsed(null)} />}
    </div>
  )
}

const ABOUT_HASHES = ['#sobre', '#about']
const aboutInHash = () => ABOUT_HASHES.includes(window.location.hash.toLowerCase())

/** The About dialog has its own address (#sobre / #about), so a link can open it. */
function useAboutHash(): [boolean, (open: boolean) => void] {
  const [open, setOpenState] = useState(aboutInHash)
  useEffect(() => {
    const onHash = () => setOpenState(aboutInHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  function setOpen(next: boolean) {
    setOpenState(next)
    const { pathname, search } = window.location
    const hash = next ? (getLang() === 'pt-BR' ? '#sobre' : '#about') : ''
    // replaceState: opening the dialog should not add a Back step.
    if (next !== aboutInHash()) history.replaceState(history.state, '', pathname + search + hash)
  }
  return [open, setOpen]
}

function useKeyboardShortcuts(focused: boolean, setFocused: (value: boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const draft = useLoopEditor.getState().draft
      if (draft) {
        if (e.key === 'Escape') cancelSelection()
        else if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault()
          playSelection(draft.range)
        }
        return
      }
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range') return
      if (target.tagName === 'SELECT' || document.querySelector('[aria-modal="true"]')) return
      if (focused && e.key === 'Escape') {
        setFocused(false)
        return
      }
      if (target.tagName === 'INPUT' && e.key.startsWith('Arrow')) return
      if (e.key === ' ' && target.matches('summary, .settings-panel button, .quick-controls button')) return
      if (e.key === 'Escape' && useStore.getState().settingsOpen) {
        useStore.getState().setSettingsOpen(false)
        return
      }
      if (editorKey(e)) {
        e.preventDefault()
        return
      }
      const s = useStore.getState()
      switch (e.key) {
        case ' ':
          e.preventDefault()
          void player.toggle()
          break
        case 'ArrowLeft':
          e.preventDefault()
          player.seek(player.visualTime() - 2)
          break
        case 'ArrowRight':
          e.preventDefault()
          player.seek(player.visualTime() + 2)
          break
        case 'a':
        case 'A':
          if (s.editing) break
          s.setLoopA(Math.max(0, player.visualTime()))
          break
        case 'b':
        case 'B':
          if (s.editing) break
          s.setLoopB(Math.max(0, player.visualTime()))
          break
        case 'Escape':
          if (s.editing) break
          s.clearLoop()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focused, setFocused])
}


function Welcome({ onChoose }: { onChoose: (showLesson: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog className="welcome" ref={ref} aria-modal="true" aria-labelledby="welcome-title"
      aria-describedby="welcome-hint" onCancel={() => onChoose(false)}>
      <LogoMark size={46} />
      <h2 id="welcome-title">{t.welcomeTitle}</h2>
      <p id="welcome-hint">{t.welcomeHint}</p>
      <div className="lesson-actions">
        <button className="primary" onClick={() => onChoose(true)}>{t.showLesson}</button>
        <button onClick={() => onChoose(false)}>{t.toSong}</button>
      </div>
    </dialog>
  )
}
