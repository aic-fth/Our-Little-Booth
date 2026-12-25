import { Brand } from '../components/PageLayout'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link, useBlocker, useSearchParams } from 'react-router'
import { editions, editionIndex } from '../strip/editions'
import { Camera, RefreshCw, SwitchCamera, SlidersHorizontal } from 'lucide-react'
import { Settings } from '../booth/Settings'
import { InvitationPanel } from '../invitations/InvitationPanel'
import type { PairInvite } from '../invitations/client'
import { captureCount } from '../strip/layouts'
import { LayoutPicker } from '../strip/LayoutPicker'
import { defaults, type Design } from '../strip/photostripComposer'
import '../styles/studio.css'
import { filters, modes, prompts, type Session } from '../booth/session'
import { PhotoStrip } from '../components/PhotoStrip'
import { PhotostripEditor } from '../strip/PhotostripEditor'
import { useCaptureSession } from './useCaptureSession'
import { PoseOverlay } from './PoseOverlay'
import '../styles/camera.css'
import { christmas, Decor, WinterEdges } from '../components/Christmas'
import '../styles/winter-room.css'

function LeaveWarning({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(dirty)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (blocker.state === 'blocked') dialog.current?.showModal()
    else dialog.current?.close()
  }, [blocker.state])
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return (
    <dialog ref={dialog} aria-labelledby="leave-title" aria-describedby="leave-description"
      onCancel={() => blocker.reset?.()} className="leave-warning">
      <h2 className="font-display text-3xl text-black" id="leave-title">Leave your photos?</h2>
      <p id="leave-description">Leaving clears the photos in this tab. Download any you want to keep first.</p>
      <div className="camera-actions">
        <button className="action" onClick={() => blocker.reset?.()}>Stay</button>
        <button onClick={() => blocker.proceed?.()}>Discard and leave</button>
      </div>
    </dialog>
  )
}

type Props = { session: Session; update: (s: Session) => void; pairInvite?: PairInvite }

export function CameraBooth({ session, update, pairInvite }: Props) {
  // Retakes keep the original session size even after choosing a smaller print.
  const [design, setDesign] = useState<Design>(() => pairInvite ? { ...defaults, layout: pairInvite.layout } : defaults)
  const [count, setCount] = useState<1 | 3 | 4>(() => captureCount(pairInvite?.layout ?? defaults.layout))
  const first = useCaptureSession(session, count, pairInvite?.photos)
  const second = useCaptureSession(session, count)
  const [invited, setInvited] = useState(Boolean(pairInvite))
  const pair = session.mode === 'together'
  const finished = first.phase === 'reviewing' && (!pair || second.phase === 'reviewing')
  const handoff = pair && first.phase === 'reviewing' && !invited
  const turnTwo = invited && first.phase === 'reviewing'
  const combined = useMemo(() => pair
    ? first.photos.flatMap((url, i) => [url, second.photos[i]])
    : first.photos, [pair, first.photos, second.photos])
  const inviteTitle = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (handoff) inviteTitle.current?.focus()
  }, [handoff])

  function retake(column: number, index?: number) {
    const capture = column === 0 ? first : second
    capture.retake(index)
  }

  return (
    <>
      {christmas && <div className="booth-decor" aria-hidden="true">
        <WinterEdges />
        <Decor kind="trees" />
        <Decor kind="gifts" />
        <Decor kind="trees" />
        <Decor kind="snowman" />
      </div>}
      <LeaveWarning dirty={first.dirty || second.dirty} />
      {finished ? <PhotostripEditor pair={pair} canRetakeFirst={!pairInvite} photos={combined} retake={retake} design={design} setDesign={setDesign} />
        : handoff ? (
          <section className="handoff wrap">
            <PhotoStrip design={design} session={session} captures={first.photos.flatMap(url => [url, ''])} />
            <div className="handoff-card">
              <p className="note">Together Apart</p>
              <h1 ref={inviteTitle} tabIndex={-1} className="heading">Your turn is done.</h1>
              <InvitationPanel session={session} layout={design.layout} photos={first.photos} />
              <div className="handoff-secondary">
                <p>Or pass this device to person 2:</p>
                <button className="outline-link" onClick={() => setInvited(true)}>Start person 2’s turn here</button>
              </div>
              <div className="handoff-retake">
                <p>Choose a photo to retake it.</p>
                <Retakes photos={first.photos} retake={first.retake} />
              </div>
            </div>
          </section>
        ) : <CameraTurn key={turnTwo ? 'second' : 'first'} session={session} update={update}
          design={design} setDesign={next => { setDesign(next); setCount(captureCount(next.layout)) }}
          capture={turnTwo ? second : first} partner={turnTwo ? first.photos : second.photos} second={turnTwo} />}
    </>
  )
}

function Retakes({ photos, retake }: { photos: string[]; retake: (index?: number) => void }) {
  return <div className="retakes">
    {photos.map((src, i) => <button key={src} onClick={() => retake(i)} aria-label={`Retake photo ${i + 1}`}>
      <img src={src} alt="" /><RefreshCw size={15} />
    </button>)}
    {photos.length > 1 && <button onClick={() => retake()}>Retake all</button>}
  </div>
}

