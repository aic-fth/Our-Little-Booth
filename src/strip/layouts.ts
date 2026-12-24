export const layouts = ['Strip', 'Grid', 'Polaroid', 'Film', 'Mini', 'Story'] as const
export type Layout = typeof layouts[number]
export function captureCount(layout: Layout): 1 | 3 | 4 {
  return layout === 'Polaroid' ? 1 : layout === 'Mini' ? 3 : 4
}

export type Arrangement = { layout: Layout; favorite: number; omit: number }

export function geometry({ layout, favorite, omit }: Arrangement, participants: 1 | 2, margin: number) {
  const poses = [0, 1, 2, 3]
  const selected = layout === 'Polaroid' ? [favorite] : layout === 'Mini' ? poses.filter(i => i !== omit) : poses
  const slots = selected.flatMap(i => participants === 2 ? [2 * i, 2 * i + 1] : [i])
  const across = layout === 'Grid' ? 2 : layout === 'Film' ? 4 / participants : 1
  const columns = across * participants
  const rows = slots.length / columns
  const film = layout === 'Film'
  const story = layout === 'Story'
  const instant = layout === 'Polaroid'
  const gap = margin / 2
  const top = film ? 150 : margin
  const width = story ? 1620 : film ? 4000 : 1440 * columns - (columns - 1) * (2 * margin - gap)
  const available = (width - 2 * margin - (columns - 1) * gap) / columns
  const h = instant ? available : story ? (2880 - 2 * margin - 160 - 3 * gap) / 4 : available * .75
  const w = story ? Math.min(available, h * 4 / 3) : available
  const left = (width - (w * columns + gap * (columns - 1))) / 2
  const bottom = top + rows * h + (rows - 1) * gap
  const height = layout === 'Strip' ? 4320 : story ? 2880 : Math.ceil(bottom + (instant ? 360 : film ? 300 : 240))
  return { slots, columns, rows, gap, width, height, left, top, bottom, w, h, film }
}
