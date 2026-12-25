import { createPortal } from 'react-dom'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Cover, Editions } from './Cover'
import { editionIndex, editions } from './editions'
import { Flipbook } from '../components/Flipbook'
import { FeedbackDialog } from '../components/FeedbackDialog'
import { captureCount, geometry } from './layouts'
import { LayoutPicker } from './LayoutPicker'
import { Download, ZoomIn, Printer, RefreshCw, RotateCcw, Share2 } from 'lucide-react'
import { borders, compose, defaults, frames, stickers, type Design } from './photostripComposer'
import { exportStrip, formats, type Format } from './imageExporter'
import '../styles/strip.css'

type CanvasRef = RefObject<HTMLCanvasElement | null>

const inAppBrowser = typeof navigator !== 'undefined' &&
  /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|Messenger/i.test(navigator.userAgent)

function DownloadFile({ canvas, format, story }: { canvas: CanvasRef | HTMLCanvasElement; format: Format; story?: string }) {
  const [result, setResult] = useState<{ url: string; file: File }>()
  const [notice, setNotice] = useState('')
  const [showFallback, setShowFallback] = useState(inAppBrowser)
  const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  useEffect(() => {
    let cancelled = false
    let url = ''
    const surface = 'current' in canvas ? canvas.current : canvas
    if (!surface) return
    const timer = window.setTimeout(() => {
      exportStrip(surface, format).then(blob => {
        if (cancelled) return
        const name = story ? story + '-story' : 'our-little-booth-strip'
        const filename = format === 'Print sheet'
          ? (story ? name : 'our-little-booth') + '-4x6.jpg'
          : name + (format === 'PNG' ? '.png' : '.jpg')
        const file = new File([blob], filename, { type: blob.type })
        url = URL.createObjectURL(file)
        setResult({ url, file })
      }).catch(() => {
        if (!cancelled) setNotice('Could not prepare the file. Try another format.')
      })
    }, 180)
    return () => {
      clearTimeout(timer)
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [canvas, format, story])

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] })
      setNotice('File shared.')
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        setShowFallback(true)
        setNotice('Press and hold the image below to save it.')
      }
    }
  }

  return (
    <div className="save-file">
      {result && <>
        {createPortal(<img className="print-output" src={result.url} alt="" />, document.body)}
        <a className="action" href={result.url} download={result.file.name}
          onClick={event => {
            if (inAppBrowser) {
              // Avoid navigating away to a blob URL inside WebViews that block download.
              event.preventDefault()
              setShowFallback(true)
              setNotice('In-app browsers block downloads. Press and hold the image below to save, or open this page in Safari/Chrome.')
              return
            }
            if (isTouch) setShowFallback(true)
            setNotice(isTouch
              ? 'Download started. If nothing saves, press and hold the image below or tap Share or save.'
              : 'Download started. Check your Downloads folder.')
          }}>
          <Download size={19} />Download {format === 'Print sheet' ? 'print sheet' : format}
        </a>
        <div className="save-secondary">
          <button onClick={() => {
            setNotice('Choose a printer or Save as PDF in the print window.')
            try { window.print() } catch { setNotice('Download the image and print it from your device.') }
          }}><Printer size={18} />{story ? 'Print cover' : 'Print photos'}</button>
          {navigator.canShare?.({ files: [result.file] }) &&
            <button onClick={() => share(result.file)}><Share2 size={18} />Share or save</button>}
        </div>
        {showFallback && (
          <figure className="save-fallback">
            <img src={result.url} alt="Ready to save photo strip" />
            <figcaption>Press and hold the image to save it to your photos.</figcaption>
          </figure>
        )}
      </>}
      <p role="status">{notice || (!result ? 'Preparing your file…' : '')}</p>
    </div>
  )
}

