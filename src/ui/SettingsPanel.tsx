import type { ReactNode } from 'react'
import { Info, Monitor, Moon, Play, Sun, Volume2, VolumeX, X } from 'lucide-react'
import { LANGS, type LangPref } from '../i18n'
import { player } from '../audio/player'
import { Switch } from './Switch'
import { noteNameWithOctave } from '../core/pitch'
import { isCalibrated, type SwitchPos } from '../core/profile'
import { t } from '../i18n'
import { RATE_MAX, RATE_MIN, ZOOM_MAX, ZOOM_MIN, activeProfile, useStore } from '../state/store'
import { formatTime } from './usePlayback'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

/**
 * Settings, grouped by topic. A side panel on wide screens (it pushes the railway,
 * so changes are visible right away) and a bottom sheet on phones.
 */
export function SettingsPanel({ onCalibrate, onAbout }: { onCalibrate: () => void; onAbout: () => void }) {
  const s = useStore()
  const profile = activeProfile(s)
  const close = () => s.setSettingsOpen(false)

  return (
    <>
      {s.settingsOpen && <div className="sheet-backdrop" onClick={close} />}
      <aside className={`settings-panel ${s.settingsOpen ? 'open' : ''}`} aria-label={t.settings} aria-hidden={!s.settingsOpen}>
        <div className="panel-head">
          <span className="grabber" />
          <b>{t.settings}</b>
          <button className="ghost icon-only" onClick={close} aria-label={t.close}>
            <X size={20} />
          </button>
        </div>

        <Section title={t.instrument}>
          <div className="field">
            <span>
              {t.profile} {profile.estimated && <em className="tag">{t.estimated}</em>}
            </span>
            <select value={profile.id} onChange={(e) => s.setActiveProfile(e.target.value)} aria-label={t.instrument}>
              {s.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="group">
              <button onClick={onCalibrate}>{t.calibrate}</button>
              {isCalibrated(profile) && (
                <button title={t.resetCalibrationHint} onClick={() => confirm(t.resetCalibrationConfirm) && s.resetProfile(profile.id)}>
                  {t.resetCalibration}
                </button>
              )}
            </div>
          </div>
          <div className="field">
            <span>{t.switchPos}</span>
            <div className="group">
              {(['low', 'mid', 'high'] as SwitchPos[]).map((sw) => (
                <button key={sw} className={profile.switch === sw ? 'on' : ''} onClick={() => s.setSwitch(sw)}>
                  {t.switchLabels[sw]}
                </button>
              ))}
            </div>
          </div>
          <p className="muted small">
            {t.songRange}: {rangeLabel(s.chart.notes.map((n) => n.midi + s.transpose))}
          </p>
        </Section>

        <Section title={t.practice}>
          <label className="field only-short">
            <span>
              {t.tempo} <b>{Math.round(s.rate * 100)}%</b>
            </span>
            <input type="range" min={RATE_MIN} max={RATE_MAX} step={0.05} value={s.rate} onChange={(e) => s.setRate(Number(e.target.value))} onDoubleClick={() => s.setRate(1)} />
          </label>
          <div className="field">
            <span>
              {t.loop}{' '}
              <b>
                {s.loopA !== null ? formatTime(s.loopA) : '–'} → {s.loopB !== null ? formatTime(s.loopB) : '–'}
              </b>
            </span>
            <div className="group" title={t.loopHint}>
              <button className={s.loopA !== null ? 'on' : ''} onClick={() => s.setLoopA(Math.max(0, player.visualTime()))}>{t.loopA}</button>
              <button className={s.loopB !== null ? 'on' : ''} onClick={() => s.setLoopB(Math.max(0, player.visualTime()))}>{t.loopB}</button>
              <button onClick={s.clearLoop} title={t.loopClear} aria-label={t.loopClear}><X size={16} /></button>
            </div>
          </div>
          <Switch checked={s.countIn} onChange={s.setCountIn} label={t.countIn} />
          <div className="field">
            <span>
              {t.transpose} <b>{s.transpose > 0 ? `+${s.transpose}` : s.transpose}</b>
            </span>
            <div className="group wrap">
              <button onClick={() => s.setTranspose(s.transpose - 12)} title={`${t.octave} −`}>−8ª</button>
              <button onClick={() => s.setTranspose(s.transpose - 1)} title={`${t.semitone} −`}>−½</button>
              <button onClick={() => s.setTranspose(s.transpose + 1)} title={`${t.semitone} +`}>+½</button>
              <button onClick={() => s.setTranspose(s.transpose + 12)} title={`${t.octave} +`}>+8ª</button>
              <button onClick={s.autoTranspose} title={t.autoHint}>{t.auto}</button>
            </div>
          </div>
          <label className="field">
            <span>{t.zoom}</span>
            <input type="range" min={ZOOM_MIN} max={ZOOM_MAX} step={10} value={s.zoom} onChange={(e) => s.setZoom(Number(e.target.value))} />
          </label>
        </Section>

        <Section title={t.sound}>
          <div className="field">
            <span>{t.guide}</span>
            <div className="group">
              <button className={s.guideMuted ? '' : 'on'} onClick={() => s.setGuide(s.guideVolume, !s.guideMuted)} title={s.guideMuted ? t.unmute : t.mute}>
                {s.guideMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input type="range" min={0} max={1} step={0.05} value={s.guideVolume} onChange={(e) => s.setGuide(Number(e.target.value), false)} aria-label={t.guide} />
            </div>
          </div>
          <div className="field">
            <span>{t.timbre}</span>
            <div className="group">
              {(['otamatone', 'simple'] as const).map((tb) => (
                <button
                  key={tb}
                  className={!s.guideMuted && s.guideTimbre === tb ? 'on' : ''}
                  onClick={() => {
                    s.setGuideTimbre(tb)
                    if (s.guideMuted) s.setGuide(s.guideVolume, false)
                  }}
                >
                  {tb === 'otamatone' ? t.timbreOtamatone : t.timbreSimple}
                </button>
              ))}
              <button className={s.guideMuted ? 'on' : ''} onClick={() => s.setGuide(s.guideVolume, true)}>{t.timbreNone}</button>
            </div>
            <div className="group">
              <button onClick={() => void player.previewPhrase()} title={t.testSoundHint} disabled={s.guideMuted}><Play size={15} /> {t.testSound}</button>
            </div>
          </div>
        </Section>

        <Section title={t.micMode}>
          <div className="field">
            <div className="group wrap">
              <button className={s.waitMode ? 'on' : ''} onClick={() => s.setMicSettings({ waitMode: !s.waitMode })} title={t.waitHint}>
                {t.waitMode}
              </button>
              <button className={s.octaveStrict ? '' : 'on'} onClick={() => s.setMicSettings({ octaveStrict: !s.octaveStrict })}>
                {s.octaveStrict ? t.octaveExact : t.octaveAny}
              </button>
              <button className={s.guideWithMic ? 'on' : ''} onClick={() => s.setMicSettings({ guideWithMic: !s.guideWithMic })} title={t.guideWithMicHint}>
                {t.guideWithMic}
              </button>
            </div>
          </div>
          <div className="field">
            <span>{t.scoring}</span>
            <div className="group" title={t.pointsHint}>
              <button className={s.points ? 'on' : ''} onClick={() => s.setMicSettings({ points: true })}>{t.pointsOn}</button>
              <button className={!s.points ? 'on' : ''} onClick={() => s.setMicSettings({ points: false })}>{t.pointsOff}</button>
            </div>
          </div>
          <label className="field">
            <span>
              {t.tolerance} <b>±{s.toleranceCents}¢</b>
            </span>
            <input type="range" min={15} max={100} step={5} value={s.toleranceCents} onChange={(e) => s.setMicSettings({ toleranceCents: Number(e.target.value) })} />
          </label>
        </Section>

        <Section title={t.display}>
          <div className="field">
            <span>{t.trackStyle}</span>
            <div className="group" role="group" aria-label={t.trackStyle}>
              <button className={!s.highContrast ? 'on' : ''} aria-pressed={!s.highContrast} onClick={() => s.setHighContrast(false)}>{t.classic}</button>
              <button className={s.highContrast ? 'on' : ''} aria-pressed={s.highContrast} onClick={() => s.setHighContrast(true)}>{t.highContrast}</button>
            </div>
          </div>
          <div className="field">
            <span>{t.linesLabel}</span>
            <div className="group">
              <button className={s.hideUnused ? 'on' : ''} onClick={() => s.setHideUnused(true)}>{t.onlyUsed}</button>
              <button className={!s.hideUnused ? 'on' : ''} onClick={() => s.setHideUnused(false)}>{t.allNotes}</button>
            </div>
          </div>
          <div className="field">
            <span>{t.naming}</span>
            <div className="group">
              <button className={s.naming === 'letters' ? 'on' : ''} onClick={() => s.setNaming('letters')}>{t.letters}</button>
              <button className={s.naming === 'solfege' ? 'on' : ''} onClick={() => s.setNaming('solfege')}>{t.solfege}</button>
            </div>
          </div>
          <div className="field">
            <span>{t.theme}</span>
            <div className="group">
              <button className={s.theme === 'system' ? 'on' : ''} onClick={() => s.setTheme('system')}><Monitor size={16} /> {t.themeSystem}</button>
              <button className={s.theme === 'light' ? 'on' : ''} onClick={() => s.setTheme('light')}><Sun size={16} /> {t.themeLight}</button>
              <button className={s.theme === 'dark' ? 'on' : ''} onClick={() => s.setTheme('dark')}><Moon size={16} /> {t.themeDark}</button>
            </div>
          </div>
          <label className="field">
            <span>{t.language}</span>
            <select value={s.lang} onChange={(e) => s.setLang(e.target.value as LangPref)}>
              <option value="system">{t.themeSystem}</option>
              {LANGS.map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </label>
        </Section>

        <p className="muted small shortcuts only-wide">{t.shortcuts}</p>
        <button className="ghost about-link only-short" onClick={onAbout}>
          <Info size={16} /> {t.about}
        </button>
      </aside>
    </>
  )
}

function rangeLabel(midis: number[]) {
  if (midis.length === 0) return '–'
  return `${noteNameWithOctave(Math.min(...midis))}–${noteNameWithOctave(Math.max(...midis))}`
}
