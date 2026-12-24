import { useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { CameraBooth } from '../camera/CameraBooth'
import { initial, persist, restore, type Mode } from '../booth/session'

function Booth({ mode }: { mode: Mode }) {
  const [session, update] = useState(() => {
    const saved = restore()
    return saved?.mode === mode ? saved : initial(mode)
  })
  useEffect(() => persist(session), [session])
  return <CameraBooth session={session} update={update} />
}

export function BoothPage() {
  const [params] = useSearchParams()
  const mode = params.get('mode')
  if (mode !== 'solo' && mode !== 'together') return <Navigate to="/#modes" replace />
  return <Booth key={params.toString()} mode={mode} />
}
