import { geometry, type Arrangement } from './layouts'

export const frames = {
  'Classic White': '#ffffff', 'Soft Gray': '#f5f5f5', Charcoal: '#171717',
  'Vintage Black': '#000000', Silver: '#d4d4d4', Gingham: '#ffffff',
} as const
export const borders = { Slim: 48, Classic: 80, Wide: 120 } as const
export const stickers = ['None', 'Hearts', 'Stars', 'Flowers'] as const
export type Design = Arrangement & {
  frame: keyof typeof frames
  border: keyof typeof borders
  sticker: typeof stickers[number]
  caption: string
}
export const defaults: Design = {
  layout: 'Strip', favorite: 0, omit: 3,
  frame: 'Classic White', border: 'Classic', sticker: 'None', caption: '',
}

type Context = CanvasRenderingContext2D

function stamp(ctx: Context, sticker: Design['sticker'], x: number, y: number) {
  if (sticker === 'None') return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(x < 720 ? -.23 : .23)
  ctx.fillStyle = '#171717'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 14
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (sticker === 'Hearts') {
    ctx.moveTo(0, 54)
    ctx.bezierCurveTo(-125, -32, -32, -88, 0, -30)
    ctx.bezierCurveTo(32, -88, 125, -32, 0, 54)
  } else if (sticker === 'Stars') {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 28 : 65
      ctx.lineTo(Math.sin(i * Math.PI / 5) * r, -Math.cos(i * Math.PI / 5) * r)
    }
  } else {
    ctx.moveTo(0, 0)
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3)
      ctx.bezierCurveTo(-50, -81, 50, -81, 0, 0)
    }
  }
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  if (sticker === 'Flowers') {
    ctx.fillStyle = '#737373'
    ctx.beginPath()
    ctx.arc(0, 0, 15, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()
}

// Row-major images. Preserve the same photo size when adding a second column.
export function compose(canvas: HTMLCanvasElement, images: HTMLImageElement[], design: Design, columns: 1 | 2 = 1) {
  const { frame, border, caption, sticker } = design
  const margin = borders[border]
  const plan = geometry(design, columns, margin)
  const { gap, width, height, top, bottom, w, h, slots, film } = plan
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('No canvas context')
  ctx.fillStyle = frames[frame]
  ctx.fillRect(0, 0, width, height)
  if (frame === 'Gingham') {
    ctx.fillStyle = '#00000052'
    for (let i = 0; i < Math.max(width, height); i += 72) {
      ctx.fillRect(i, 0, 36, height)
      ctx.fillRect(0, i, width, 36)
    }
  }
  ctx.imageSmoothingQuality = 'high'
  if (images.length % columns || slots.some(i => !images[i])) throw new Error('Incomplete strip')
  slots.forEach((slot, i) => {
    const img = images[slot]
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const sw = w / scale, sh = h / scale
    // Captures already contain the chosen filter and mirroring.
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh,
      plan.left + (i % plan.columns) * (w + gap), top + Math.floor(i / plan.columns) * (h + gap), w, h)
  })
  if (film) {
    ctx.fillStyle = '#171717'
    ctx.fillRect(0, 0, width, 135)
    ctx.fillRect(0, height - 120, width, 120)
    ctx.fillStyle = '#fff'
    for (let x = 40; x < width - 65; x += 112) {
      for (const y of [36, height - 100]) {
        ctx.beginPath()
        ctx.roundRect(x, y, 64, 64, 9)
        ctx.fill()
      }
    }
  }
  const end = height - (film ? 120 : 0)
  const middle = (end + bottom) / 2
  if (frame === 'Gingham') {
    ctx.fillStyle = frames.Gingham
    ctx.fillRect(margin, bottom + 10, width - 2 * margin, end - bottom - 20)
  }
  if (plan.rows === 1) {
    stamp(ctx, sticker, width - margin - 74, bottom - 30)
  } else {
    for (let row = 1; row < plan.rows; row++) {
      stamp(ctx, sticker, row % 2 ? width - plan.left - 50 : plan.left + 50, top + row * (h + gap) - gap / 2)
    }
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = frame === 'Charcoal' || frame === 'Vintage Black' ? '#ffffff' : '#171717'
  ctx.font = '500 78px Caveat, cursive'
  ctx.fillText(caption.trim(), width / 2, middle - 26, width - 2 * margin - 32)
  ctx.font = '44px "DM Serif Display", serif'
  ctx.fillText('Our Little Booth', width / 2, middle + (caption.trim() ? 46 : 0))
}
