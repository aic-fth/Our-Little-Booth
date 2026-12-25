import { useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
import { Heart } from 'lucide-react'
import { enabled, submitFeedback } from '../invitations/client'

export function FeedbackDialog({ className }: { className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  function open() {
    setSent(false)
    setError('')
    dialog.current?.showModal()
  }

  function close() {
    dialog.current?.close()
    if (sent) {
      setMessage('')
      setRating(null)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const trimmed = message.trim()
    if (!trimmed) {
      setError('Write a short message first.')
      return
    }
    if (!enabled) {
      setError('Feedback isn’t configured on this site yet.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await submitFeedback(trimmed, rating, pathname)
      setSent(true)
      setMessage('')
      setRating(null)
    } catch (err) {
      const detail = err && typeof err === 'object' && 'message' in err ? String(err.message) : ''
      setError(detail.includes('wait a few minutes')
        ? 'Please wait a few minutes before sending more feedback.'
        : 'Could not send feedback right now. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={open}>Feedback</button>
      <dialog ref={dialog} aria-labelledby="feedback-title" className="leave-warning feedback-dialog"
        onClick={event => { if (event.target === event.currentTarget) close() }}>
        <h2 className="font-display text-3xl text-black" id="feedback-title">Send feedback</h2>
        {sent ? (
          <>
            <p>Thank you for sharing your thoughts ♡</p>
            <div className="camera-actions">
              <button type="button" className="action" onClick={close}>Done</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} className="feedback-form">
            <p>Found a bug or have an idea? Tell us how it went.</p>
            <fieldset className="feedback-rating">
              <legend>Rating (optional)</legend>
              <div>
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" aria-label={`${n} out of 5`}
                    aria-pressed={rating === n} onClick={() => setRating(rating === n ? null : n)}>
                    <Heart size={18} fill={rating !== null && n <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </fieldset>
            <label htmlFor="feedback-message" className="sr-only">Feedback message</label>
            <textarea id="feedback-message" rows={4} maxLength={1000} required
              placeholder="What worked well, or what broke?"
              value={message} onChange={event => setMessage(event.target.value)} />
            {error && <p role="alert" className="feedback-error">{error}</p>}
            <div className="camera-actions">
              <button type="submit" className="action" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
              <button type="button" onClick={close} disabled={busy}>Cancel</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}
