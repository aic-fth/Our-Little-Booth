import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Link2, RefreshCw } from 'lucide-react'
import type { Session } from '../booth/session'
import type { Layout } from '../strip/layouts'
import { createPairInvitation, enabled, manage, type Invitation, type Status } from './client'
import './invitations.css'

type Props = { session: Session; layout: Layout; photos: string[] }

export function InvitationPanel({ session, layout, photos }: Props) {
  const [invite, setInvite] = useState<Invitation>()
  const [status, setStatus] = useState<Status>('pending')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')
  const link = useRef<HTMLInputElement>(null)
  const started = useRef(false)

  useEffect(() => {
    if (!invite) return
    const remaining = Date.parse(invite.expires) - Date.now()
    if (remaining <= 0 || remaining > 2_147_483_647) return
    const timer = window.setTimeout(() => setStatus('unavailable'), remaining)
    return () => clearTimeout(timer)
  }, [invite])

  const create = useCallback(async () => {
    setBusy(true)
    setCopied(false)
    setMessage('')
    try {
      setInvite(await createPairInvitation(session, layout, photos))
      setStatus('pending')
    } catch {
      setMessage('Could not create the link right now. Check your connection or try again.')
    } finally {
      setBusy(false)
    }
  }, [session, layout, photos])

  useEffect(() => {
    if (!enabled || started.current) return
    started.current = true
    void create()
  }, [create])

  async function perform(action: 'create' | 'check' | 'revoke') {
    if (busy) return
    if (action === 'create') {
      await create()
      return
    }
    if (!invite) return
    if (action === 'revoke' && !window.confirm('Revoke this link? Person 2 will no longer be able to open it.')) return
    setBusy(true)
    setMessage('')
    try {
      const next = await manage(invite.id, action === 'revoke')
      setStatus(next)
      if (next === 'pending') setMessage('Waiting for person 2.')
      if (next === 'revoked') setMessage('Link revoked.')
    } catch {
      setMessage('Could not reach the invitation service. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(invite.link)
      setCopied(true)
      setMessage('Link copied. Send it privately to person 2.')
    } catch {
      link.current?.select()
      setMessage('Copy the selected link manually.')
    }
  }

  if (!enabled) {
    return (
      <div className="invite-panel">
        <p className="invite-title"><Link2 size={17} aria-hidden="true" />Share link</p>
        <p>Remote links require Supabase (<code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>). For now, hand this device to person 2 below.</p>
      </div>
    )
  }

  const active = invite && (status === 'pending' || status === 'accepted')
  return (
    <div className="invite-panel">
      <p className="invite-title"><Link2 size={17} aria-hidden="true" />Send this link to person 2</p>
      <p className="invite-note">Saves your photo privately for 2 hours so they can open it anytime until it expires (you can revoke it early). To test it yourself, use an incognito window or another device.</p>
      {active ? (
        status === 'pending' ? <>
          <div className="invite-link-row">
            <input ref={link} type="text" readOnly aria-label="Link for person 2" value={invite.link}
              onFocus={e => e.currentTarget.select()} />
            <button className="action" onClick={copy}>
              {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className="invite-actions">
            <button disabled={busy} onClick={() => perform('check')}><RefreshCw size={15} aria-hidden="true" />Check status</button>
            <button disabled={busy} onClick={() => perform('revoke')}>Revoke link</button>
          </div>
        </> : (
          <div className="invite-actions">
            <p role="status"><strong>All 3 link opens have been used.</strong></p>
            <button disabled={busy} onClick={() => perform('revoke')}>Revoke link</button>
          </div>
        )
      ) : (
        <button className="action" disabled={busy} onClick={() => perform('create')}>
          {busy ? 'Creating link…' : invite ? 'Create new link' : 'Create link'}
        </button>
      )}
      {(busy && !active) && <p role="status">Uploading your photo for the link…</p>}
      {message && <p role="status">{message}</p>}
    </div>
  )
}
