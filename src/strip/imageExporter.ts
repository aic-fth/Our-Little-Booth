export const formats = ['PNG', 'JPEG', 'Print sheet'] as const
export type Format = typeof formats[number]

function encode(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Encoding failed')), type, .97))
}

// Canvas JPEG encoders commonly use 96 dpi. Set the JFIF density without
// decoding or recompressing the print sheet.
async function printDensity(jpeg: Blob) {
  const bytes = new Uint8Array(await jpeg.arrayBuffer())
  const header = new Uint8Array([255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 1, 44, 1, 44, 0, 0])
  if (bytes[2] === 255 && bytes[3] === 224 && String.fromCharCode(...bytes.slice(6, 10)) === 'JFIF') {
    bytes.set(header.slice(11, 16), 13)
    return new Blob([bytes], { type: 'image/jpeg' })
  }
  return new Blob([bytes.slice(0, 2), header, bytes.slice(2)], { type: 'image/jpeg' })
}

export async function exportStrip(canvas: HTMLCanvasElement, format: Format) {
  if (format !== 'Print sheet') {
    return encode(canvas, format === 'PNG' ? 'image/png' : 'image/jpeg')
  }
  const paper = document.createElement('canvas')
  const landscape = canvas.width > canvas.height
  paper.width = landscape ? 1800 : 1200
  paper.height = landscape ? 1200 : 1800
  try {
    const ctx = paper.getContext('2d')
    if (!ctx) throw new Error('No canvas context')
    ctx.imageSmoothingQuality = 'high'
    if (canvas.width === 1440 && canvas.height === 4320) {
      for (const x of [0, 600]) ctx.drawImage(canvas, x, 0, 600, 1800)
    } else {
      const scale = Math.min(paper.width / canvas.width, paper.height / canvas.height)
      const width = canvas.width * scale, height = canvas.height * scale
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, paper.width, paper.height)
      ctx.drawImage(canvas, (paper.width - width) / 2, (paper.height - height) / 2, width, height)
    }
    return await printDensity(await encode(paper, 'image/jpeg'))
  } finally {
    paper.width = paper.height = 0
  }
}
