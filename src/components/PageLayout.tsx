import { christmas, WinterEdges } from './Christmas'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Menu, X } from 'lucide-react'

export function Brand() {
  return <Link to="/" className="brand"><img src="/booth.svg" width="44" height="32" alt="" />Our Little Booth ♡</Link>
}

function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { pathname, hash } = useLocation()
  const links = [['/', 'Home'], ['/#how', 'How it works'], ['/#story', 'Our Story'], ['/privacy', 'Privacy']]

  return (
    <header id="top" tabIndex={-1} className="masthead" onKeyDown={event => {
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
        <nav id="navigation" aria-label="Main" className={open ? 'expanded' : ''}>
          {links.map(([url, label]) => <Link key={url} to={url}
            aria-current={(hash === '#modes' ? pathname : pathname + hash) === url ? 'page' : undefined}>{label}</Link>)}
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
    <div className={christmas ? (festive ? 'holiday-site christmas' : 'holiday-site') : undefined}>
      {festive && <WinterEdges />}
      <a className="skip" href="#main">Skip to content</a>
      <Header key={key} />
      <main id="main" tabIndex={-1}>{children}</main>
      {pathname === '/' && (
        <footer className="landing-footer">
          <div className="wrap flex items-center justify-between gap-3">
            <small>© {new Date().getFullYear()} Our Little Booth ♡</small>
            <a href="#top">Back to top ↑</a>
          </div>
        </footer>
      )}
    </div>
  )
}
