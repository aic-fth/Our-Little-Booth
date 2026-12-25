import { filters, type Session } from '../booth/session'

const width = 1280
const height = 960

// Older mobile canvases lack context.filter. Apply the same CSS operations
// in sRGB, in the order defined by the shared session presets.
function softwareFilter(ctx: CanvasRenderingContext2D, css: string) {
  const image = ctx.getImageData(0, 0, width, height)
  const data = image.data
  for (const [, name, raw] of css.matchAll(/([a-z-]+)\(([-.\d]+)(?:deg)?\)/g)) {
    const n = Number(raw)
    const angle = n * Math.PI / 180
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      const l = .213 * r + .715 * g + .072 * b
      if (name === 'contrast' || name === 'brightness') {
        const offset = name === 'contrast' ? 127.5 * (1 - n) : 0
        data[i] = n * r + offset
        data[i + 1] = n * g + offset
        data[i + 2] = n * b + offset
      } else if (name === 'sepia') {
        data[i] = r + n * (-.607 * r + .769 * g + .189 * b)
        data[i + 1] = g + n * (.349 * r - .314 * g + .168 * b)
        data[i + 2] = b + n * (.272 * r + .534 * g - .869 * b)
      } else if (name === 'hue-rotate') {
        data[i] = l + c * (r - l) + s * (b - l)
        data[i + 1] = l + c * (g - l) + s * (.143 * r + .14 * g - .283 * b)
        data[i + 2] = l + c * (b - l) + s * (l - r)
      } else if (name === 'grayscale' || name === 'saturate') {
        const amount = name === 'grayscale' ? 1 - n : n
        data[i] = l + amount * (r - l)
        data[i + 1] = l + amount * (g - l)
        data[i + 2] = l + amount * (b - l)
      }
    }
  }
  ctx.putImageData(image, 0, 0)
}

export async function captureFrame(video: HTMLVideoElement, mirrored: boolean, filter: Session['filter'], wide = false) {
  const { videoWidth: w, videoHeight: h } = video
  if (!w || !h || video.readyState < 2 || video.paused) throw new Error('No frame')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.imageSmoothingQuality = 'high'
  const css = filters[filter]
  const native = typeof ctx.filter === 'string'
  if (mirrored) ctx.setTransform(-1, 0, 0, 1, width, 0)
  if (wide && Math.abs(w / h - width / height) > .01) {
    // Fit the full sensor frame inside 4:3 with a blurred edge fill so portrait shots stay uncropped.
    const cover = Math.max(width / w, height / h)
    const cw = width / cover, ch = height / cover
    ctx.fillStyle = '#e8e6e3'
    ctx.fillRect(0, 0, width, height)
    // Downscale into a tiny canvas for an instant soft edge fill instead of a full-frame CPU blur.
    const bg = document.createElement('canvas')
    bg.width = 48
    bg.height = 36
    const bctx = bg.getContext('2d', { alpha: false })
    if (bctx) {
      if (native) bctx.filter = `brightness(.96)${css !== 'none' ? ' ' + css : ''}`
      bctx.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, bg.width, bg.height)
      ctx.drawImage(bg, -24, -24, width + 48, height + 48)
    }
    const fit = Math.min(width / w, height / h)
    const dw = w * fit, dh = h * fit
    if (native) ctx.filter = css
    ctx.drawImage(video, 0, 0, w, h, (width - dw) / 2, (height - dh) / 2, dw, dh)
  } else {
    if (native) ctx.filter = css
    // Match the centered object-fit: cover viewfinder in either orientation.
    const scale = Math.max(width / w, height / h)
    const sw = width / scale, sh = height / scale
    ctx.drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, width, height)
  }
  if (!native && css !== 'none') softwareFilter(ctx, css)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Encoding failed')), 'image/jpeg', .95))
}
