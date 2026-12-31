import { canSlide, techniques, toggleTechnique, type Technique } from '../core/techniques'
import { useState } from 'react'
import { ChevronDown, Download, FilePlus2, Redo2, Trash2, Undo2, X } from 'lucide-react'
import { blankChart, chartToJson, deleteNote, GRID_DIVS } from '../core/editor'
import { t } from '../i18n'
import { useStore } from '../state/store'

function TechniqueIcon({ technique }: { technique: Technique }) {
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      {technique === 'slide' && <>
        <path d="M4 12L16 4" />
        <circle cx="4" cy="12" r="2" /><circle cx="16" cy="4" r="2" />
      </>}
      {technique === 'vibrato' && <path d="M1 8q2.25 -7 4.5 0t4.5 0t4.5 0t4.5 0" />}
      {technique === 'wah' && <>
        <ellipse cx="10" cy="8" rx="8" ry="5.5" />
        <ellipse cx="10" cy="9" rx="4" ry="2" fill="currentColor" stroke="none" />
      </>}
    </svg>
  )
}

const TIME_SIGS: [number, number][] = [
  [2, 4],
  [3, 4],
  [4, 4],
  [5, 4],
  [6, 8],
  [7, 8],
  [12, 8],
]

const HELP_KEY = 'otamaroll.editorHelpDismissed'
const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

/** Editor toolbar: song details, grid, undo/redo, new and export. */
export function EditorBar() {
  const s = useStore()
  const chart = s.chart
  const index = s.selected
  const note = index === null ? undefined : chart.notes[index]
  const slideReady = index !== null && canSlide(chart.notes, index)
  const hints = { slide: slideReady ? t.slideHint : t.slideNeedsNote, vibrato: t.vibratoHint, wah: t.wahHint }
  // Phones: the song details fold away behind a button, leaving the editing tools.
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(() => localStorage.getItem(HELP_KEY) !== '1')
  function exportJson() {
    const blob = new Blob([chartToJson(chart)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(chart.title || t.untitled).replace(/[\\/:*?"<>|]+/g, '_')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <div className={`editor-bar ${detailsOpen ? 'details-open' : ''}`}>
      <div className="group wrap editor-details" id="editor-details">
        <input className="title-input" value={chart.title} placeholder={t.songTitle} aria-label={t.songTitle}
          onChange={(e) => useStore.setState({ chart: { ...chart, title: e.target.value } })} />
        <input className="artist-input" value={chart.artist ?? ''} placeholder={t.artist} aria-label={t.artist}
          onChange={(e) => useStore.setState({ chart: { ...chart, artist: e.target.value || undefined } })} />
        <label className="inline" title={t.bpmHint}>
          {t.bpm}
          {/* Keyed by the BPM so undo/redo resets the draft. */}
          <BpmInput key={chart.bpm} bpm={chart.bpm} onCommit={(v) => s.editMeta({ bpm: v })} />
        </label>
        <label className="inline">
          {t.timeSig}
          <select value={chart.timeSignature.join('/')} onChange={(e) => s.editMeta({ timeSignature: e.target.value.split('/').map(Number) as [number, number] })}>
            {TIME_SIGS.map((ts) => (
              <option key={ts.join('/')} value={ts.join('/')}>{ts.join('/')}</option>
            ))}
          </select>
        </label>
        {/* Song-wide actions sit with the song's details; the other group edits notes. */}
        <button onClick={() => confirm(t.newSongConfirm) && s.loadChart(blankChart(t.untitled, chart.bpm))}><FilePlus2 size={18} /> {t.newSong}</button>
        <button onClick={exportJson} title={t.exportHint}><Download size={18} /> {t.exportJson}</button>
      </div>
      <div className="group wrap">
        <button className="details-toggle" aria-expanded={detailsOpen} aria-controls="editor-details" onClick={() => setDetailsOpen(!detailsOpen)}>
          {t.details} <ChevronDown size={16} className="chevron" />
        </button>
        <span className="muted grid-label">{t.grid}</span>
        {GRID_DIVS.map((d) => (
          <button key={d} className={`grid-btn ${s.grid === d ? 'on' : ''}`} aria-label={`${t.grid} 1/${d}`} aria-pressed={s.grid === d} onClick={() => s.setGrid(d)}>1/{d}</button>
        ))}
        <button onClick={s.undo} disabled={!s.canUndo} title={t.undo} aria-label={t.undo}><Undo2 size={18} /></button>
        <button onClick={s.redo} disabled={!s.canRedo} title={t.redo} aria-label={t.redo}><Redo2 size={18} /></button>
        <button
          disabled={s.selected === null}
          title={t.deleteNote}
          aria-label={t.deleteNote}
          onClick={() => s.selected !== null && s.commitEdit({ ...chart, notes: deleteNote(chart.notes, s.selected) }, chart, null)}
        >
          <Trash2 size={18} />
        </button>
      </div>
      <div className="group technique-tools" role="group" aria-label={t.techniques}>
        {techniques.map(key => {
          const enabled = !!note && (key !== 'slide' || slideReady)
          return (
            <button key={key} className={note?.[key] ? 'on' : ''} disabled={!enabled}
              aria-pressed={!!note?.[key]} title={note ? hints[key] : t.selectTechniqueNote}
              onClick={() => {
                if (index === null) return
                const notes = toggleTechnique(chart.notes, index, key)
                s.commitEdit({ ...chart, notes }, chart, index)
              }}>
              <TechniqueIcon technique={key} />{t[key]}
            </button>
          )
        })}
      </div>
      {helpOpen && (
        <p className="muted small editor-help">
          <span>{touch ? t.editorHelpTouch : t.editorHelp}</span>
          <button
            className="ghost icon-only"
            aria-label={t.close}
            onClick={() => {
              localStorage.setItem(HELP_KEY, '1')
              setHelpOpen(false)
            }}
          >
            <X size={14} />
          </button>
        </p>
      )}
    </div>
  )
}

function BpmInput({ bpm, onCommit }: { bpm: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(bpm))
  function commit() {
    const v = Math.round(Number(draft) * 100) / 100
    if (Number.isFinite(v) && v >= 20 && v <= 400 && v !== bpm) onCommit(v)
    else setDraft(String(bpm))
  }
  return (
    <input className="bpm-input" type="number" min={20} max={400} value={draft} onChange={(e) => setDraft(e.target.value)}
      onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
  )
}
