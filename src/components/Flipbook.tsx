import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { SampleFrame } from './PhotoStrip'
import '../styles/flipbook.css'

type Props = { photos?: string[]; columns: 1 | 2; frames: number[] }

export function Flipbook({ photos, columns, frames }: Props) {
  const [open, setOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const length = frames.length
  const preview = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) preview.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % length)
    }, 650)
    return () => clearInterval(timer)
  }, [playing, length])

  function step(direction: number) {
    setPlaying(false)
    setIndex(i => (i + direction + length) % length)
  }

  if (length < 2) return null
  return <div className="flipbook">
    <button className="flip-toggle" aria-expanded={open} onClick={() => {
      setOpen(!open)
      setIndex(0)
      setPlaying(!open && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    }}>
      {open ? <X size={16} /> : <Play size={14} fill="currentColor" />}
      {open ? 'Back to print' : photos ? 'Play my flipbook' : 'Try the flipbook'}
    </button>
    {open && <div ref={preview} className="flip-print">
      <div className="flip-window">
        {Array.from({ length: columns }, (_, person) => {
          const slot = frames[index] * columns + person
          return photos
            ? <img key={person} src={photos[slot]} alt={'Frame ' + (index + 1) + ', person ' + (person + 1)} />
            : <SampleFrame key={person} x={person} y={frames[index]} />
        })}
      </div>
      <div className="flip-controls">
        <button aria-label="Previous frame" onClick={() => step(-1)}><ChevronLeft size={19} /></button>
        <button aria-label={playing ? 'Pause flipbook' : 'Play flipbook'} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <button aria-label="Next frame" onClick={() => step(1)}><ChevronRight size={19} /></button>
        <span>{index + 1} / {length}</span>
      </div>
    </div>}
  </div>
}

