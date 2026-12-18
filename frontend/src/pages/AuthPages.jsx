import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { Notice } from '../components/UI'
import { PolicyModal } from './PolicyPages'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '', role: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const role = await login({ ...form, ...(form.role ? {} : { role: undefined }) })
      const redirect = location.state?.from?.pathname
      navigate(redirect || (role === 'recruiter' ? '/recruiter/dashboard' : '/jobs'), { replace: true })
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  return <AuthFrame title="Welcome back" description="Sign in to pick up where you left off.">
    <Notice>{error}</Notice>
    <form className="form-stack" onSubmit={submit}>
      <label>Email address<input name="email" type="email" autoComplete="email" required value={form.email} onChange={change} placeholder="you@company.com" /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required minLength="8" value={form.password} onChange={change} placeholder="At least 8 characters" /></label>
      <label>Account type <span className="optional">Optional</span><select name="role" value={form.role} onChange={change}><option value="">Choose automatically</option><option value="candidate">Candidate</option><option value="recruiter">Recruiter</option></select></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <span>→</span></button>
    </form>
    <p className="auth-switch">New to Connexa? <Link to="/register">Create an account</Link></p>
  </AuthFrame>
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('candidate')
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phoneNumber: '', designation: '', companyName: '', industry: '', about: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    const body = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      role,
      ...(form.phoneNumber ? { phoneNumber: form.phoneNumber } : {}),
      ...(role === 'recruiter' ? {
        designation: form.designation.trim(),
        company: { name: form.companyName.trim(), industry: form.industry.trim(), about: form.about.trim() },
      } : {}),
    }
    try {
      const accountRole = await register(body)
      navigate(accountRole === 'recruiter' ? '/recruiter/dashboard' : '/jobs', { replace: true })
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  return <AuthFrame title="Make your next move" description="A more considered way to find the right fit.">
    <div className="role-switch" aria-label="Choose account type">
      <button type="button" className={role === 'candidate' ? 'selected' : ''} onClick={() => setRole('candidate')}>I’m looking for work</button>
      <button type="button" className={role === 'recruiter' ? 'selected' : ''} onClick={() => setRole('recruiter')}>I’m hiring</button>
    </div>
    <Notice>{error}</Notice>
    <form className="form-stack" onSubmit={submit}>
      <label>Full name<input name="fullName" autoComplete="name" required value={form.fullName} onChange={update} placeholder="Alex Morgan" /></label>
      <label>Work email<input name="email" type="email" autoComplete="email" required value={form.email} onChange={update} placeholder="alex@example.com" /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" minLength="8" required value={form.password} onChange={update} placeholder="At least 8 characters" /></label>
      <label>Phone number <span className="optional">Optional</span><input name="phoneNumber" type="tel" value={form.phoneNumber} onChange={update} placeholder="+1 555 000 0000" /></label>
      {role === 'recruiter' && <div className="recruiter-fields">
        <div className="form-section-label">Your company</div>
        <label>Company name<input name="companyName" required value={form.companyName} onChange={update} placeholder="Acme Studio" /></label>
        <label>Your designation<input name="designation" required value={form.designation} onChange={update} placeholder="Talent Partner" /></label>
        <label>Industry<input name="industry" value={form.industry} onChange={update} placeholder="Technology" /></label>
        <label>About the company<textarea name="about" rows="3" value={form.about} onChange={update} placeholder="A brief introduction…" /></label>
      </div>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <span>→</span></button>
    </form>
    <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
  </AuthFrame>
}

function AuthFrame({ title, description, children }) {
  const [activePolicy, setActivePolicy] = useState('')
  return <>
    <div className="auth-page"><div className="auth-aside"><div className="auth-aside-content"><div className="eyebrow eyebrow-light">A better kind of career platform</div><h2>Find work that<br /><em>moves you forward.</em></h2><p>Thoughtful opportunities. Fair, skills-first hiring. A little more human, by design.</p><div className="auth-aside-note"><span className="sparkle">✳</span> Built for the next chapter.</div></div><div className="aside-orb orb-one" /><div className="aside-orb orb-two" /></div>
      <div className="auth-form-wrap"><div className="auth-form"><div className="auth-mobile-brand"><span className="brand-mark">C</span> Connexa</div><span className="eyebrow">YOUR CAREER, IN FOCUS</span><h1>{title}</h1><p className="auth-description">{description}</p>{children}<p className="auth-legal">By continuing, you agree to our <button type="button" className="auth-policy-link" onClick={() => setActivePolicy('terms')}>Terms and Conditions</button> and <button type="button" className="auth-policy-link" onClick={() => setActivePolicy('privacy')}>Privacy Policy</button>.</p></div></div>
    </div>
    {activePolicy && <PolicyModal policy={activePolicy} onClose={() => setActivePolicy('')} />}
  </>
}
