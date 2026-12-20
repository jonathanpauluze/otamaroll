import { useState } from 'react'
import { Check, ChevronUp, Mic, MicOff, Pencil, X } from 'lucide-react'
import { noteNameWithOctave } from '../core/pitch'
import { activeRange, factoryCalibration, isFactoryId, type Profile, type SwitchPos } from '../core/profile'
import { stemPosition } from '../core/stemModel'
import { t } from '../i18n'
import { activeProfile, useStore } from '../state/store'
import { StemEditor } from './StemEditor'
import { useMicPitch, type MicState } from './useMicPitch'

const NOTE_OPTIONS = Array.from({ length: 96 }, (_, i) => 24 + i) // C1..B8
const SWITCHES: SwitchPos[] = ['low', 'mid', 'high']

export function Calibration({ onClose }: { onClose: () => void }) {
  const store = useStore()
  const [draft, setDraft] = useState<Profile>(() => structuredClone(activeProfile(store)))
  const [step, setStep] = useState<'range' | 'positions'>('range')
  // The profile name is edited in place of the picker, so it is never shown twice.
  const [renaming, setRenaming] = useState(false)
  const mic = useMicPitch()
  const range = activeRange(draft)

  const dirty = JSON.stringify(draft) !== JSON.stringify(store.profiles.find((p) => p.id === draft.id))

  function switchProfile(id: string) {
    if (dirty && !confirm(t.discardChanges)) return
    store.setActiveProfile(id)
    setDraft(structuredClone(useStore.getState().profiles.find((p) => p.id === id)!))
  }

  function setRange(edge: 'low' | 'high', midi: number) {
    const next = { ...range, [edge]: midi }
    if (next.high - next.low < 5) return
    setDraft({ ...draft, estimated: false, ranges: { ...draft.ranges, [draft.switch]: next } })
  }

  function save() {
    store.saveProfile(draft)
    store.setActiveProfile(draft.id)
    onClose()
  }

  return (
    <div className="calibration" role="dialog" aria-modal="true" aria-label={t.calibrationTitle}>
      <header className="cal-head">
        <h2>{t.calibrationTitle}</h2>
        <div className="group cal-profile">
          {renaming ? (
            <>
              <input
                autoFocus
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && setRenaming(false)}
                aria-label={t.profileName}
              />
              <button className="icon-only" onClick={() => setRenaming(false)} aria-label={t.done} data-tip={t.done} data-tip-pos="bottom">
                <Check size={18} />
              </button>
            </>
          ) : (
            <>
              <select value={draft.id} onChange={(e) => switchProfile(e.target.value)} aria-label={t.instrument}>
                {store.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {/* The draft's name, so a rename shows before saving. */}
                    {p.id === draft.id ? draft.name : p.name}
                  </option>
                ))}
              </select>
              <button className="icon-only" onClick={() => setRenaming(true)} aria-label={t.profileName} data-tip={t.profileName} data-tip-pos="bottom">
                <Pencil size={16} />
              </button>
            </>
          )}
        </div>
        <button className="ghost close icon-only" onClick={onClose} aria-label={t.close}>
          <X size={20} />
        </button>
      </header>

      <Tuner mic={mic} />

      <nav className="tabs">
        <button className={step === 'range' ? 'on' : ''} onClick={() => setStep('range')}>
          {t.stepRange}
        </button>
        <button className={step === 'positions' ? 'on' : ''} onClick={() => setStep('positions')}>
          {t.stepPositions}
        </button>
        <div className="group switch-pick">
          <span className="muted">{t.switchPos}</span>
          {SWITCHES.map((sw) => (
            <button key={sw} className={draft.switch === sw ? 'on' : ''} onClick={() => setDraft({ ...draft, switch: sw })}>
              {t.switchLabels[sw]}
            </button>
          ))}
        </div>
      </nav>

      <div className="cal-body">
        {step === 'range' ? (
          <div className="cal-range-layout">
          <section className="cal-range">
            <p>{t.rangeIntro(t.switchLabels[draft.switch])}</p>
            {(['low', 'high'] as const).map((edge) => (
              <div className="field-row" key={edge}>
                <span className="field-label">{edge === 'low' ? t.lowest : t.highest}</span>
                <NoteSelect value={range[edge]} onChange={(m) => setRange(edge, m)} />
                <button disabled={mic.stableNote === null} onClick={() => mic.stableNote !== null && setRange(edge, mic.stableNote)}>
                  {t.useDetected}
                  {mic.stableNote !== null && ` (${noteNameWithOctave(mic.stableNote)})`}
                </button>
              </div>
            ))}
            <p className="muted">
              {range.high - range.low} {t.semitones} · {draft.estimated ? t.estimated : t.measured}
            </p>
            <div className="field-row">
              <span className="field-label"><span className="swatch" aria-hidden="true" />{t.comfort}</span>
              <input
                type="number"
                min={5}
                max={range.high - range.low}
                value={draft.comfortSpan}
                onChange={(e) => setDraft({ ...draft, comfortSpan: Math.max(5, Number(e.target.value) || 5) })}
              />
              <span className="muted">
                {noteNameWithOctave(range.low)}–{noteNameWithOctave(Math.min(range.high, range.low + draft.comfortSpan))}
              </span>
            </div>
            <p className="muted small">{t.comfortHint}</p>
          </section>
            {/* The range is a stretch of the stem: show it, with the comfortable part lit. */}
            <div className="cal-range-stem" aria-hidden="true">
              <StemEditor
                range={range}
                anchors={draft.anchors}
                naming={store.naming}
                liveNote={mic.reading ? Math.round(mic.reading.midi) : null}
                readOnly
                highlight={{ from: 0, to: Math.min(range.high - range.low, draft.comfortSpan) }}
              />
            </div>
          </div>
        ) : (
          <section className="cal-positions">
            <StemEditor
              range={range}
              anchors={draft.anchors}
              naming={store.naming}
              liveNote={mic.reading ? Math.round(mic.reading.midi) : null}
              onChange={(anchors) => setDraft({ ...draft, anchors })}
            />
            <div className="anchor-panel">
              <p>{t.positionsIntro}</p>
              <p className="muted small">{t.dragHint}</p>
              <h3>{t.anchors}</h3>
              {draft.anchors.length === 0 && <p className="muted small">{t.noAnchors}</p>}
              <ul className="anchor-list">
                {draft.anchors.map((a) => (
                  <li key={a.offset}>
                    <b>{noteNameWithOctave(range.low + a.offset)}</b>
                    <span className="muted">{Math.round(a.pos * 100)}%</span>
                    <button className="ghost" aria-label={t.removeAnchor} onClick={() => setDraft({ ...draft, anchors: draft.anchors.filter((x) => x !== a) })}>
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="group wrap">
                {mic.stableNote !== null && mic.stableNote >= range.low && mic.stableNote <= range.high && (
                  <button onClick={() => addAnchor(mic.stableNote!)}>
                    {t.addDetected} ({noteNameWithOctave(mic.stableNote)})
                  </button>
                )}
                {draft.anchors.length > 0 && <button onClick={() => setDraft({ ...draft, anchors: [] })}>{t.clearAnchors}</button>}
              </div>
            </div>
          </section>
        )}
      </div>

      <footer className="cal-foot">
        {/* Profile-wide actions, out of the way of the calibration itself. */}
        <details className="menu">
          <summary>
            {t.profileMenu} <ChevronUp size={16} />
          </summary>
          <div className="menu-list" role="menu">
            <button
              role="menuitem"
              onClick={(e) => {
                const id = store.duplicateProfile(draft.id)
                store.setActiveProfile(id)
                setDraft(structuredClone(useStore.getState().profiles.find((p) => p.id === id)!))
                e.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              {t.duplicate}
            </button>
            <button
              role="menuitem"
              onClick={(e) => {
                setDraft(factoryCalibration(draft))
                e.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              {t.resetFactory}
            </button>
            {!isFactoryId(draft.id) && (
              <button
                role="menuitem"
                className="danger"
                onClick={() => {
                  store.deleteProfile(draft.id)
                  onClose()
                }}
              >
                {t.deleteProfile}
              </button>
            )}
          </div>
        </details>
        <span className="spacer" />
        <button onClick={onClose}>{t.cancel}</button>
        <button className="primary" onClick={save}>
          {t.save}
        </button>
      </footer>
    </div>
  )

  function addAnchor(midi: number) {
    const offset = midi - range.low
    if (draft.anchors.some((a) => a.offset === offset)) return
    // Starts where the current model puts it; the user then drags it.
    setDraft({ ...draft, anchors: [...draft.anchors, { offset, pos: currentPos(draft, offset) }].sort((a, b) => a.offset - b.offset) })
  }
}

function currentPos(p: Profile, offset: number) {
  const r = activeRange(p)
  return Math.round(stemPosition(offset, r.high - r.low, p.anchors) * 1000) / 1000
}

function NoteSelect({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {NOTE_OPTIONS.map((m) => (
        <option key={m} value={m}>
          {noteNameWithOctave(m)}
        </option>
      ))}
    </select>
  )
}

function Tuner({ mic }: { mic: MicState }) {
  const r = mic.reading
  const note = r ? Math.round(r.midi) : null
  const cents = r ? Math.round((r.midi - Math.round(r.midi)) * 100) : 0
  return (
    <div className="tuner">
      <button className={mic.on ? 'on' : ''} onClick={mic.toggle}>
        {mic.on ? <MicOff size={18} /> : <Mic size={18} />} {mic.on ? t.micOff : t.micOn}
      </button>
      {mic.on && (
        <div className="tuner-read">
          {note !== null ? (
            <>
              <b className="tuner-note">{noteNameWithOctave(note)}</b>
              <span className="tuner-cents">
                {cents > 0 ? `+${cents}` : cents}¢ · {r!.freq.toFixed(0)} Hz
              </span>
              <span className="tuner-meter">
                <span style={{ left: `${50 + cents}%` }} />
              </span>
              {mic.stableNote === note && <span className="held">● {t.held}</span>}
            </>
          ) : (
            <span className="muted">{t.micHint}</span>
          )}
        </div>
      )}
      {mic.error && <span className="error">{mic.error}</span>}
    </div>
  )
}
