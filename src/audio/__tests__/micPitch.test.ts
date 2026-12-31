import { afterEach, expect, it, vi } from 'vitest'
import { MicPitch } from '../micPitch'

afterEach(() => vi.unstubAllGlobals())

it.each(['', 'usb-input'])('requests the selected input "%s" and releases its track', async deviceId => {
  const stop = vi.fn()
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] })
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal('AudioContext', class {
    createMediaStreamSource() { return { connect: vi.fn() } }
    createAnalyser() { return {} }
    close() {}
  })
  const mic = new MicPitch()
  await mic.start(deviceId)
  expect(getUserMedia.mock.calls[0][0].audio.deviceId).toEqual(deviceId ? { exact: deviceId } : undefined)
  mic.stop()
  expect(stop).toHaveBeenCalledOnce()
})