function Controls({ design, change }: { design: Design; change: (d: Design) => void }) {
  return (
    <>
      <fieldset>
        <legend>Frame</legend>
        <div className="frame-colors">
          {(Object.keys(frames) as Design['frame'][]).map(frame => (
            <label key={frame}>
              <input type="radio" name="frame" checked={frame === design.frame}
                onChange={() => change({ ...design, frame })} />
              <span className={frame === 'Gingham' ? 'checks' : ''} style={{ backgroundColor: frames[frame] }} />
              {frame}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Border width</legend>
        <div className="strip-options">
          {(Object.keys(borders) as Design['border'][]).map(border => (
            <label key={border}><input type="radio" name="border" checked={design.border === border}
              onChange={() => change({ ...design, border })} />{border}</label>
          ))}
        </div>
      </fieldset>
      <label className="caption-field">Caption <small>Optional · {design.caption.length}/36</small>
        <input type="text" value={design.caption} maxLength={36} autoComplete="off"
          placeholder="Write a little note…" onChange={e => change({ ...design, caption: e.target.value })} />
      </label>
      <fieldset>
        <legend>Stickers</legend>
        <div className="strip-options">
          {stickers.map(sticker => <label key={sticker}>
            <input type="radio" name="sticker" checked={design.sticker === sticker}
              onChange={() => change({ ...design, sticker })} />{sticker}
          </label>)}
        </div>
      </fieldset>
      <button className="reset-strip" onClick={() => change({ ...defaults, layout: design.layout })}><RotateCcw size={16} />Reset customization</button>
    </>
  )
}

type Props = {
  pair: boolean
  canRetakeFirst?: boolean
  photos: string[]
  design: Design
  setDesign: (design: Design) => void
  retake: (column: number, index?: number) => void
}

export function PhotostripEditor({ pair, canRetakeFirst = true, photos, design, setDesign, retake }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [images, setImages] = useState<HTMLImageElement[]>()
  const [format, setFormat] = useState<Format>('PNG')
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  const columns = pair ? 2 : 1
  const plan = geometry(design, columns, borders[design.border])
  const preview = useRef<HTMLDialogElement>(null)
  const [zoomed, setZoomed] = useState(false)

  function enlarge() {
    const source = canvas.current
    const target = preview.current?.querySelector('canvas')
    if (!source || !target) return
    const scale = Math.min(1, 2048 / Math.max(source.width, source.height))
    target.width = Math.round(source.width * scale)
    target.height = Math.round(source.height * scale)
    target.getContext('2d')?.drawImage(source, 0, 0, target.width, target.height)
    setZoomed(false)
    preview.current?.showModal()
  }
  const [params] = useSearchParams()
  const issue = editionIndex(params.get('edition'))
  const [cover, setCover] = useState(false)
  const [edition, select] = useState(Math.max(0, issue))
  const [storyCanvas, setStoryCanvas] = useState<HTMLCanvasElement | null>(null)
  const [lead, setLead] = useState(0)
  const available = photos.length / columns
  const initialDesign = useRef(design)

  useEffect(() => {
    let current = true
    const sources = photos.map(src => Object.assign(new Image(), { src }))
    Promise.all([
      ...sources.map(img => img.decode()),
      document.fonts.load('500 78px Caveat'),
      document.fonts.load('44px "DM Serif Display"'),
    ]).then(() => {
      if (!current || !canvas.current) return
      compose(canvas.current, sources, initialDesign.current, columns)
      setImages(sources)
    }).catch(() => { if (current) setError(true) })
    const surface = canvas.current
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    return () => {
      current = false
      sources.forEach(img => img.removeAttribute('src'))
      if (surface) surface.width = surface.height = 0
    }
  }, [photos, columns])

  function change(next: Design) {
    if (!images || !canvas.current) return
    try {
      compose(canvas.current, images, next, columns)
      setDesign(next)
      setRevision(n => n + 1)
    } catch {
      setError(true)
    }
  }

  return (
    <section className="studio wrap" data-pair={pair} data-layout={design.layout}>
      <h1 ref={heading} tabIndex={-1} className="heading">{cover ? 'Your cover story.' : pair ? 'Together in every frame.' : available === 1 ? 'Your Polaroid.' : available === 3 ? 'Your three frames.' : 'Your four frames.'}</h1>
      {pair && <p className="hint">Together Apart · One device</p>}
      <div className="edition-tabs output-tabs" role="group" aria-label="Choose output">
        <button aria-pressed={!cover} onClick={() => setCover(false)}>Photo print</button>
        <button aria-pressed={cover} onClick={() => setCover(true)}>Story cover</button>
      </div>
      {cover ? <Editions issue={edition} select={select} /> : (
        <LayoutPicker layout={design.layout} pair={pair} available={available} disabled={!images}
          select={layout => change({ ...design, layout })} />
      )}
      <div className="studio-desk">
        {cover && (
          <Cover key={JSON.stringify([edition, lead, design.caption])} onReady={setStoryCanvas} issue={edition} columns={columns}
            lead={lead} photos={photos} caption={design.caption} />
        )}
        <div className="printer" hidden={cover}>
          {!cover && <Flipbook key={[design.layout, design.omit].join('-')} photos={photos} columns={columns}
            frames={plan.slots.filter(slot => slot % columns === 0).map(slot => slot / columns)} />}
          <button className="print-preview" disabled={!images || error} onClick={enlarge}
            style={{ '--ratio': plan.width / plan.height } as React.CSSProperties}>
            <span className="print-slot" />
            <span className="paper-path">
              <canvas className={images ? 'printed' : ''} ref={canvas}
                aria-label={design.layout + ' print preview'} role="img" />
            </span>
            <span className="enlarge"><ZoomIn size={17} />Enlarge preview</span>
          </button>
          <dialog ref={preview} className="large-print" aria-label={design.layout + ' preview'}>
            <div className="preview-actions">
              <button onClick={() => setZoomed(!zoomed)}>{zoomed ? 'Fit to screen' : 'Zoom in'}</button>
              <button onClick={() => preview.current?.close()}>Close preview</button>
            </div>
            <div className="preview-scroll" data-zoomed={zoomed} tabIndex={zoomed ? 0 : -1}>
              <canvas role="img" aria-label={design.layout + ' enlarged print'} />
            </div>
          </dialog>
          {!images && <p role="status">{error ? 'Couldn’t draw the strip. Try a retake.' : 'Preparing photos…'}</p>}
        </div>
        <div className="studio-tools">
          <div className="save-row">
            <select value={format} aria-label="Download format" onChange={e => setFormat(e.target.value as Format)}>
              {formats.map(f => <option key={f}>{f}</option>)}
            </select>
            {cover ? storyCanvas && <DownloadFile canvas={storyCanvas} story={editions[edition].name} format={format} key={'story-' + format} />
              : images && !error && <DownloadFile canvas={canvas} format={format} key={format + revision} />}
          </div>
          {format === 'Print sheet' && <p className="hint">{!cover && !pair && design.layout === 'Strip' ? 'Two copies' : 'One print'} · 4×6 JPEG at 300 dpi</p>}
          {cover ? <>
            {format !== 'Print sheet' && <p className="hint">Story · 1080 × 1920</p>}
            {available > 1 && <fieldset><legend>Pick your cover shot</legend>
              <div className="lead-options">
                {Array.from({ length: available }, (_, i) => <button key={i} aria-label={'Use shot ' + (i + 1)}
                  aria-pressed={lead === i} onClick={() => setLead(i)}>
                  {photos.slice(i * columns, (i + 1) * columns).map(src => <img key={src} src={src} alt="" />)}
                </button>)}
              </div>
            </fieldset>}
            <button className="reset-strip" onClick={() => setCover(false)}>Retake or edit photos</button>
          </> : <>
            {available < 4 && <p className="hint">Start another session to use a layout with more photos.</p>}
            {captureCount(design.layout) < available && (
              <fieldset className="pose-choice">
                <legend>{design.layout === 'Mini' ? 'Leave out one pose' : 'Pick your favorite pose'}</legend>
                {Array.from({ length: available }, (_, i) => {
                  const key = design.layout === 'Mini' ? 'omit' : 'favorite'
                  return <label key={i}>
                    <input type="radio" name="pick" checked={design[key] === i}
                      onChange={() => change({ ...design, [key]: i })} />{i + 1}
                  </label>
                })}
              </fieldset>
            )}
            <div className="redo">
              {(pair ? (canRetakeFirst ? [0, 1] : [1]) : [0]).map(column => (
                <div key={column}>
                  <div className="redo-title">
                    <h2>{pair ? 'Person ' + (column + 1) : 'Retake a photo'}</h2>
                    {available > 1 && <button aria-label={`Retake all for person ${column + 1}`} onClick={() => retake(column)}>Retake all</button>}
                  </div>
                  <div className="retakes">
                    {photos.map((url, i) => i % columns === column && (
                      <button key={url} onClick={() => retake(column, Math.floor(i / columns))}
                        aria-label={`Retake photo ${Math.floor(i / columns) + 1}, person ${column + 1}`}>
                        <img src={url} alt="" /><RefreshCw size={15} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <details className="customize">
              <summary>Customize print</summary>
              <fieldset disabled={!images}>
                <legend className="sr-only">Photostrip design</legend>
                <Controls design={design} change={change} />
              </fieldset>
            </details>
          </>}
          <div className="strip-links">
            <Link to="/#modes">Start another session</Link>
            <FeedbackDialog />
            <Link to="/">Home</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
