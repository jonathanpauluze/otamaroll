import { ExportButton } from './ExportButton'
import { deleteProject, readProjects } from '../core/projects'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ArrowRight, Files, FolderOpen, Headphones, Pencil, Square, FilePlus2, Trash2 } from 'lucide-react'
import { describeSong, readLibrary, supportedSong, type LibrarySong } from '../core/library'
import { noteColor, noteNameWithOctave } from '../core/pitch'
import { loadRecords, songKey } from '../core/records'
import { SONGS, songChart } from '../core/songs'
import { formatNumber, getLang, t } from '../i18n'
import { useStore } from '../state/store'
import { formatTime } from './usePlayback'
import { useSongPreview } from './useSongPreview'
import { player } from '../audio/player'
import { ConfirmationDialog } from './ConfirmationDialog'
import { Stars } from './Stars'

function Melody({ chart }: { chart: LibrarySong['chart'] }) {
  if (!chart.notes.length) return null
  const notes = chart.notes.slice(0, 14)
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
  onChoose: () => void
  onImport: () => void
  onCreate: () => void
}

export function SongList({ library, onLibrary, onChoose, onImport, onCreate }: Props) {
  const saved = useStore(s => s.chart)
  const practised = useStore(s => s.practised)
  const current = useMemo(() => songKey(saved.notes), [saved])
  const loadChart = useStore(s => s.loadChart)
  const lang = getLang()
  const showRecords = useStore(s => s.points)
  const records = useMemo(() => showRecords ? loadRecords() : {}, [showRecords])
  const builtin = useMemo(() => SONGS.map(s => describeSong(songChart(s, lang), s.id)), [lang])
  const bestScore = records[current]?.best
  const position = Math.min(player.duration, Math.max(0, player.visualTime()))
  const custom = !builtin.some(song => song.key === current && song.chart.title === saved.title)
  const marked = useStore(s => s.loopA !== null)
  const resume = practised || position > 0 || !!bestScore || custom || marked
  const projectId = useStore(s => s.projectId)
  const [pending, setPending] = useState<{ id: string; title: string; failed?: boolean } | null>(null)
  const [projects, setProjects] = useState(() => {
    try { return readProjects() } catch { return null }
  })
  type Source = 'builtin' | 'files' | 'projects'
  const [source, setSource] = useState<Source>(projectId ? 'projects' : library.some(s => s.key === current) ? 'files' : 'builtin')
  const local = source === 'files'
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
  const songs = source === 'projects' ? [] : local ? library : builtin
  const filter = query.trim().toLocaleLowerCase()
  const matches = songs.filter(s => [s.chart.title, s.chart.artist, s.source].join(' ').toLocaleLowerCase().includes(filter))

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

  function removeProject() {
    if (!pending) return
    const { id } = pending
    try {
      setProjects(deleteProject(id))
    } catch {
      setPending({ ...pending, failed: true })
      return
    }
    setPending(null)
    if (id === projectId) loadChart(builtin[0].chart)
  }

  function switchList(next: Source) {
    preview.stop()
    setSource(next)
    setLimit(50)
    setQuery('')
  }

  return (
    <main className="library">
      <div className="shelf">
        <div className="library-heading">
          <h1>{t.songsTitle}</h1>
          <div className="library-actions">
            <button title={t.openHint} onClick={() => { preview.stop(); onImport() }}><FolderOpen size={17} />{t.importSong}</button>
            <button onClick={() => { preview.stop(); onCreate() }}><FilePlus2 size={17} />{t.createSong}</button>
          </div>
        </div>
        {resume && (
          <button className="resume-song" onClick={onChoose}>
            <Melody chart={saved} />
            <span className="resume-name">
              <span>{practised || position > 0 || bestScore ? t.resumePractice : t.lastSong}</span>
              <strong>{saved.title || t.untitled}</strong>
            </span>
            {bestScore && <span className="resume-score"><Stars count={bestScore.stars} size={15} /> {formatNumber(bestScore.score)} {t.pts}</span>}
            {player.duration > 0 && <span className="resume-time">{formatTime(position)} / {formatTime(player.duration)}</span>}
            <span className="resume-arrow"><ArrowRight size={21} /></span>
          </button>
        )}
        <div className="song-sources">
          <button aria-pressed={source === 'builtin'} onClick={() => switchList('builtin')}>{t.included}</button>
          <button aria-pressed={local} onClick={() => switchList('files')}>{t.myFiles}{library.length ? ' (' + library.length + ')' : ''}</button>
          <button aria-pressed={source === 'projects'} onClick={() => switchList('projects')}>{t.projects}{projects?.length ? ' (' + projects.length + ')' : ''}</button>
        </div>
        {source === 'projects' && <>
          <p className="muted small">{!projects ? t.projectsFailed : projects.length ? t.projectHint : t.emptyProjects}</p>
          <ul className="song-list projects">
            {projects?.map(({ id, chart, updated }) => {
              const title = chart.title.trim() || t.untitled
              const deleteLabel = t.deleteProject + ' · ' + title
              function open(edit: boolean) {
                if (id !== projectId || JSON.stringify(chart) !== JSON.stringify(saved)) loadChart(chart, null, id)
                if (edit) useStore.getState().setEditing(true)
                onChoose()
              }
              return (
                <li key={id}>
                  <button className="song" onClick={() => open(false)}>
                    <Melody chart={chart} />
                    <span className="song-info">
                      <span className="song-name">{chart.title || t.untitled}</span>
                      <span className="song-meta muted">{new Date(updated).toLocaleString(lang)} · {chart.bpm}&nbsp;BPM</span>
                    </span>
                  </button>
                  <button aria-label={t.edit + ' · ' + title} onClick={() => open(true)}><Pencil size={16} />{t.edit}</button>
                  <ExportButton chart={chart} />
                  <button className="ghost icon-only delete-project" title={deleteLabel} aria-label={deleteLabel}
                    onClick={() => setPending({ id, title })}>
                    <Trash2 size={18} />
                  </button>
                </li>
              )
            })}
          </ul>
        </>}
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
            const isCurrent = !projectId && resume && current === key && chart.title === saved.title
            const best = records[key]?.best
            const playing = preview.playing === id
            return (
              <li key={id} className={isCurrent ? 'current' : ''}>
                <button className="song" aria-current={isCurrent} onClick={() => {
                  preview.stop()
                  if (!isCurrent) loadChart(chart, song.dropped ? t.droppedNotice(song.dropped) : null)
                  onChoose()
                }}>
                  <Melody chart={chart} />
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
                <button className="song-preview" title={playing ? t.stopSong : t.previewSong} aria-label={(playing ? t.stopSong : t.previewSong) + ' · ' + chart.title}
                  aria-pressed={playing} onClick={() => void preview.toggle(song)}>
                  {playing ? <Square size={14} fill="currentColor" /> : <Headphones size={17} />}
                </button>
              </li>
            )
          })}
        </ul>
        {matches.length > limit && <button onClick={() => setLimit(limit + 50)}>{t.moreSongs} ({matches.length - limit})</button>}
      </div>
      {pending && (
        <ConfirmationDialog
          title={t.deleteProject}
          message={t.deleteProjectConfirm(pending.title)}
          confirmLabel={t.deleteAction}
          error={pending.failed ? t.deleteProjectFailed : undefined}
          onCancel={() => setPending(null)}
          onConfirm={removeProject}
        />
      )}
    </main>
  )
}
