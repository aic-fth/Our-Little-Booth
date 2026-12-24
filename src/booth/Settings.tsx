import { Check, Music2, Volume2 } from 'lucide-react'
import friends from '../assets/friends.jpg'
import { examples, filters, reveals, styles, times, withPose, type Session } from './session'
import '../styles/settings.css'

const names: Record<Session['filter'], string> = {
  Original: 'Original',
  'Classic Black and White': 'B&W',
  'Vintage Film': 'Vintage',
  'Warm Memories': 'Warm',
  'Soft Fade': 'Fade',
  'Retro Digicam': 'Digicam',
}

export function Settings({ session: s, update, second, sound, setSound, disabled }: {
  session: Session; update: (s: Session) => void; second: boolean
  sound: boolean; setSound: (sound: boolean) => void; disabled: boolean
}) {
  return (
    <fieldset className="settings" disabled={disabled}>
      <legend className="sr-only">Camera settings</legend>
      <fieldset>
        <legend>Filter</legend>
        <div className="filter-reel">
          {(Object.keys(filters) as Session['filter'][]).map(filter => (
            <label key={filter} title={filter}>
              <input type="radio" name="filter" aria-label={filter === 'Classic Black and White' ? 'B&W (Black and White)' : filter} checked={filter === s.filter}
                onChange={() => update({ ...s, filter })} />
              <span><img src={friends} alt="" style={{ filter: filters[filter] }} /></span>
              {s.filter === filter && <Check aria-hidden="true" size={16} />}
              {names[filter]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Timer per photo</legend>
        <div className="setting-choices timer-choices">
          {times.map(countdown => <label key={countdown}>
            <input type="radio" name="countdown" checked={s.countdown === countdown}
              aria-label={countdown + ' seconds'} onChange={() => update({ ...s, countdown })} />
            {countdown}s
          </label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Pose guide</legend>
        {second ? <p>{s.pose}</p> : <div className="setting-choices">
          {styles.slice(0, s.mode === 'solo' ? 2 : 4).map(pose => <label key={pose}>
            <input type="radio" name="pose" checked={s.pose === pose}
              onChange={() => update(withPose(s, pose))} />{pose}
          </label>)}
        </div>}
        {!second && s.pose === 'Complete My Pose' && <label className="first-pose">First pose
          <select value={s.sequence[0]} onChange={e => update(withPose(s, 'Complete My Pose', e.target.value as typeof examples[number]))}>
            {examples.map(p => <option key={p}>{p}</option>)}
          </select>
        </label>}
      </fieldset>
      {!second && s.mode === 'together' && <fieldset>
        <legend>Show person 1’s photos?</legend>
        <div className="setting-choices">
          {reveals.map(reveal => <label key={reveal}>
            <input type="radio" name="reveal" checked={s.reveal === reveal}
              onChange={() => update({ ...s, reveal })} />{reveal === 'Partner Preview' ? 'During turn 2' : 'At the end'}
          </label>)}
        </div>
      </fieldset>}
      <div className="audio-options">
        <label><Music2 aria-hidden="true" size={16} />Piano music
          <input type="checkbox" role="switch" checked={s.music === 'Piano'}
            onChange={e => update({ ...s, music: e.target.checked ? 'Piano' : 'No Music' })} />
        </label>
        <label><Volume2 aria-hidden="true" size={16} />Shutter sound
          <input type="checkbox" role="switch" checked={sound} onChange={e => setSound(e.target.checked)} />
        </label>
      </div>
    </fieldset>
  )
}
