import { useEffect, useRef, useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { activeRange } from '../core/profile'
import { stemPosition } from '../core/stemModel'
import { isSharp, noteName } from '../core/pitch'
import type { Chart } from '../core/types'
import { t } from '../i18n'
import { Railway } from '../render/railway'
import { activeProfile, useStore } from '../state/store'
import { LogoLockup } from './Logo'
import { useDark } from './theme'


const ARRIVAL = 1.6
const RELEASE = 3
type Phase = 'ready' | 'approach' | 'hold' | 'release' | 'done'

function middleNote() {
  const profile = activeProfile(useStore.getState())
  const { low, high } = activeRange(profile)
  let best = low
  let distance = Infinity
  for (let midi = low; midi <= high; midi++) {
    if (isSharp(midi)) continue
    const d = Math.abs(stemPosition(midi - low, high - low, profile.anchors) - 0.5)
    if (d < distance) {
      best = midi
      distance = d
    }
  }
  return best
}

// An isolated visual clock lets the lesson use the actual railway without
// changing the user's chart, loop, transport position or score.
export function FirstNote({ home, onExit }: { home: boolean; onExit: (calibrate: boolean) => void }) {
  const startButton = useRef<HTMLButtonElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const clock = useRef(0)
  const [loaded, setLoaded] = useState(false)
  const [phase, setPhase] = useState<Phase>('ready')
  const [midi] = useState(middleNote)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const dark = useDark()
  const naming = useStore(s => s.naming)
  const highContrast = useStore(s => s.highContrast)
  const profile = useStore(activeProfile)
  const running = phase === 'approach' || phase === 'hold' || phase === 'release'

  useEffect(() => {
    const el = host.current!
    const railway = new Railway(() => clock.current, () => clock.current > 0 && clock.current < RELEASE)
    const chart: Chart = {
      version: 1, title: '', bpm: 75, timeSignature: [4, 4], offset: 0,
      notes: [{ time: ARRIVAL, duration: RELEASE - ARRIVAL, midi }],
    }
    const update = () => railway.update({
      chart, lesson: true, transpose: 0, naming, highContrast, dark, hideUnused: true,
      zoom: Math.max(1, Math.min(230, (el.clientWidth - (el.clientWidth < 640 ? 64 : 116)) / RELEASE)),
      loop: { a: null, b: null }, selecting: false, editing: false, grid: 4,
      selected: null, stemRange: activeRange(profile), anchors: profile.anchors,
    })
    let live = true
    void railway.mount(el).then(() => { if (live) setLoaded(true) })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      live = false
      observer.disconnect()
      railway.destroy()
    }
  }, [dark, highContrast, midi, naming, profile])

  useEffect(() => {
    if (!running) return
    const start = performance.now()
    let frame: number
    function tick(now: number) {
      const seconds = Math.max(0, (now - start) / 1000)
      clock.current = reduced ? (seconds < ARRIVAL ? 0 : seconds < RELEASE ? ARRIVAL : RELEASE + 1) : seconds
      if (seconds >= RELEASE + 0.85) {
        clock.current = 0
        setPhase('done')
        return
      }
      setPhase(seconds < ARRIVAL ? 'approach' : seconds < RELEASE ? 'hold' : 'release')
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, reduced])

  useEffect(() => {
    if (loaded && !running) startButton.current?.focus({ preventScroll: true })
  }, [loaded, running])

  useEffect(() => {
    function skip(e: KeyboardEvent) {
      if (e.key === 'Escape') exit()
    }
    document.addEventListener('keydown', skip)
    return () => document.removeEventListener('keydown', skip)
  })

  function exit(calibrate = false) {
    onExit(calibrate)
  }

  const done = phase === 'done'
  const cue = { ready: t.firstNote, approach: t.watchNote, hold: t.pressNow, release: t.releaseNow, done: t.firstNote }
  return (
    <div className="lesson" data-phase={phase} role="dialog" aria-modal="true" aria-label={t.howToPlay}>
      <header>
        <LogoLockup />
        <button className="ghost" onClick={() => exit()}>{done ? t.close : t.skipLesson}</button>
      </header>
      <main className="stage">
        <div className="railway" ref={host} />
        <div className="lesson-cue" role="status">{cue[phase]}</div>
      </main>
      <footer>
        <p>{done ? t.calibrationTip : t.noteInstruction(noteName(midi, naming))}</p>
        <div className="lesson-actions">
          {done && <button onClick={() => setPhase('approach')}><RotateCcw size={16} />{t.lessonAgain}</button>}
          {done && <button onClick={() => exit(true)}>{t.calibrate}</button>}
          <button ref={startButton} className="primary" disabled={!loaded || running}
            onClick={() => done ? exit() : setPhase('approach')}>
            {!done && <Play size={16} fill="currentColor" />}
            {done ? (home ? t.chooseMusic : t.toSong) : running ? t.lessonRunning : t.tryLesson}
          </button>
        </div>
      </footer>
    </div>
  )
}
