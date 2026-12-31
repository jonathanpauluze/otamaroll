import { usePractice } from './usePractice'
import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { useStore } from '../state/store'

async function audioInputs(media: MediaDevices) {
  const devices = await media.enumerateDevices()
  return devices.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default')
}

export function MicrophoneSelect() {
  const selected = useStore(s => s.micDeviceId)
  const { listening } = usePractice()
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([])
  const [error, setError] = useState('')
  const [requesting, setRequesting] = useState(false)
  const media = navigator.mediaDevices

  useEffect(() => {
    if (!media?.enumerateDevices) return
    let version = 0
    async function refresh() {
      const request = ++version
      try {
        const devices = await audioInputs(media)
        if (version !== request) return
        setInputs(devices)
      } catch {
        if (version === request) setError(t.micUnavailable)
      }
    }
    void refresh()
    media.addEventListener('devicechange', refresh)
    return () => {
      version++
      media.removeEventListener('devicechange', refresh)
    }
  }, [media, listening])

  async function authorize() {
    setRequesting(true)
    setError('')
    try {
      const stream = await media.getUserMedia({ audio: true })
      try {
        setInputs(await audioInputs(media))
      } finally {
        stream.getTracks().forEach(track => track.stop())
      }
    } catch (e) {
      setError(e instanceof Error && e.name === 'NotAllowedError' ? t.micDenied : t.micUnavailable)
    } finally {
      setRequesting(false)
    }
  }

  if (!media?.enumerateDevices) return <p className="muted small">{window.isSecureContext ? t.micUnavailable : t.micNeedsHttps}</p>
  const missing = selected && !inputs.some(d => d.deviceId === selected)
  return (
    <div className="field">
      <label htmlFor="mic-input">{t.micInput}</label>
      <select id="mic-input" value={selected} onChange={e => {
        setError('')
        useStore.getState().setMicSettings({ micDeviceId: e.target.value })
      }}>
        <option value="">{t.micDefault}</option>
        {missing && <option value={selected} disabled>{t.micMissing}</option>}
        {inputs.map((input, i) => (
          <option key={input.deviceId} value={input.deviceId}>{input.label || t.micMode + ' ' + (i + 1)}</option>
        ))}
      </select>
      {!inputs.some(input => input.label) && (
        <button disabled={requesting} onClick={authorize}>{t.micList}</button>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
