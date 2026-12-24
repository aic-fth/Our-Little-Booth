import { christmas, ChristmasAlbum, Decor, StepIcon } from '../components/Christmas'
import { ArrowUpRight, Camera, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useRef } from 'react'
import { Cover } from '../strip/Cover'
import { SampleFrame, SampleStrip } from '../components/PhotoStrip'
import { editions } from '../strip/editions'

export function HomePage({ issue, setIssue }: { issue: number; setIssue: (issue: number) => void }) {
  const start = useRef<number | null>(null)
  function select(index: number) {
    setIssue((index + editions.length) % editions.length)
  }
  const query = '&edition=' + encodeURIComponent(editions[issue].name)
  return (
    <>
      <section className="cover-stage" id="modes" tabIndex={-1} data-issue={issue}>
        <div className="editorial wrap">
          <div className="cover-copy">
            {christmas && <p className="studio-label">Your little photo studio</p>}
            <h1>{christmas && <Decor kind="hat" />}You’re on <br />the <em>cover.</em></h1>
            <p>Take photos in your browser. Download a magazine cover or print your photo strip.</p>
          </div>
          <div className="cover-start">
            <div className="mode-links">
              <Link className="action" to={'/booth?mode=solo' + query}><Camera size={19} />Solo Booth<small>One person</small></Link>
              <Link className="outline-link" to={'/booth?mode=together' + query}>Together Apart <ArrowUpRight size={18} /><small>Take turns on one device</small></Link>
            </div>
            <p className="hint">No account needed. You can edit your cover after taking photos.</p>
            <div className="edition-tabs" role="group" aria-label="Cover edition">
              {editions.map((edition, i) => <button key={edition.name} aria-pressed={i === issue}
                onClick={() => select(i)}>
                <span aria-hidden="true"><SampleFrame x={0} y={edition.sample} /></span>
                {edition.name}
              </button>)}
            </div>

          </div>
          <div className="edition-preview" role="group" aria-label="Magazine preview"
            onKeyDown={event => {
              if (event.key === 'ArrowRight') select(issue + 1)
              if (event.key === 'ArrowLeft') select(issue - 1)
            }}>
            <div className="cover-display"
              onPointerDown={event => {
                if (!event.isPrimary) return
                event.currentTarget.setPointerCapture(event.pointerId)
                start.current = event.clientX
              }}
              onPointerCancel={() => { start.current = null }}
              onPointerUp={event => {
                if (start.current === null || !event.isPrimary) return
                const distance = event.clientX - start.current
                start.current = null
                if (Math.abs(distance) > 35) select(issue + (distance < 0 ? 1 : -1))
              }}>
              <Cover key={issue} issue={issue} holiday={christmas} />
              {christmas && <><Decor kind="bow" /><Decor kind="gifts" /><Decor kind="snowman" /></>}
              <div className="sample-print" aria-hidden="true"><SampleStrip person={1} /></div>
            </div>
            <div className="page-turn">
              <button aria-label="Previous edition" onClick={() => select(issue - 1)}><ChevronLeft size={19} /></button>
              <span aria-live="polite" aria-atomic="true"><span className="sr-only">{editions[issue].name} </span>0{issue + 1} / 0{editions.length}</span>
              <button aria-label="Next edition" onClick={() => select(issue + 1)}><ChevronRight size={19} /></button>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap guide" id="how" tabIndex={-1}>
        {christmas && <Decor kind="bow" />}
        <h2 className="heading">How it works</h2>
        <ol>
          <li>{christmas && <StepIcon index={0} />}<b>Pick a booth</b><p>Go solo or try the two-person booth on this device.</p></li>
          <li>{christmas && <StepIcon index={1} />}<b>Take your photos</b><p>Enable the camera and start the countdown. Pass the device for the second turn.</p></li>
          <li>{christmas && <StepIcon index={2} />}<b>Keep your strip</b><p>Retake any photo, then download or print.</p></li>
        </ol>
      </section>
      <section id="story" tabIndex={-1} className="story wrap">
        {christmas && <ChristmasAlbum />}
        <div className="story-copy">
          <h2 className="heading">Our Story{christmas && <svg aria-hidden="true" viewBox="0 0 160 42"><path d="M2 32 C47 4 67 52 96 20 C109 2 87 0 85 17 C79 -3 61 8 79 23 Q117 54 158 10" /></svg>}</h2>
          <p>It started with a simple wish: to take pictures together, even from miles apart.</p>
          <p>What began as something made for one special person became a little space for everyone who misses someone.</p>
          <p className="note">Made with love, for you. ♡</p>
        </div>
      </section>
    </>
  )
}
