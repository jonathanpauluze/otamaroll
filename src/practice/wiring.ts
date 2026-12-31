import { player } from '../audio/player'
import { MicPitch } from '../audio/micPitch'
import { t } from '../i18n'
import { useStore } from '../state/store'
import { practice } from './practice'

type S = ReturnType<typeof useStore.getState>

function configure(s: S) {
  practice.configure({
    chart: s.chart,
    transpose: s.transpose,
    settings: { toleranceCents: s.toleranceCents, octaveStrict: s.octaveStrict, holdMs: 80 },
    waitMode: s.waitMode,
    points: s.points,
  })
  // The mic would hear the guide from the speakers and count it as the player.
  player.setGuideSuppressed(s.micOn && !s.guideWithMic)
}

async function setListening(on: boolean) {
  if (!on) return practice.stop()
  if (!window.isSecureContext || !MicPitch.supported()) {
    useStore.setState({ micOn: false, notice: t.micNeedsHttps })
    return
  }
  try {
    await practice.start(useStore.getState().micDeviceId, () => {
      useStore.setState({ micOn: false, notice: t.micUnavailable })
    })
  } catch (e) {
    const denied = e instanceof Error && e.name === 'NotAllowedError'
    useStore.setState({ micOn: false, notice: denied ? t.micDenied : t.micUnavailable })
  }
}

/** Keeps the practice controller in sync with the store. Call once at startup. */
export function wirePractice() {
  configure(useStore.getState())
  return useStore.subscribe((s, prev) => {
    if (
      s.chart !== prev.chart ||
      s.transpose !== prev.transpose ||
      s.toleranceCents !== prev.toleranceCents ||
      s.octaveStrict !== prev.octaveStrict ||
      s.waitMode !== prev.waitMode ||
      s.points !== prev.points ||
      s.micOn !== prev.micOn ||
      s.guideWithMic !== prev.guideWithMic
    ) {
      configure(s)
    }
    if (s.micOn !== prev.micOn || (s.micOn && s.micDeviceId !== prev.micDeviceId)) void setListening(s.micOn)
  })
}
