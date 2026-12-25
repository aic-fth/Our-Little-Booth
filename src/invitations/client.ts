import type { SupabaseClient } from '@supabase/supabase-js'
import { filters, prompts, reveals, styles, times, type Filter, type Sequence, type Session } from '../booth/session'
import { captureCount, layouts, type Layout } from '../strip/layouts'

const endpoint = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const enabled = Boolean(endpoint && key)
let client: SupabaseClient | undefined

async function connect() {
  if (!enabled || !key.startsWith('sb_publishable_')) throw new Error('Missing configuration')
  const { createClient } = await import('@supabase/supabase-js')
  client ??= createClient(endpoint, key, {
    auth: { persistSession: true, detectSessionInUrl: false },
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
export type PairInvite = {
  pose: Session['pose']
  countdown: Session['countdown']
  layout: Layout
  filter: Filter
  reveal: typeof reveals[number]
  sequence: Sequence
  photos: string[]
}
export type Accepted = Pick<Session, 'pose' | 'countdown'> | PairInvite
export type AcceptError = 'own_link' | 'expired' | 'revoked' | 'used' | 'unavailable'
export type AcceptResult = Accepted | { error: AcceptError }

const maxPhotoPayloadBytes = 1_900_000

function hex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function isSafeImageDataUrl(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value)
}

async function compressPhoto(src: string, quality: number): Promise<string> {
  const image = Object.assign(new Image(), { src })
  await image.decode()
  const scale = Math.min(1, 960 / image.naturalWidth)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not prepare photo')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

async function encodePhotos(photos: string[]): Promise<string[]> {
  for (const quality of [0.8, 0.65, 0.5]) {
    const encoded = await Promise.all(photos.map(src => compressPhoto(src, quality)))
    if (JSON.stringify(encoded).length <= maxPhotoPayloadBytes) return encoded
  }
  throw new Error('Photos are too large to share')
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

export async function createPairInvitation(session: Session, layout: Layout, photos: string[]): Promise<Invitation> {
  if (session.mode !== 'together') throw new Error('Pair invitation requires Together Apart')
  const encoded = await encodePhotos(photos)
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const db = await connect()
  const { data, error } = await db.rpc('create_pair_invite', {
    p_hash: hex(new Uint8Array(hash)),
    p_countdown: session.countdown,
    p_pose: session.pose,
    p_layout: layout,
    p_filter: session.filter,
    p_reveal: session.reveal,
    p_sequence: session.sequence,
    p_photos: encoded,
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

export function isPairInvite(value: unknown): value is PairInvite {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (!times.includes(v.countdown as Session['countdown']) || !styles.includes(v.pose as Session['pose'])) return false
  if (typeof v.layout !== 'string' || !layouts.includes(v.layout as Layout)) return false
  if (typeof v.filter !== 'string' || !Object.hasOwn(filters, v.filter)) return false
  if (typeof v.reveal !== 'string' || !reveals.includes(v.reveal as typeof reveals[number])) return false
  if (!Array.isArray(v.sequence) || v.sequence.length !== 4 || !v.sequence.every(p => typeof p === 'string' && Object.hasOwn(prompts, p))) return false
  const expected = captureCount(v.layout as Layout)
  return Array.isArray(v.photos) && v.photos.length === expected && v.photos.every(isSafeImageDataUrl)
}

const acceptErrors: AcceptError[] = ['own_link', 'expired', 'revoked', 'used', 'unavailable']

export async function accept(token: string): Promise<AcceptResult> {
  const db = await connect()
  const { data, error } = await db.rpc('accept_booth_invite', { p_token: token })
  if (error) throw error
  if (!data || typeof data !== 'object') return { error: 'unavailable' }
  if ('error' in data) {
    return { error: acceptErrors.includes(data.error) ? data.error : 'unavailable' }
  }
  if (!times.includes(data.countdown) || !styles.includes(data.pose)) return { error: 'unavailable' }
  if ('photos' in data) {
    if (!isPairInvite(data)) return { error: 'unavailable' }
    return {
      pose: data.pose,
      countdown: data.countdown,
      layout: data.layout,
      filter: data.filter,
      reveal: data.reveal,
      sequence: data.sequence,
      photos: data.photos,
    }
  }
  return { pose: data.pose, countdown: data.countdown }
}

export async function submitFeedback(message: string, rating: number | null, page: string): Promise<void> {
  const db = await connect()
  const { error } = await db.rpc('submit_feedback', {
    p_message: message,
    p_rating: rating,
    p_page: page,
  })
  if (error) throw error
}
