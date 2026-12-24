import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { accept, enabled, type Accepted } from './client'
import './invitations.css'

export function InvitePage() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [accepted, setAccepted] = useState<Accepted>()
  const token = hash.slice(1)
  const valid = /^[a-f0-9]{64}$/.test(token)

  async function join() {
    if (!valid || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await accept(token)
      if (result) {
        setAccepted(result)
        void navigate('/invite', { replace: true })
      } else setError('This invitation is expired, already claimed, revoked or unavailable.')
    } catch {
      setError('Could not reach the invitation service. Try again later.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="invite-page wrap">
      <p className="note">Together Apart ♡</p>
      {accepted && !hash ? <>
        <h1 className="heading">Invitation accepted.</h1>
        <p>{accepted.pose} · {accepted.countdown} seconds per pose</p>
        <p>Your host can check the status. Remote photos aren’t available yet.</p>
      </> : !valid || !enabled ? <>
        <h1 className="heading">Invitation unavailable</h1>
        <p>{valid ? 'Invitations aren’t configured on this site.' : 'Ask your host for the full private link.'}</p>
      </> : <>
        <h1 className="heading">You’re invited.</h1>
        <p>Claim the guest spot to see the pose style and countdown. This preview doesn’t share photos or activate your camera.</p>
        <button className="action" disabled={busy} onClick={join}>{busy ? 'Accepting…' : 'Accept invitation'}</button>
        {error && <p role="alert">{error}</p>}
      </>}
      <Link to="/">Return home</Link>
    </section>
  )
}
