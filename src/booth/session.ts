export const modes = { solo: 'Solo Booth', together: 'Together Apart' } as const
export type Mode = keyof typeof modes
export const filters = {
  Original: 'none',
  'Classic Black and White': 'grayscale(1) contrast(1.32) brightness(1.07)',
  'Vintage Film': 'sepia(.78) contrast(.88) brightness(1.1)',
  'Warm Memories': 'sepia(.48) saturate(2) hue-rotate(-22deg) brightness(1.18)',
  'Soft Fade': 'contrast(.65) brightness(1.16)',
  'Retro Digicam': 'contrast(1.48) sepia(.36) hue-rotate(155deg) saturate(2)',
} as const

export const prompts = {
  Freestyle: 'Make this frame your own.',
  'Complete the Heart': 'Make half a heart against the inside edge of your frame.',
  'Blow a Kiss': 'Blow a kiss toward the middle of the strip.',
  'Look at Each Other': 'Turn your face toward the other frame.',
  'Lean Together': 'Tilt your head toward the center.',
  'Mirror Pose': 'Raise your outside hand beside your face.',
  'Funny Faces': 'Pull your funniest face toward the middle.',
  Smile: 'Give the lens a big smile.',
  Peace: 'Hold up a peace sign.',
  Wink: 'Wink at the camera.',
  'Look up': 'Look up as if you saw a shooting star.',
  Laugh: 'Think of something that makes you laugh.',
  Wave: 'Wave at the camera.',
} as const

export const examples = ['Complete the Heart', 'Blow a Kiss', 'Look at Each Other',
  'Lean Together', 'Mirror Pose', 'Funny Faces'] as const
const individual = ['Smile', 'Peace', 'Wink', 'Look up', 'Laugh', 'Wave'] as const
export const styles = ['Freestyle', 'Surprise Me', 'Match My Pose', 'Complete My Pose'] as const
export const reveals = ['Partner Preview', 'Surprise Reveal'] as const
export const times = [3, 5, 10] as const
export type Prompt = keyof typeof prompts
export type Sequence = [Prompt, Prompt, Prompt, Prompt]
export type Filter = keyof typeof filters
type Shared = {
  filter: keyof typeof filters
  music: 'No Music' | 'Piano'
  countdown: typeof times[number]
  sequence: Sequence
}
export type Session = Shared & (
  | { mode: 'solo'; layout: '4×1'; pose: 'Freestyle' | 'Surprise Me'; reveal: null }
  | { mode: 'together'; layout: '4×2'; pose: typeof styles[number]; reveal: typeof reveals[number] }
)

export function initial(mode: Mode): Session {
  const common: Shared = {
    filter: 'Original', music: 'No Music', countdown: 5,
    sequence: ['Freestyle', 'Freestyle', 'Freestyle', 'Freestyle'],
  }
  return mode === 'solo'
    ? { ...common, mode, layout: '4×1', pose: 'Freestyle', reveal: null }
    : { ...common, mode, layout: '4×2', pose: 'Freestyle', reveal: 'Partner Preview' }
}

function pool(mode: Mode, pose: Session['pose']): readonly Prompt[] {
  if (pose === 'Freestyle') return ['Freestyle']
  if (pose === 'Complete My Pose') return examples
  if (pose === 'Surprise Me' && mode === 'together') return [...individual, ...examples]
  return individual
}

export function withPose(session: Session, pose: Session['pose'], first?: Prompt): Session {
  const options = [...pool(session.mode, pose)]
  if (pose === 'Surprise Me') {
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[options[i], options[j]] = [options[j], options[i]]
    }
  }
  const start = first ? Math.max(0, options.indexOf(first)) : 0
  const at = (offset: number) => options[(start + offset) % options.length]
  const sequence: Sequence = [at(0), at(1), at(2), at(3)]
  if (session.mode === 'together') return { ...session, pose, sequence }
  if (pose === 'Freestyle' || pose === 'Surprise Me') return { ...session, pose, sequence }
  return session
}

// Rebuild from allowlisted fields so unrelated stored data never enters a session.
function parse(value: unknown): Session | null {
  if (!value || typeof value !== 'object') return null
  const s = value as Session
  if ((s.mode !== 'solo' && s.mode !== 'together') || s.layout !== initial(s.mode).layout ||
      (s.music !== 'No Music' && s.music !== 'Piano') || !times.includes(s.countdown) ||
      typeof s.filter !== 'string' || !Object.hasOwn(filters, s.filter) || !styles.includes(s.pose) ||
      !Array.isArray(s.sequence) || s.sequence.length !== 4 ||
      !s.sequence.every(p => pool(s.mode, s.pose).includes(p)) ||
      (s.pose !== 'Freestyle' && new Set(s.sequence).size !== 4)) return null
  const base: Shared = { music: s.music, filter: s.filter,
    countdown: s.countdown, sequence: s.sequence }
  if (s.mode === 'solo') {
    if (s.reveal !== null || (s.pose !== 'Freestyle' && s.pose !== 'Surprise Me')) return null
    return { ...base, mode: s.mode, layout: '4×1', pose: s.pose, reveal: null }
  }
  if (!reveals.includes(s.reveal)) return null
  return { ...base, mode: s.mode, layout: '4×2', pose: s.pose, reveal: s.reveal }
}

const key = 'our-little-booth:v3'
const previousKey = 'our-little-booth:v2'
export function restore(): Session | null {
  try {
    const saved = sessionStorage.getItem(key)
    if (saved) return parse(JSON.parse(saved))
    const old = parse(JSON.parse(sessionStorage.getItem(previousKey) ?? 'null'))
    return old?.filter === 'Classic Black and White' ? { ...old, filter: 'Original' } : old
  } catch { return null }
}

export function persist(session: Session) {
  try {
    sessionStorage.setItem(key, JSON.stringify(session))
    sessionStorage.removeItem(previousKey)
  }
  catch { /* Storage can be disabled. Keep the current session in React. */ }
}
