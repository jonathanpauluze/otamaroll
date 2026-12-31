import { useLayoutEffect, useRef, useState } from 'react'
import { Download, PlusSquare, Share, Compass } from 'lucide-react'
import { t } from '../i18n'
import { dismissInstall, ios, requestInstall, useInstall } from '../state/install'
import { Switch } from './Switch'
import { useStore } from '../state/store'

function InstallGuide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog className="modal install-guide" ref={ref} aria-modal="true" aria-labelledby="install-heading"
      onCancel={close} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div>
        <h2 id="install-heading">{t.installApp}</h2>
        <ol>
          <li><Compass aria-hidden="true" />{t.installSafari}</li>
          <li><Share aria-hidden="true" />{t.installShare}</li>
          <li><PlusSquare aria-hidden="true" />{t.installHome}</li>
        </ol>
        <button type="button" className="primary" onClick={close}>{t.close}</button>
      </div>
    </dialog>
  )
}

function InstallButton({ compact = false }) {
  const [guide, setGuide] = useState(false)
  const [error, setError] = useState(false)
  return (
    <>
      <button className={compact ? 'primary' : ''} onClick={() => {
        if (ios) setGuide(true)
        else void requestInstall().catch(() => setError(true))
      }}>
        {!compact && <Download size={16} />}{compact ? t.install : t.installApp}
      </button>
      {guide && <InstallGuide close={() => setGuide(false)} />}
      {error && <small role="alert">{t.installBrowser}</small>}
    </>
  )
}

export function InstallBanner() {
  const { installed, hidden, offline, prompt } = useInstall()
  if (installed || hidden || !offline || (!ios && !prompt)) return null
  return (
    <aside className="install-banner" aria-label={t.installApp}>
      <img width="44" height="44" src="/icon-192.png" alt="" />
      <div className="install-copy"><strong>{t.installApp}</strong><span>{t.installHint}</span></div>
      <div className="install-actions">
        <button className="ghost" onClick={dismissInstall}>{t.notNow}</button>
        <InstallButton compact />
      </div>
    </aside>
  )
}

export function AppSettings() {
  const keepAwake = useStore(s => s.keepAwake)
  const { installed, offline, failed, prompt } = useInstall()
  return (
    <>
      {'wakeLock' in navigator && (
        <Switch label={t.keepAwake} checked={keepAwake} onChange={value => useStore.setState({ keepAwake: value })} />
      )}
      {offline && <p className="muted small">{t.offlineReady}</p>}
      {failed && <p className="muted small">{t.offlineFailed}</p>}
      {!installed && (prompt || ios) && <InstallButton />}
      {!installed && !prompt && !ios && offline && <p className="muted small">{t.installBrowser}</p>}
    </>
  )
}
