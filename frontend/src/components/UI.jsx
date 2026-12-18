import { useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import ABOUT_OPTIONS from '../utils/aboutLinks'

export function ProtectedRoute({ roles }) {
  const { isAuthenticated, loading, role } = useAuth()
  const location = useLocation()
  if (loading) return <Loading label="Restoring your session" />
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />
  if (roles && !roles.includes(role)) return <Navigate to={role === 'recruiter' ? '/recruiter/dashboard' : '/'} replace />
  return <Outlet />
}

export function AppLayout() {
  const { user, role, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const signOut = async () => {
    try { await logout() } finally { navigate('/login') }
  }

  const links = role === 'recruiter'
    ? [['Dashboard', '/recruiter/dashboard'], ['Profile', '/recruiter/profile']]
    : role === 'candidate'
      ? [['Find jobs', '/jobs'], ['Applications', '/my-applications'], ['Resume builder', '/resume-builder'], ['Profile', '/candidate/profile']]
      : [['Find jobs', '/jobs']]

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark">C</span><span>Connexa<span className="brand-dot">.</span></span>
        </Link>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button>
        <nav className={menuOpen ? 'nav-links nav-open' : 'nav-links'}>
          {links.map(([label, href]) => (
            <Link key={href} className={location.pathname === href ? 'nav-link active' : 'nav-link'} to={href} onClick={() => setMenuOpen(false)}>{label}</Link>
          ))}
          <div className="nav-dropdown">
            <Link to="/about" className={`nav-link nav-dropdown-trigger${location.pathname === '/about' ? ' active' : ''}`} aria-haspopup="true">
              About Us <span className="dropdown-caret" aria-hidden="true" />
            </Link>
            <div className="nav-dropdown-menu" id="about-menu">
              {ABOUT_OPTIONS.map(({ title, to }) => <Link key={to} to={to} onClick={() => setMenuOpen(false)}>{title}</Link>)}
            </div>
          </div>
        </nav>
        <div className="topbar-actions">
          {isAuthenticated ? (
            <>
              <UserAvatar user={user} />
              <span className="user-name">{user?.fullName || 'Your account'}</span>
              <button className="button button-quiet button-small" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link className="nav-link" to="/login">Sign in</Link>
              <Link className="button button-primary button-small" to="/register">Get started</Link>
            </>
          )}
        </div>
      </header>
      <main className="main-content"><Outlet /></main>
      <footer className="site-footer"><span>© {new Date().getFullYear()} Connexa</span><span>Thoughtful hiring, built around people.</span></footer>
    </div>
  )
}

export function UserAvatar({ user, className = '' }) {
  const [failedUrl, setFailedUrl] = useState('')
  const imageUrl = typeof user?.profilePictureUrl === 'string' ? user.profilePictureUrl.trim() : ''
  const name = user?.fullName?.trim() || 'User'
  const classes = `avatar ${className}`.trim()

  if (imageUrl && failedUrl !== imageUrl) {
    return <img
      className={classes}
      src={imageUrl}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(imageUrl)}
    />
  }

  return <span className={classes} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
}

export function Loading({ label = 'Loading' }) {
  return <div className="loading-state"><span className="spinner" /><span>{label}…</span></div>
}

export function Notice({ type = 'error', children, onClose }) {
  if (!children) return null
  return <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}{onClose && <button className="notice-close" onClick={onClose} aria-label="Dismiss">×</button>}</div>
}

export function EmptyState({ title, children, action }) {
  return <div className="empty-state"><span className="empty-icon">✳</span><h3>{title}</h3><p>{children}</p>{action}</div>
}

export function Modal({ title, onClose, children, size = '' }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className={`modal-panel ${size}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></div>
      {children}
    </section>
  </div>
}

export function Score({ score, label = 'ATS match' }) {
  if (score === null || score === undefined) return <span className="score score-muted">Not scored</span>
  const value = Math.round(Number(score))
  const tone = value >= 75 ? 'score-high' : value >= 50 ? 'score-mid' : 'score-low'
  return <span className={`score ${tone}`}><strong>{value}</strong><span>{label}</span></span>
}

export function StatusPill({ children }) {
  const slug = String(children || 'Pending').toLowerCase().replace(/[^a-z]+/g, '-').replace(/(^-|-$)/g, '')
  return <span className={`status-pill status-${slug}`}>{children || 'Pending'}</span>
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>
}

export function PageError({ error, retry }) {
  return <div className="error-card"><span className="error-icon">!</span><div><h3>We couldn’t load this view</h3><p>{error || 'Please try again in a moment.'}</p>{retry && <button className="button button-secondary button-small" onClick={retry}>Try again</button>}</div></div>
}