function CameraTurn({ session, update, design, setDesign, capture, second, partner }: Props & {
  design: Design; setDesign: (design: Design) => void
  capture: ReturnType<typeof useCaptureSession>; second: boolean; partner: string[]
}) {
  const { video, phase, photos, frame, ...c } = capture
  const [expanded, setExpanded] = useState(false)
  const [trace, setTrace] = useState(false)
  const [showGuide, setShowGuide] = useState(true)
  const pose = session.sequence[frame]
  const guided = pose !== 'Freestyle'
  const help = useRef<HTMLDialogElement>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const [params] = useSearchParams()
  const edition = editions[editionIndex(params.get('edition'))]
  const busy = phase === 'countdown' || phase === 'capturing'
  const live = phase === 'ready' || busy
  const pair = session.mode === 'together'
  const sequence = session.sequence.slice(0, c.count)
  const opening = phase === 'initial' || phase === 'requesting'
  const openCamera = useEffectEvent(() => { void c.open() })
  useEffect(() => {
    if (phase !== 'initial') return
    const timer = window.setTimeout(() => openCamera(), 0)
    return () => window.clearTimeout(timer)
  }, [phase])
  const slots = sequence.flatMap((_, i) => {
    const other = second && session.reveal === 'Surprise Reveal' ? '' : partner[i]
    return second ? [other, photos[i]] : [photos[i], other]
  })
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    if (phase === 'ready') startButton.current?.focus({ preventScroll: true })
    if (phase === 'countdown' && window.matchMedia('(max-width: 47.99rem)').matches) {
      const box = video.current?.closest('.cabinet')
      if (box) {
        const rect = box.getBoundingClientRect()
        if (rect.top < 0 || rect.bottom > window.innerHeight) box.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [phase, video])

  return (
    <section className={christmas ? "booth-room wrap winter-room" : "booth-room wrap"}>
      <div className="room-title">
        {christmas && <Brand />}
        <h1 ref={title} tabIndex={-1} aria-label={modes[session.mode]}>{christmas ? <>
          <span aria-current="page">{modes[session.mode]}</span>
          <Link to={'/booth?mode=' + (pair ? 'solo' : 'together') + (edition ? '&edition=' + encodeURIComponent(edition.name) : '')}>
            {modes[pair ? 'solo' : 'together']}
          </Link>
        </> : modes[session.mode]}</h1>
        {christmas && <>
          <button type="button" className="room-help" aria-label="Help with taking photos"
            onClick={() => help.current?.showModal()}>Help</button>
          <dialog ref={help} aria-labelledby="help-title" className="leave-warning booth-help"
            onClick={e => { if (e.target === e.currentTarget) help.current?.close() }}>
            <h2 className="font-display text-3xl text-black" id="help-title">How to use the booth</h2>
            <ul>
              <li>Allow camera access when prompted. Use <strong>Switch</strong> or <strong>Camera</strong> in settings to change cameras.</li>
              <li>Pick a layout, filter, timer, and pose guide, then press <strong>Start capture</strong>.</li>
              <li>Use <strong>Hide guide</strong> to turn off the pose outline, or <strong>Trace last pose</strong> to line up shots.</li>
              {pair && <li>After turn 1, share the invitation link or pass this device for person 2’s turn.</li>}
              <li>After capture, retake any photo before downloading or printing.</li>
              <li>Photos stay in this tab. Leaving or refreshing clears them.</li>
            </ul>
            <div className="camera-actions">
              <button type="button" className="action" onClick={() => help.current?.close()}>Got it</button>
            </div>
          </dialog>
        </>}
        <Link to="/#modes">{christmas ? 'Home' : 'Change mode'}</Link>
      </div>
      <div className="camera-desk">
        <div className="lens">
          <LayoutPicker layout={design.layout} pair={pair} disabled={busy || second || c.dirty}
            select={layout => setDesign({ ...design, layout })} />
          <div className="cabinet">
            {christmas && !live && !opening && <Decor kind="bow" />}
            <div hidden={opening} className="faceplate" aria-hidden="true">
              <span>{christmas ? live ? 'Live' : 'Standby' : edition?.name ?? 'Our Little Booth'}</span>
              <div>{sequence.map((_, i) => <i key={i} className={i <= frame ? 'lit' : ''} />)}</div>
            </div>
          <div className="viewfinder" data-open={live} data-wide={c.wide}>
            <video ref={video} muted playsInline autoPlay aria-label="Live camera preview"
              style={{ filter: filters[session.filter], transform: c.mirrored ? 'scaleX(-1)' : undefined }} />
            {live && trace && photos[frame - 1] && <img className="pose-trace" src={photos[frame - 1]} alt="" />}
            <div className="curtain left-drape" aria-hidden="true" />
            <div className="curtain right-drape" aria-hidden="true" />
            {!live && <div className="lens-cover">
              {opening ? <p role="status">Allow camera access if prompted.</p> :
                phase === 'error' ? <p role="alert">{c.message}</p> :
                <p role="status">{c.message || 'Camera off'}</p>}
              {!opening && <button autoFocus={phase === 'error'} className="action" onClick={() => c.open('user', false, phase === 'error' ? '' : c.deviceId)}>
                <Camera size={19} />{phase === 'error' ? 'Retry' : 'Turn camera on'}
              </button>}
            </div>}
            {live && guided && edition && showGuide && <div className="director" aria-hidden="true">
              <span>{edition.line} / 0{frame + 1}</span>
            </div>}
            {live && guided && showGuide && <PoseOverlay pose={pose} second={second} />}
            {live && <div className="viewfinder-controls">
              {guided && <button className="guide-toggle" aria-pressed={showGuide} onClick={() => setShowGuide(!showGuide)}>
                {showGuide ? 'Hide guide' : 'Show guide'}
              </button>}
              <button className="guide-toggle" aria-pressed={c.wide} disabled={busy} onClick={c.toggleWide}>
                {c.wide ? 'Wide on' : 'Wide'}
              </button>
            </div>}
            {phase === 'countdown' && <span key={c.seconds} className="count" role="timer" aria-live="polite">{c.seconds}</span>}
            {phase === 'capturing' && <span className="caught" role="status">Captured ♡</span>}
          </div>
          </div>
          <div className="camera-cue" aria-live="polite">
            <strong>Photo {frame + 1} of {c.count}</strong>
            {guided && showGuide && <span>{prompts[pose]}</span>}
          </div>
          <div className="camera-actions" data-ready={live} data-busy={busy}>
            {(phase !== 'idle' || c.retaking) && <button onClick={c.cancel}>{live && !c.retaking ? 'Camera off' : 'Cancel'}</button>}
            {live && <>
              <button ref={startButton} className="action release" onClick={() => busy ? c.cancel() : void c.start()}>
                {!busy && <Camera size={19} />}{busy ? 'Cancel' : c.single ? 'Retake photo' : frame ? 'Resume' : 'Start capture'}
              </button>
              {c.cameras.length > 1 && <button title="Switch camera" aria-label="Switch camera" onClick={() => {
                const current = c.cameras.findIndex(d => d.deviceId === c.deviceId)
                const next = c.cameras[(current + 1) % c.cameras.length]
                if (next.deviceId && current >= 0) void c.open('user', false, next.deviceId)
                else void c.open(c.mirrored ? 'environment' : 'user', true, '')
              }}>
                <SwitchCamera size={18} />Switch</button>}
            </>}
          </div>
          {christmas && <p className="hint">Photos stay in this tab. Leaving or refreshing clears them.</p>}
        </div>
        <button className="drawer-toggle" aria-expanded={expanded} aria-controls="camera-options"
          onClick={event => {
            if (!expanded) event.currentTarget.scrollIntoView({ block: 'start' })
            setExpanded(!expanded)
          }}><SlidersHorizontal size={18} />{expanded ? "Close settings" : "Settings"}</button>
        <div id="camera-options" className={expanded ? 'expanded' : ''}>
          {christmas && <Decor kind="holly" />}
          {live && <details className="camera-source" inert={busy}>
            <summary>Camera</summary>
            <label className="sr-only" htmlFor="camera-source">Choose camera</label>
            <select id="camera-source" value={c.deviceId}
              onChange={e => c.open('user', false, e.target.value)}>
              {!c.deviceId || !c.cameras.some(d => d.deviceId === c.deviceId)
                ? <option value={c.deviceId}>Current camera</option> : null}
              {c.cameras.map((d, i) => d.deviceId && <option key={d.deviceId} value={d.deviceId}>
                {d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') || `Camera ${i + 1}`}
              </option>)}
            </select>
            <button onClick={c.refreshCameras} aria-label="Find cameras" title="Refresh camera list">
              <RefreshCw size={15} />Find cameras
            </button>
            {c.deviceHint && <p className="hint" role="status">{c.deviceHint}</p>}
          </details>}
          {c.count > 1 && <label className="trace-option">
            <input type="checkbox" checked={trace} onChange={e => setTrace(e.target.checked)} />
            <span>Trace last pose<small>See a faint copy of the previous shot to line up your next move.</small></span>
          </label>}
          <Settings session={session} update={update} disabled={busy} second={second}
            sound={c.sound} setSound={c.setSound} />
          <button className="drawer-toggle" onClick={() => {
            setExpanded(false)
            document.querySelector<HTMLButtonElement>('.lens-cover button, .release, .camera-desk .camera-actions:not([data-ready=true]) button')?.focus()
          }}>Back to camera</button>
        </div>
        <aside className="proof" data-mode={session.mode}>
          <PhotoStrip design={design} session={session} captures={pair ? slots : photos} />
          {christmas && <><Decor kind="snow" /><Decor kind="holly" /></>}
          <p className="note">{design.layout} preview{christmas && " \u2661"}</p>
        </aside>
      </div>
      {!christmas && <p className="hint">Photos stay in this tab. Leaving or refreshing clears them.</p>}
    </section>
  )
}
