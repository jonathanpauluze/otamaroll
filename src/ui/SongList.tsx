import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Files, FolderOpen, Play, Square, X } from 'lucide-react'
import { describeSong, readLibrary, supportedSong, type LibrarySong } from '../core/library'
import { noteColor, noteNameWithOctave } from '../core/pitch'
import { loadRecords, songKey } from '../core/records'
import { SONGS, songChart } from '../core/songs'
import { formatNumber, getLang, t } from '../i18n'
import { useStore } from '../state/store'
import { formatTime } from './usePlayback'
import { useSongPreview } from './useSongPreview'
import { onModalScroll } from './modal'
import { Stars } from './Stars'

function Melody({ song }: { song: LibrarySong }) {
  const notes = song.chart.notes.slice(0, 14)
  const last = notes[notes.length - 1]
  const scale = 86 / (last.time + last.duration - notes[0].time)
  const low = Math.min(...notes.map(n => n.midi))
  const span = Math.max(...notes.map(n => n.midi)) - low
  return (
    <svg className="melody" viewBox="0 0 90 36" aria-hidden="true">
      {notes.map((n, i) => (
        <rect key={i} x={1 + (n.time - notes[0].time) * scale} y={span ? 3 + 26 * (n.midi - low) / span : 16}
          width={Math.max(2, n.duration * scale - 1)} height={4.5} rx={1.7}
          fill={'#' + noteColor(n.midi).toString(16).padStart(6, '0')} />
      ))}
    </svg>
  )
}

interface Props {
  library: LibrarySong[]
  onLibrary: (songs: LibrarySong[]) => void
  onClose: () => void
}

export function SongList({ library, onLibrary, onClose }: Props) {
  const chart = useStore(s => s.chart)
  const current = useMemo(() => songKey(chart.notes), [chart])
  const loadChart = useStore(s => s.loadChart)
  const lang = getLang()
  const showRecords = useStore(s => s.points)
  const records = useMemo(() => showRecords ? loadRecords() : {}, [showRecords])
  const builtin = useMemo(() => SONGS.map(s => describeSong(songChart(s, lang), s.id)), [lang])
  const [local, setLocal] = useState(library.length > 0 && library.some(s => s.key === current))
  const [limit, setLimit] = useState(50)
  const [query, setQuery] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [empty, setEmpty] = useState(false)
  const [progress, setProgress] = useState('')
  const folder = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const job = useRef<AbortController | null>(null)
  const preview = useSongPreview()
  const canPickFolder = 'webkitdirectory' in document.createElement('input')
  const songs = local ? library : builtin
  const filter = query.trim().toLocaleLowerCase()
  const matches = songs.filter(s => [s.chart.title, s.chart.artist, s.source].join(' ').toLocaleLowerCase().includes(filter))

  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])
  useEffect(() => () => job.current?.abort(), [])

  async function importFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!selected.length) return
    preview.stop()
    setLimit(50)
    setQuery('')
    setErrors([])
    const candidates = selected.filter(file => supportedSong(file.name))
    setEmpty(!candidates.length)
    if (!candidates.length) return
    const controller = new AbortController()
    job.current = controller
    const update = (n: number) => { if (!controller.signal.aborted) setProgress(n + ' / ' + candidates.length) }
    update(0)
    const { songs, failed } = await readLibrary(candidates, update, controller.signal)
    if (controller.signal.aborted) return
    setProgress('')
    setErrors(failed)
    if (songs.length) {
      const updated = new Set(songs.map(s => s.source))
      const merged = new Map(library.filter(s => !updated.has(s.source)).map(s => [s.id, s]))
      for (const song of songs) merged.set(song.id, song)
      onLibrary([...merged.values()].sort((a, b) => a.chart.title.localeCompare(b.chart.title, lang, { numeric: true })))
    }
  }

  function switchList(next: boolean) {
    preview.stop()
    setLocal(next)
    setLimit(50)
    setQuery('')
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal songs" onScroll={onModalScroll} role="dialog" aria-modal="true" aria-label={t.songsTitle} onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t.songsTitle}</h2>
          <button className="ghost icon-only" onClick={onClose} aria-label={t.close}><X size={20} /></button>
        </div>
        <div className="song-sources">
          <button aria-pressed={!local} onClick={() => switchList(false)}>{t.included}</button>
          <button aria-pressed={local} onClick={() => switchList(true)}>{t.myFiles}{library.length ? ' (' + library.length + ')' : ''}</button>
        </div>
        {local && <>
          <p className="muted small">{t.localHint}</p>
          <div className="song-import">
            {canPickFolder && <button disabled={!!progress} onClick={() => folder.current?.click()}><FolderOpen size={17} />{t.openFolder}</button>}
            <button disabled={!!progress} onClick={() => files.current?.click()}><Files size={17} />{t.chooseFiles}</button>
          </div>
          <input hidden type="file" multiple webkitdirectory="" ref={folder} onChange={importFiles} />
          <input hidden type="file" multiple accept=".mid,.midi,.json" ref={files} onChange={importFiles} />
          <div role="status">
            {progress || (empty && t.noSongs)}
            {errors.length > 0 && <details className="warning"><summary>{t.unreadable} ({errors.length})</summary>{errors.map((name, i) => <div key={i}>{name}</div>)}</details>}
          </div>
          {!!library.length && <input className="song-search" type="search" aria-label={t.searchSongs} placeholder={t.searchSongs} value={query} onChange={e => { preview.stop(); setLimit(50); setQuery(e.target.value) }} />}
        </>}
        {filter && !matches.length && <p>{t.noMatches}</p>}
        <ul className="song-list">
          {matches.slice(0, limit).map(song => {
            const { chart, key, range, source, id } = song
            const isCurrent = current === key
            const best = records[key]?.best
            const playing = preview.playing === id
            return (
              <li key={id} className={isCurrent ? 'current' : ''}>
                <button className="song" aria-current={isCurrent} onClick={() => {
                  preview.stop()
                  loadChart(chart, song.dropped ? t.droppedNotice(song.dropped) : null)
                  onClose()
                }}>
                  <Melody song={song} />
                  <span className="song-info">
                    <span className="song-name">{chart.title}
                      {best && <span className="song-best" title={t.bestScore + ' ' + formatNumber(best.score) + ' ' + t.pts}><Stars count={best.stars} size={13} /></span>}
                    </span>
                    {source && <span className="song-path muted" title={source}>{source}</span>}
                    <span className="song-meta muted">
                      <span title={t.estimate}>{t.levels[song.level]}</span>
                      <span>{formatTime(song.duration)}</span>
                      <span>{noteNameWithOctave(range.low)}–{noteNameWithOctave(range.high)}</span>
                    </span>
                  </span>
                </button>
                <button className="song-preview" aria-label={(playing ? t.stopSong : t.previewSong) + ' · ' + chart.title}
                  aria-pressed={playing} onClick={() => void preview.toggle(song)}>
                  {playing ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                </button>
              </li>
            )
          })}
        </ul>
        {matches.length > limit && <button onClick={() => setLimit(limit + 50)}>{t.moreSongs} ({matches.length - limit})</button>}
      </div>
    </div>
  )
}
