import { Camera, Clock, Image, Snowflake } from 'lucide-react'
import familyMain from '../assets/family-main.jpg'
import familyPets from '../assets/family-pets.jpg'
import '../styles/christmas.css'

export const christmas = import.meta.env.VITE_THEME !== 'mono'

type Decoration = 'hat' | 'snowman' | 'gifts' | 'bow' | 'pine' | 'studio' | 'stool' | 'trees' | 'holly' | 'snow'

export function Decor({ kind }: { kind: Decoration }) {
  return <span aria-hidden="true" className={'holiday-art ' + kind} />
}

export function WinterEdges() {
  return <div className="winter-edges" aria-hidden="true">
    <Decor kind="pine" /><Decor kind="pine" /><Decor kind="bow" />
    {Array.from({ length: 10 }, (_, i) =>
      <Snowflake key={i} size={16 + i % 3 * 8} style={{
        left: (i % 2 ? 94 : 1) + i % 4 + '%', top: (i * 17 % 84) + '%',
        animationDelay: -i * 2.3 + 's',
      }} />)}
  </div>
}

export function StepIcon({ index }: { index: number }) {
  const Icon = [Camera, Clock, Image][index]
  return <><Decor kind="snow" /><span className="step-icon" aria-hidden="true"><Icon /></span></>
}

export function ChristmasAlbum() {
  return <>
    <div className="album">
      <figure className="polaroid studio">
        <img src={familyMain} alt="Illustrated family portrait of both girls with three cats, a Pomeranian, and a bunny" width="960" height="960" />
      </figure>
      <figure className="polaroid stool">
        <img src={familyPets} alt="Illustrated snapshot of three cats, a Pomeranian, and a bunny on a wooden stool" width="960" height="960" />
      </figure>
      <Decor kind="bow" /><Decor kind="holly" />
    </div>
    <Decor kind="trees" /><Decor kind="trees" /><Decor kind="gifts" />
  </>
}
