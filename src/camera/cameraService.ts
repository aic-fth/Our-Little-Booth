export type Facing = 'user' | 'environment'

type ZoomCap = MediaTrackCapabilities & { zoom?: { min?: number; max?: number } }

export function applyWideZoom(stream: MediaStream | null, enabled: boolean) {
  const track = stream?.getVideoTracks()[0]
  const zoom = (track?.getCapabilities?.() as ZoomCap | undefined)?.zoom
  if (!track || !zoom || typeof zoom.min !== 'number' || zoom.min >= 1) return
  const target = enabled ? zoom.min : Math.min(zoom.max ?? 1, Math.max(zoom.min, 1))
  void track.applyConstraints({ advanced: [{ zoom: target } as MediaTrackConstraintSet] }).catch(() => undefined)
}

export async function requestCamera(facing: Facing, switching: boolean, deviceId?: string) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError')
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } :
        { facingMode: switching ? { exact: facing } : { ideal: facing } }),
      width: { ideal: 1920 }, height: { ideal: 1440 },
    },
  })
}

export function cameraError(error: unknown) {
  switch (error instanceof Error ? error.name : '') {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access is blocked. Allow camera access in your browser or device settings, then retry.'
    case 'NotSupportedError':
      return 'Open this site over HTTPS in a current browser, then try again.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'That camera is unavailable. Connect a camera or retry with the default camera.'
    default:
      return 'The camera stopped or is busy. Close other camera apps and retry.'
  }
}

export function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.onended = null
    track.stop()
  }
}

export function shutter(context: AudioContext) {
  const tone = context.createOscillator()
  const volume = context.createGain()
  const now = context.currentTime
  tone.frequency.setValueAtTime(1500, now)
  tone.frequency.exponentialRampToValueAtTime(180, now + .07)
  volume.gain.setValueAtTime(.09, now)
  volume.gain.exponentialRampToValueAtTime(.001, now + .08)
  tone.connect(volume).connect(context.destination)
  tone.start(now)
  tone.stop(now + .09)
}

// Schedule a quiet, original arpeggio on the same disposable output as the shutter.
export function playKeys(context: AudioContext, duration: number) {
  const notes = [261.63, 329.63, 392, 493.88, 440, 392, 329.63, 293.66]
  for (let i = 0; i * .6 < duration; i++) {
    const start = context.currentTime + i * .6
    const note = context.createOscillator()
    const gain = context.createGain()
    note.frequency.value = notes[i % notes.length]
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(.045, start + .01)
    gain.gain.exponentialRampToValueAtTime(.0001, start + 1.5)
    note.connect(gain).connect(context.destination)
    note.start(start)
    note.stop(start + 1.5)
  }
}
