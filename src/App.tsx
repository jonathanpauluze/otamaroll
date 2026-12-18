import { useEffect, useRef, useState } from 'react'
import { player } from './audio/player'
import { demoChart } from './core/demo'
import { parseMidi, trackToChart, type ParsedMidi } from './core/midiImport'
import { t } from './i18n'
import { useStore } from './state/store'
import { Calibration } from './ui/Calibration'
import { Controls } from './ui/Controls'
import { CountInOverlay } from './ui/CountInOverlay'
import { PracticeHud, PracticeResult } from './ui/PracticeHud'
import { RailwayView } from './ui/RailwayView'
import { TrackPicker } from './ui/TrackPicker'

export default function App() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedMidi | null>(null)
  const [calibrating, setCalibrating] = useState(false)
  const title = useStore((s) => s.chart.title)
  const notice = useStore((s) => s.notice)
  const loadChart = useStore((s) => s.loadChart)
  const dismissNotice = useStore((s) => s.dismissNotice)

  async function onFile(file: File) {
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

  useKeyboardShortcuts()

  return (
    <div className="app">
      <header className="topbar">
        <span className="logo">
          Otama<b>roll</b>
        </span>
        <span className="song-title" title={title}>{title}</span>
        <div className="group">
          <button onClick={() => loadChart(demoChart())}>{t.demo}</button>
          <button className="primary" onClick={() => fileRef.current?.click()}>{t.openMidi}</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".mid,.midi,audio/midi,audio/x-midi"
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
          <button className="ghost" onClick={dismissNotice} aria-label={t.close}>✕</button>
        </div>
      )}

      <main className="stage">
        <RailwayView />
        <CountInOverlay />
        <PracticeHud />
      </main>

      <Controls
        onCalibrate={() => {
          player.pause()
          useStore.getState().setMicOn(false)
          setCalibrating(true)
        }}
      />

      <PracticeResult />
      {calibrating && <Calibration onClose={() => setCalibrating(false)} />}
      {parsed && <TrackPicker parsed={parsed} onPick={(i) => pick(parsed, i)} onCancel={() => setParsed(null)} />}
    </div>
  )
}

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range') return
      if (target.tagName === 'SELECT' || document.querySelector('[aria-modal="true"]')) return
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
          s.setLoopA(Math.max(0, player.visualTime()))
          break
        case 'b':
        case 'B':
          s.setLoopB(Math.max(0, player.visualTime()))
          break
        case 'Escape':
          s.clearLoop()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
