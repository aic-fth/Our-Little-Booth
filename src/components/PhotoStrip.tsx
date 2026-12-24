import { geometry } from '../strip/layouts'
import { borders, type Design } from '../strip/photostripComposer'
import type { Session } from '../booth/session'
import friends from '../assets/friends.jpg'
import loversStrip from '../assets/lovers-strip.jpg'

const couplePoses = [
  'Cheek-to-cheek smile with a heart',
  'Making a hand heart together',
  'Sweet kiss on the cheek',
  'Hugging and laughing together',
] as const

const photos = [
  ['Smiling at the camera', 'Smiling back'],
  ['Peace sign with tongue out', 'Laughing with a peace sign'],
  ['Posing in sunglasses', 'Chin up in sunglasses'],
  ['Laughing toward the right', 'Laughing toward the left'],
] as const

export function PhotoStrip({ session, captures, design }: { design: Design; session: Session; captures: readonly string[] }) {
  const solo = session.mode === 'solo'

  const p = geometry(design, solo ? 1 : 2, borders[design.border])
  return (
    <figure className="print-sheet proof-sheet" data-layout={design.layout}
      aria-label={design.layout + ' preview'} style={{ aspectRatio: p.width / p.height }}>
      {p.slots.map((slot, i) => (
        <span className="proof-cell" key={slot} style={{
          left: (p.left + i % p.columns * (p.w + p.gap)) * 100 / p.width + '%',
          top: (p.top + Math.floor(i / p.columns) * (p.h + p.gap)) * 100 / p.height + '%',
          width: p.w * 100 / p.width + '%', height: p.h * 100 / p.height + '%',
        }}>
          {captures[slot] ? <img src={captures[slot]} alt={`Frame ${slot + 1}`} /> : i + 1}
        </span>
      ))}
    </figure>
  )
}

export function SampleFrame({ x, y }: { x: number; y: number }) {
  return <div className="aspect-4/3 overflow-hidden">
    <img src={friends} alt={photos[y][x]} fetchPriority="high" width="1024" height="1536"
      className="max-w-none w-[200%]"
      style={{ transform: `translate(${-50 * x}%, ${-25 * y}%) scale(1.035)`,
        transformOrigin: `${25 + x * 50}% ${12.5 + y * 25}%` }} />
  </div>
}

export function SampleStrip() {
  return <figure className="print-sheet" aria-label="Illustrated sample couple photostrip">
    {couplePoses.map((alt, y) => <div className="aspect-4/3 overflow-hidden" key={alt}>
      <img src={loversStrip} alt={alt} fetchPriority="high" width="640" height="1920"
        className="w-full max-w-none"
        style={{ transform: `translateY(${-25 * y}%)` }} />
    </div>)}
    <figcaption className="font-hand">Our Little Booth ♡</figcaption>
  </figure>
}
