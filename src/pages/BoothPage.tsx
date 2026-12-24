import { useEffect, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { CameraBooth } from '../camera/CameraBooth'
import { initial, persist, restore, type Mode, type Session } from '../booth/session'
import { isPairInvite, type PairInvite } from '../invitations/client'

function sessionFromInvite(invite: PairInvite): Session {
  return {
    mode: 'together',
    layout: '4×2',
    music: 'No Music',
    filter: invite.filter,
    countdown: invite.countdown,
    pose: invite.pose,
    reveal: invite.reveal,
    sequence: invite.sequence,
  }
}

function Booth({ mode, pairInvite }: { mode: Mode; pairInvite?: PairInvite }) {
  const [session, update] = useState<Session>(() => {
    if (pairInvite && mode === 'together') return sessionFromInvite(pairInvite)
    const saved = restore()
    return saved?.mode === mode ? saved : initial(mode)
  })
  useEffect(() => persist(session), [session])
  return <CameraBooth session={session} update={update} pairInvite={pairInvite} />
}

export function BoothPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const mode = params.get('mode')
  if (mode !== 'solo' && mode !== 'together') return <Navigate to="/#modes" replace />
  const rawInvite = (location.state as { pairInvite?: unknown } | null)?.pairInvite
  const pairInvite = mode === 'together' && isPairInvite(rawInvite) ? rawInvite : undefined
  const key = pairInvite ? 'invite-' + location.key : params.toString()
  return <Booth key={key} mode={mode} pairInvite={pairInvite} />
}
