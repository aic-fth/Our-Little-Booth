import { useEffect, useRef, useState } from 'react'
import friends from '../assets/friends.jpg'
import { editions } from './editions'
import '../styles/editorial.css'

type Props = {
  onReady?: (canvas: HTMLCanvasElement | null) => void
  issue: number
  photos?: string[]
  columns?: number
  lead?: number
  caption?: string
  holiday?: boolean
}

export function Cover({ issue, photos, columns = 1, lead = 0, caption, holiday, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const edition = editions[issue]
  useEffect(() => {
    let stopped = false
    const images = (photos ?? [friends]).map(src => Object.assign(new Image(), { src }))
    async function draw() {
      await Promise.all([...images.map(image => image.decode()), document.fonts.load('180px "DM Serif Display"'), document.fonts.load('500 70px Caveat')])
      if (stopped) return
      const page = canvas.current
      const ctx = page?.getContext('2d')
      if (!page || !ctx) throw Error()
      const dark = issue === 2
      const ink = dark ? '#fff' : '#171717'
      ctx.fillStyle = dark ? '#171717' : issue === 1 ? '#f5f5f5' : '#fff'
      ctx.fillRect(0, 0, 1080, 1920)
      ctx.fillStyle = ink
      ctx.textAlign = 'center'
      ctx.font = 'bold 26px monospace'
      ctx.fillText((holiday ? 'The holiday issue' : edition.line).toUpperCase().split('').join(' '), 540, 196)
      ctx.font = issue === 1 ? '500 228px Caveat' : '198px "DM Serif Display"'
      ctx.fillText(edition.name, 540, 390, 992)
      ctx.fillRect(48, 434, 984, 3)
      ctx.imageSmoothingQuality = 'high'
      const count = photos ? images.length / columns : 4
      const order = Array.from({ length: count }, (_, i) => (lead + i) % count)
      function photo(row: number, person: number, x: number, y: number, w: number, h: number) {
        const img = images[photos ? row * columns + person : 0]
        const iw = img.naturalWidth / (photos ? 1 : 2)
        const ih = img.naturalHeight / (photos ? 1 : 4)
        const scale = Math.max(w / iw, h / ih) * (photos ? 1 : 1.04)
        const sw = w / scale, sh = h / scale
        const sx = photos ? 0 : (row % 2) * iw
        const sy = photos ? 0 : ((edition.sample + row) % 4) * ih
        ctx!.drawImage(img, sx + (iw - sw) / 2, sy + (ih - sh) / 2, sw, sh, x, y, w, h)
      }
      for (let person = 0; person < columns; person++) {
        const y = 462 + person * 568
        const h = columns === 2 ? 552 : count === 1 ? 1120 : 826
        photo(lead, person, 48, y, 984, h)
        if (columns === 1 && count > 1) {
          const pitch = 1000 / (count - 1)
          order.slice(1).forEach((row, i) => photo(row, person, 48 + pitch * i, 1304, pitch - 16, 278))
        }
      }
      ctx.fillRect(48, 1608, 984, 3)
      ctx.font = '500 70px Caveat'
      ctx.fillText(caption?.trim() || (holiday ? 'Head in the holidays. \u2661' : ['Out of office.', 'Head in the clouds.', 'One more song.'][issue]), 540, 1700, 960)
      if (photos) {
        ctx.font = '26px monospace'
        ctx.fillText('OUR LITTLE BOOTH', 540, 1770)
      }
      onReady?.(page)
    }
    draw().catch(() => { if (!stopped) setFailed(true) })
    return () => {
      stopped = true
      onReady?.(null)
      images.forEach(img => img.removeAttribute('src'))
    }
  }, [holiday, issue, photos, columns, lead, caption, edition, onReady])
  return <div className="cover-art">
    <canvas width="1080" height="1920" ref={canvas} role="img"
      aria-label={edition.name + (photos ? ' Story cover' : ' sample cover with AI-generated portraits')} />
    {failed && <p role="alert">Couldn’t prepare this cover. Try another edition.</p>}
  </div>
}

export function Editions({ issue, select }: { issue: number; select: (index: number) => void }) {
  return <div className="edition-tabs" role="group" aria-label="Cover edition">
    {editions.map(({ name }, i) => <button key={name} aria-pressed={issue === i}
      onClick={() => select(i)}>{name}</button>)}
  </div>
}
