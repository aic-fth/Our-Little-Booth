import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { accept, enabled, isPairInvite, type Accepted } from './client'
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
        if (isPairInvite(result)) {
          void navigate('/booth?mode=together', { replace: true, state: { pairInvite: result } })
          return
        }
        setAccepted(result)
        void navigate('/invite', { replace: true })
      } else setError('This invitation is expired, reached its 3-use limit, revoked or unavailable.')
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
        <p>This older link shared settings only and does not include photos.</p>
      </> : !valid || !enabled ? <>
        <h1 className="heading">Invitation unavailable</h1>
        <p>{valid ? 'Invitations aren’t configured on this site.' : 'Ask your host for the full private link.'}</p>
      </> : <>
        <h1 className="heading">You’re invited.</h1>
        <p>Take your turn to complete the shared photo strip. Claiming this link opens the camera booth.</p>
        <button className="action" disabled={busy} onClick={join}>{busy ? 'Opening booth…' : 'Take your photos'}</button>
        {error && <p role="alert">{error}</p>}
      </>}
      <Link to="/">Return home</Link>
    </section>
  )
}
