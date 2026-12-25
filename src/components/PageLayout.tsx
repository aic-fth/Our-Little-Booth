import { christmas, WinterEdges } from './Christmas'
import { FeedbackDialog } from './FeedbackDialog'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Menu, X } from 'lucide-react'

export function Brand() {
  return <Link to="/" className="brand"><img src="/booth.svg" width="44" height="32" alt="" />Our Little Booth ♡</Link>
}

function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const targetRef = useRef<string | null>(null)
  const timerRef = useRef<number | null>(null)
  const { pathname, hash } = useLocation()
  const [active, setActive] = useState(() => (hash === '#how' || hash === '#story' ? hash : ''))
  const links = [['/', 'Home'], ['/#how', 'How it works'], ['/#story', 'Our Story'], ['/privacy', 'Privacy']]
  const current = pathname === '/' ? '/' + active : pathname

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    if (pathname !== '/') return
    const clearTarget = () => {
      targetRef.current = null
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
    const update = () => {
      if (targetRef.current !== null) return
      const line = window.innerHeight * 0.35
      const how = document.getElementById('how')
      const story = document.getElementById('story')
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      const next = atBottom && story ? '#story'
        : story && story.getBoundingClientRect().top <= line ? '#story'
        : how && how.getBoundingClientRect().top <= line ? '#how'
        : ''
      setActive(next)
    }
    const raf = window.requestAnimationFrame(() => {
      if (targetRef.current !== null) return
      if (hash === '#how' || hash === '#story') setActive(hash)
      else update()
    })
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    window.addEventListener('scrollend', clearTarget, { passive: true })
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('scrollend', clearTarget)
    }
  }, [pathname, hash])

  useEffect(() => {
    const place = () => {
      const nav = navRef.current
      const bar = indicatorRef.current
      const link = nav?.querySelector<HTMLAnchorElement>('[aria-current="page"]')
      if (!nav || !bar || !link || nav.offsetParent === null) {
        if (bar) bar.style.opacity = '0'
        return
      }
      const navRect = nav.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(link)
      const rect = range.getBoundingClientRect()
      if (!rect.width) return
      bar.style.transform = `translateX(${rect.left - navRect.left}px)`
      bar.style.top = `${rect.bottom - navRect.top + 3}px`
      bar.style.width = `${rect.width}px`
      bar.style.opacity = '1'
    }
    place()
    window.addEventListener('resize', place, { passive: true })
    void document.fonts?.ready.then(place)
    return () => window.removeEventListener('resize', place)
  }, [current, open])

  function handleNav(url: string) {
    setOpen(false)
    if (url.startsWith('/')) {
      const nextHash = url === '/' ? '' : url.slice(1)
      targetRef.current = nextHash
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => { targetRef.current = null }, 800)
      if (nextHash === '' || nextHash === '#how' || nextHash === '#story') setActive(nextHash)
    }
  }

  return (
    <header className="masthead" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false)
        toggle.current?.focus()
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <div className="wrap flex items-center justify-between gap-3">
        <Brand />
        <button className="menu-toggle" ref={toggle} aria-label="Menu" aria-expanded={open}
          aria-controls="navigation" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav ref={navRef} id="navigation" aria-label="Main" className={open ? 'expanded' : ''}>
          {links.map(([url, label]) => <Link key={url} to={url}
            onClick={() => handleNav(url)}
            aria-current={current === url ? 'page' : undefined}>{label}</Link>)}
          <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
        </nav>
        
      </div>
    </header>
  )
}

export function PageLayout({ children }: { children: ReactNode }) {
  const { hash, key, pathname } = useLocation()
  const festive = christmas && (pathname === '/' || pathname === '/privacy')
  useEffect(() => {
    const target = document.getElementById(hash.slice(1)) ?? document.getElementById('main')
    if (key !== 'default' || hash) target?.focus({ preventScroll: true })
    if (hash) target?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash, key])

  return (
    <div id="top" tabIndex={-1} className={christmas ? (festive ? 'holiday-site christmas' : 'holiday-site') : undefined}>
      {festive && <WinterEdges />}
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1}>{children}</main>
      {pathname === '/' && (
        <footer className="landing-footer">
          <div className="wrap flex items-center justify-between gap-3">
            <small>© {new Date().getFullYear()} Our Little Booth ♡</small>
            <div className="flex items-center gap-4">
              <FeedbackDialog />
              <a href="#top">Back to top ↑</a>
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}
