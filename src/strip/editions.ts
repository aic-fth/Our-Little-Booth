export const editions = [
  {
    name: 'Off Duty', line: 'The candid issue', sample: 2,
    cues: ['Look just past the lens.', 'Chin up, shoulders loose.', 'Give a tiny smirk.', 'Laugh like nobody’s watching.'],
  },
  {
    name: 'Daydream', line: 'The soft focus issue', sample: 0,
    cues: ['Rest your cheek on one hand.', 'Look up toward the light.', 'Close your eyes and smile.', 'Tilt your head and look back.'],
  },
  {
    name: 'After Hours', line: 'The midnight issue', sample: 1,
    cues: ['Look straight into the lens.', 'Frame one eye with your fingers.', 'Lean in for a close-up.', 'Turn away mid-laugh.'],
  },
] as const

export function editionIndex(value: string | null) {
  return editions.findIndex(edition => edition.name === value)
}
