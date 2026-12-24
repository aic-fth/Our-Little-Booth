import { useEffect, useRef, useState } from 'react'
import type { Session } from '../booth/session'
import { createInvitation, manage, type Invitation, type Status } from './client'
import './invitations.css'

export function InvitationPanel({ session }: { session: Session }) {
  const [invite, setInvite] = useState<Invitation>()
  const [status, setStatus] = useState<Status>('pending')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const link = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!invite) return
    const timer = window.setTimeout(() => setStatus('unavailable'), Math.max(0, Date.parse(invite.expires) - Date.now()))
    return () => clearTimeout(timer)
  }, [invite])

  async function perform(action: 'create' | 'check' | 'revoke') {
    if (busy) return
    if (action === 'revoke' && !window.confirm('Revoke this invitation? The link will stop working.')) return
    setBusy(true)
    setMessage('')
    try {
      if (action === 'create') {
        setInvite(await createInvitation(session))
        setStatus('pending')
      } else if (invite) {
        const next = await manage(invite.id, action === 'revoke')
        setStatus(next)
        if (next === 'pending') setMessage('Waiting for your guest.')
      }
    } catch {
      setMessage('Invitation service unavailable or limit reached. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(invite.link)
      setMessage('Link copied. Send it privately to one person.')
    } catch {
      link.current?.select()
      setMessage('Copy the selected link manually.')
    }
  }

  const active = invite && (status === 'pending' || status === 'accepted')
  return (
    <details className="invite-panel">
      <summary>Share pose and timer settings</summary>
      <p>This optional link shares settings only. Both people take photos on this device.</p>
      <p>Anyone with the link can claim it first. It expires in 24 hours. Keep this tab open to manage it.</p>
      {active ? <>
        {status === 'pending' ? <>
          <input ref={link} type="text" readOnly aria-label="Private invitation link" value={invite.link}
            onFocus={e => e.currentTarget.select()} />
          <button className="action" onClick={copy}>Copy link</button>
          <button disabled={busy} onClick={() => perform('check')}>Check status</button>
        </> : <p role="status">Invitation accepted.</p>}
        <button disabled={busy} onClick={() => perform('revoke')}>Revoke link</button>
      </> : <>
        {invite && <p>{status === 'revoked' ? 'Invitation revoked.' : 'Invitation no longer active.'}</p>}
        <button className="action" disabled={busy} onClick={() => perform('create')}>Create private link</button>
      </>}
      <p role="status">{busy ? 'Please wait…' : message}</p>
    </details>
  )
}
