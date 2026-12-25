import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '../booth/session'
import { applyWideZoom, cameraError, playKeys, requestCamera, shutter, stopTracks, type Facing } from './cameraService'
import { captureFrame } from './imageProcessing'

type Phase = 'initial' | 'idle' | 'requesting' | 'ready' | 'countdown' | 'capturing' | 'reviewing' | 'error'

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    function cancel() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export function useCaptureSession(session: Session, count: 1 | 3 | 4, preset?: string[]) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const operation = useRef<AbortController | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const wakeLock = useRef<WakeLockSentinel | null>(null)
  const running = useRef(false)
  const urls = useRef(new Set<string>())
  const [phase, setPhase] = useState<Phase>(preset?.length ? 'reviewing' : 'initial')
  const [photos, setPhotos] = useState<string[]>(() => preset ?? [])
  const [originals, setOriginals] = useState<string[]>([])
  const [frame, setFrame] = useState(0)
  const [single, setSingle] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [message, setMessage] = useState('')
  const [mirrored, setMirrored] = useState(true)
  const [wide, setWide] = useState(false)
  const wideChosen = useRef(false)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [deviceId, setDeviceId] = useState('')
  const [deviceHint, setDeviceHint] = useState('')
  const scan = useRef(0)
  const [sound, setSound] = useState(false)

  const release = useCallback(() => {
    operation.current?.abort()
    operation.current = null
    running.current = false
    if (stream.current) stopTracks(stream.current)
    stream.current = null
    if (video.current) video.current.srcObject = null
    if (audio.current) void audio.current.close().catch(() => undefined)
    audio.current = null
    if (wakeLock.current) void wakeLock.current.release().catch(() => undefined)
    wakeLock.current = null
  }, [])

  useEffect(() => {
    const owned = urls.current
    function interrupt() {
      if (!operation.current) return
      release()
      setMessage('Camera paused while you were away. Activate it to continue.')
      setPhase('idle')
    }
    function visibility() {
      if (document.hidden) interrupt()
    }
    window.addEventListener('pagehide', interrupt)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('pagehide', interrupt)
      document.removeEventListener('visibilitychange', visibility)
      release()
      owned.forEach(url => URL.revokeObjectURL(url))
      owned.clear()
    }
  }, [release])

  // Keep the previous set until a retake succeeds so Cancel can restore it.
  useEffect(() => {
    for (const url of urls.current) {
      if (!photos.includes(url) && !originals.includes(url)) {
        URL.revokeObjectURL(url)
        urls.current.delete(url)
      }
    }
  }, [photos, originals])

  function fail(reason: string) {
    release()
    setMessage(reason)
    setPhase('error')
  }

  async function refreshCameras(manual = false) {
    const signal = operation.current?.signal
    if (!signal || signal.aborted) return
    const request = ++scan.current
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      if (signal.aborted || request !== scan.current) return
      const inputs = devices.filter(d => d.kind === 'videoinput')
      setCameras(inputs)
      setDeviceHint(manual && inputs.length < 2 ? 'No other cameras found. Check your webcam connection.' : '')
    } catch {
      if (!signal.aborted) setDeviceHint('Could not list cameras. Check camera permissions and refresh.')
    }
  }

  async function open(facing: Facing = 'user', switching = false, selected = deviceId) {
    release()
    const controller = new AbortController()
    operation.current = controller
    const { signal } = controller
    setMessage('')
    setPhase('requesting')
    setDeviceHint('')
    try {
      const next = await requestCamera(facing, switching, selected)
      if (signal.aborted || !video.current) return stopTracks(next)
      stream.current = next
      const track = next.getVideoTracks()[0]
      if (!track || track.readyState === 'ended') throw new Error('No camera')
      track.onended = () => {
        if (!signal.aborted) fail('Camera disconnected. Reconnect it and retry.')
      }
      const settings = track.getSettings()
      setDeviceId(settings.deviceId || selected)
      setMirrored((settings.facingMode || facing) !== 'environment')
      video.current.srcObject = next
      await video.current.play()
      if (signal.aborted) return
      const isPortrait = (video.current.videoHeight || settings.height || 0) > (video.current.videoWidth || settings.width || 0)
      const nextWide = wideChosen.current ? wide : isPortrait
      setWide(nextWide)
      applyWideZoom(next, nextWide)
      setPhase('ready')
      navigator.mediaDevices.addEventListener('devicechange', () => void refreshCameras(), { signal })
      void refreshCameras()
    } catch (error) {
      if (!signal.aborted) fail(cameraError(error))
    }
  }

  async function start() {
    const signal = operation.current?.signal
    const player = video.current
    if (phase !== 'ready' || !signal || !player || running.current) return
    running.current = true
    if ((sound || session.music === 'Piano') && typeof AudioContext !== 'undefined') {
      try {
        audio.current = new AudioContext()
        if (session.music === 'Piano') playKeys(audio.current, (single ? 1 : count - frame) * (session.countdown + .4))
        void audio.current.resume().catch(() => undefined)
      } catch { /* Optional sound must never prevent a capture. */ }
    }
    if ('wakeLock' in navigator) {
      void navigator.wakeLock.request('screen').then(sentinel => {
        if (signal.aborted) void sentinel.release().catch(() => undefined)
        else wakeLock.current = sentinel
      }).catch(() => undefined)
    }
    const result = [...photos]
    try {
      for (let i = frame; i < (single ? frame + 1 : count); i++) {
        setFrame(i)
        setPhase('countdown')
        const deadline = Date.now() + session.countdown * 1000
        let shown: number = session.countdown
        setSeconds(shown)
        while (true) {
          const remaining = deadline - Date.now()
          if (remaining <= 0) break
          const next = Math.ceil(remaining / 1000)
          if (next !== shown) {
            shown = next
            setSeconds(next)
          }
          await wait(Math.min(250, remaining), signal)
          if (signal.aborted) return
        }
        setPhase('capturing')
        if (sound && audio.current?.state === 'running') {
          try { shutter(audio.current) } catch { setSound(false) }
        }
        if (player.paused || player.readyState < 2) {
          await player.play().catch(() => undefined)
          await wait(50, signal)
          if (signal.aborted) return
        }
        const blob = await captureFrame(player, mirrored, session.filter, wide)
        if (signal.aborted) return
        await wait(280, signal)
        if (signal.aborted) return
        const url = URL.createObjectURL(blob)
        urls.current.add(url)
        result[i] = url
        setPhotos([...result])
        if (!single && i + 1 < count) setFrame(i + 1)
        if (single || i === count - 1) {
          release()
          setOriginals([])
          setPhase('reviewing')
          return
        }
      }
    } catch {
      if (!signal.aborted) fail('That frame could not be captured. Retry to continue.')
    }
  }

  function retake(index?: number) {
    setOriginals(photos)
    setSingle(index !== undefined)
    setFrame(index ?? 0)
    if (index === undefined) setPhotos([])
    void open(mirrored ? 'user' : 'environment')
  }

  function cancel() {
    release()
    if (originals.length) {
      setPhotos(originals)
      setOriginals([])
      setPhase('reviewing')
    } else {
      setPhase('idle')
    }
  }

  function toggleWide() {
    wideChosen.current = true
    const next = !wide
    setWide(next)
    applyWideZoom(stream.current, next)
  }

  return {
    phase, video, photos, frame, seconds, message, mirrored, wide, toggleWide, cameras, deviceId, deviceHint, refreshCameras: () => refreshCameras(true), sound, setSound,
    count, single, open, start, cancel, retake,
    dirty: Boolean(photos.length || originals.length),
    retaking: originals.length > 0,
  }
}
