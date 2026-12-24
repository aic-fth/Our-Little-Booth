import type { SupabaseClient } from '@supabase/supabase-js'
import { styles, times, type Session } from '../booth/session'

const endpoint = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const enabled = Boolean(endpoint && key)
let client: SupabaseClient | undefined

async function connect() {
  if (!enabled || !key.startsWith('sb_publishable_')) throw new Error('Missing configuration')
  const { createClient } = await import('@supabase/supabase-js')
  client ??= createClient(endpoint, key, {
    auth: { persistSession: false, detectSessionInUrl: false },
  })
  const { data, error } = await client.auth.getSession()
  if (error) throw error
  if (!data.session) {
    const signed = await client.auth.signInAnonymously()
    if (signed.error) throw signed.error
  }
  return client
}

export type Invitation = { id: string; expires: string; link: string }
export type Status = 'pending' | 'accepted' | 'revoked' | 'unavailable'

function hex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export async function createInvitation(session: Session): Promise<Invitation> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const db = await connect()
  const { data, error } = await db.rpc('create_booth_invite', {
    p_hash: hex(new Uint8Array(hash)), p_countdown: session.countdown, p_pose: session.pose,
  })
  if (error || typeof data?.id !== 'string' || !Number.isFinite(Date.parse(data.expires))) {
    throw new Error('Could not create invitation')
  }
  return { id: data.id, expires: data.expires, link: location.origin + '/invite#' + token }
}

export async function manage(id: string, revoke: boolean): Promise<Status> {
  const db = await connect()
  const { data, error } = await db.rpc('manage_booth_invite', { p_id: id, p_revoke: revoke })
  if (error || !['pending', 'accepted', 'revoked', 'unavailable'].includes(data)) {
    throw new Error('Could not check invitation')
  }
  return data
}

export type Accepted = Pick<Session, 'pose' | 'countdown'>
export async function accept(token: string): Promise<Accepted | null> {
  const db = await connect()
  const { data, error } = await db.rpc('accept_booth_invite', { p_token: token })
  if (error) throw error
  if (!data || !times.includes(data.countdown) || !styles.includes(data.pose)) return null
  return { pose: data.pose, countdown: data.countdown }
}
