import type { prompts } from '../booth/session'

type Pose = Exclude<keyof typeof prompts, 'Freestyle'>

// All coordinates are relative to the 4:3 viewfinder. The wrists extend into
// the lower edge so hands and arms read as part of the same body outline.
const palm = 'M36 300 L53 228 Q53 212 40 197 L20 175 Q16 165 26 166 L45 181 L31 133 Q30 121 40 126 L56 165 L49 113 Q49 101 60 108 L69 161 L69 110 Q74 99 81 111 L82 163 L90 126 Q98 117 101 129 L99 185 Q98 204 87 222 L91 300'

const arms: Partial<Record<Pose, string>> = {
  Peace: 'M47 300L65 219 Q47 208 45 182 L32 105 Q35 94 44 104 L65 158 L88 94 Q96 85 99 98 L82 164 Q95 160 96 174 Q110 170 109 187 L106 204 L94 223 L103 300 M47 179 Q51 167 64 172 L88 186 Q93 201 78 196 L64 190 M82 164L77 177 M96 174L91 185',
  Wave: palm,
  'Mirror Pose': palm,
  'Complete the Heart': 'M233 300L328 163C297 117 361 60 400 121 M400 139C369 84 320 117 347 156Q362 176 400 205 M346 181L290 300 M346 181Q370 205 400 224',
  'Blow a Kiss': 'M290 300L244 204Q233 185 244 180Q272 194 326 174Q339 174 330 184L292 207L357 300',
}

// Only trace the feature the person needs to move. Leave the rest of the
// face unobstructed. These paths rotate and mirror with the head.
const contours: Partial<Record<Pose, string>> = {
  Smile: 'M-30 37 Q-4 49 30 37 Q3 67 -30 37 M-36 38l5 -6 M36 38l-5 -6',
  Wink: 'M-46 -11 Q-33 -3 -15 -10 M-46 -11l-5 -4 M-43 -9l-6 1',
  Laugh: 'M-31 32 Q0 43 31 32 Q26 61 0 63 Q-25 61 -31 32 M-37 32q2 -6 7 -7 M37 32q-2 -6 -7 -7',
  'Funny Faces': 'M-26 40Q-8 46 4 39 Q17 35 24 31 M-7 43Q6 73 16 36',
  'Blow a Kiss': 'M17 39Q26 31 30 36Q36 32 41 39Q31 52 17 39Z',
  'Look up': 'M-44 -20Q-29 -31 -14 -22 M14 -22Q29 -31 44 -20',
  'Look at Each Other': 'M25 -13Q30 4 43 13Q41 19 29 20 M30 -17Q41 -23 52 -16',
}

export function PoseOverlay({ pose, second }: { pose: Pose; second: boolean }) {
  const angle = pose === 'Lean Together' ? 20 : pose === 'Funny Faces' ? -14 : pose === 'Laugh' ? 9 : 0
  const x = pose === 'Lean Together' ? 246 : pose === 'Complete the Heart' ? 154 : 200
  const raised = pose === 'Wave' || pose === 'Peace' || pose === 'Mirror Pose'
  const left = raised ? (pose === 'Peace' ? 84 : 80) : x - 150
  const right = pose === 'Complete the Heart' ? 270 : pose === 'Blow a Kiss' ? 264 : x + 150
  const chin = pose === 'Look up' ? 69 : 88
  const radians = angle * Math.PI / 180
  // Anchor each side of the neck halfway along the rotated jaw curve.
  const neck = (side: number) => {
    const dx = side * 46.5
    const dy = (149 + chin) / 4
    return `${x + dx * Math.cos(radians) - dy * Math.sin(radians)} ${122 + dx * Math.sin(radians) + dy * Math.cos(radians)}`
  }
  return (
    <svg className="pose-overlay" data-pose={pose} viewBox="0 0 400 300" aria-hidden="true"
      fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <g transform={second ? 'translate(400 0) scale(-1 1)' : undefined}>
        <g strokeDasharray="6 5" opacity=".9">
          <g transform={`translate(${x} 122) rotate(${angle})`}>
            <path d={`M0 -94 C-56 -94 -75 -49 -69 0 C-82 -8 -76 26 -62 29
              Q-52 63 -20 ${chin - 6} Q0 ${chin + 6} 20 ${chin - 6}
              Q52 63 62 29 C76 26 82 -8 69 0 C75 -49 56 -94 0 -94Z`} />
            {contours[pose] && <path d={contours[pose]} strokeDasharray="3 3" />}
          </g>
          <path d={`M${neck(-1)} Q${x - 33} 224 ${x - 68} 232
            ${raised ? 'L' + left + ' 249' : 'Q' + (x - 143) + ' 245 ' + left + ' 300'}
            M${neck(1)} Q${x + 33} 224 ${x + 68} 232
            ${right < x + 150 ? 'L' + right + ' 244' : 'Q' + (x + 143) + ' 245 ' + right + ' 300'}`} />
        </g>
        {arms[pose] && (
          <path d={arms[pose]}
            transform={raised ? `translate(${pose === 'Peace' ? 142 : 128} 0) scale(-1 1)` : undefined}
            strokeDasharray="7 4" strokeWidth="2.1" />
        )}
      </g>
    </svg>
  )
}
