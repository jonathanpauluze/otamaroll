import { PitchDetector } from 'pitchy'

export interface PitchReading {
  freq: number
  clarity: number
  /** Fractional midi note (median of the last readings). */
  midi: number
}

const HISTORY = 5
const MIN_CLARITY = 0.9

/**
 * Microphone pitch detection (McLeod method via pitchy). Uses its own
 * AudioContext with browser processing off, so the Otamatone's raw tone arrives.
 */
export class MicPitch {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  private detector: PitchDetector<Float32Array<ArrayBuffer>> | null = null
  private buf: Float32Array<ArrayBuffer> | null = null
  private history: number[] = []

  static supported() {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  }

  async start(deviceId = '', onEnded?: () => void) {
    if (this.ctx) return
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(deviceId && { deviceId: { exact: deviceId } }), echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    if (onEnded) this.stream.getAudioTracks()[0]?.addEventListener('ended', onEnded, { once: true })
    this.ctx = new AudioContext()
    const source = this.ctx.createMediaStreamSource(this.stream)
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 2048
    source.connect(this.analyser)
    this.buf = new Float32Array(this.analyser.fftSize)
    this.detector = PitchDetector.forFloat32Array(this.analyser.fftSize)
    this.detector.minVolumeDecibels = -45
  }

  read(): PitchReading | null {
    if (!this.analyser || !this.detector || !this.buf || !this.ctx) return null
    this.analyser.getFloatTimeDomainData(this.buf)
    const [freq, clarity] = this.detector.findPitch(this.buf, this.ctx.sampleRate)
    if (clarity < MIN_CLARITY || freq < 40 || freq > 5000) {
      this.history = []
      return null
    }
    this.history.push(69 + 12 * Math.log2(freq / 440))
    if (this.history.length > HISTORY) this.history.shift()
    const sorted = [...this.history].sort((a, b) => a - b)
    return { freq, clarity, midi: sorted[sorted.length >> 1] }
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.ctx = null
    this.stream = null
    this.analyser = null
    this.detector = null
    this.buf = null
    this.history = []
  }
}
