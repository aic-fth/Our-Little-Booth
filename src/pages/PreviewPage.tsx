import { Link } from 'react-router'

import { ArrowLeft, BarChart3, Camera, Mail, MessageSquareHeart, SlidersHorizontal } from 'lucide-react'
import { christmas, Decor } from '../components/Christmas'

const privacyNotes = [
  { Icon: Camera, title: 'Your photos', text: 'Solo and same-device photos stay in this tab and clear when you leave or refresh. When you create a Together Apart share link, person 1’s photos are stored temporarily in Supabase for up to 2 hours so person 2 can finish the strip; person 2’s photos stay on their device.' },
  { Icon: SlidersHorizontal, title: 'Your settings', text: 'No account is needed. Your browser remembers your filter, timer, and booth settings in this tab, even when you refresh.' },
  { Icon: Mail, title: 'Private invitations', text: 'When you create or open a Together Apart link, Supabase stores anonymous IDs, pose settings, countdown, layout, filter, reveal mode, and person 1’s photos for up to 2 hours (and keeps your anonymous session in this browser). Anyone with the link — including you on this browser — can reopen it until it expires or you revoke it.' },
  { Icon: MessageSquareHeart, title: 'Feedback', text: 'If you send feedback, Supabase stores your message, optional rating, page path, and anonymous ID so we can review it privately. It is never shown publicly.' },
  { Icon: BarChart3, title: 'Visit counts', text: 'Vercel Web Analytics counts anonymous page views without cookies or personal data. It never sees your photos or private invite links.' },
]

function PrivacyPage() {
  return (
    <section className="privacy-page wrap">
      <h1 className="heading">Your privacy</h1>
      <div className="privacy-sheet">
        {christmas && <Decor kind="bow" />}
        {privacyNotes.map(({ Icon, title, text }) => (
          <section key={title}>
            <Icon aria-hidden="true" strokeWidth={1.5} />
            <div><h2>{title}</h2><p>{text}</p></div>
          </section>
        ))}
      </div>
      <Link to="/"><ArrowLeft size={18} aria-hidden="true" /> Back home</Link>
    </section>
  )
}

const previews = {
  memories: ['Memories', 'This space for your photostrips is still in development.'],
  missing: ['Page not found', 'This page doesn’t exist.'],
}

export function PreviewPage({ page }: { page: keyof typeof previews | 'privacy' }) {
  if (page === 'privacy') return <PrivacyPage />
  const [title, description] = previews[page]
  return (
    <section className="wrap grid min-h-[70svh] place-content-center justify-items-center gap-6 py-16 text-center">
      {page === 'memories' && <p className="note">Coming soon</p>}
      <h1 className="heading">{title}</h1>
      <p className="max-w-md">{description}</p>
      <Link className="underline underline-offset-4" to="/">Back home</Link>
    </section>
  )
}
