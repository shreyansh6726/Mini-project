import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { Modal, Notice } from '../components/UI'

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

const POLICY_DETAILS = {
  terms: {
    title: 'Terms and Conditions',
    intro: 'These draft terms explain the basic rules for using Connexa, a platform for discovering job opportunities and managing hiring workflows.',
    sections: [
      {
        heading: 'Using Connexa',
        body: 'You must provide accurate information, keep your sign-in details secure, and use the platform only for lawful job-search and hiring activities. You are responsible for activity carried out through your account.',
      },
      {
        heading: 'Candidate and recruiter responsibilities',
        body: 'Candidates are responsible for the accuracy of their profiles, resumes, and application materials. Recruiters are responsible for the accuracy of job postings and for handling candidate information appropriately. Do not impersonate others, post misleading roles, or misuse another person’s information.',
      },
      {
        heading: 'Applications and AI features',
        body: 'Connexa may provide automated resume analysis, screening insights, and interview assistance. These tools are informational and can be incomplete or inaccurate; they do not guarantee an interview, offer, or hiring outcome. Recruiters remain responsible for their hiring decisions.',
      },
      {
        heading: 'Your content',
        body: 'You retain ownership of the information and materials you submit. You allow Connexa to host and process that content as needed to provide the platform, including showing application materials to the recruiter for the role you apply to.',
      },
      {
        heading: 'Availability and account access',
        body: 'We may update, suspend, or discontinue parts of the platform to maintain or improve the service. We may restrict access when necessary to protect users, the platform, or comply with applicable requirements.',
      },
      {
        heading: 'No employment guarantee',
        body: 'Connexa is a connection and workflow platform. We do not guarantee the accuracy of every listing, a response from a recruiter, or any particular hiring result.',
      },
      {
        heading: 'Changes and contact',
        body: 'These terms may be revised as the service develops. Continued use after an updated version is posted means you accept the revised terms. Add a support contact method here before publishing a final version.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This draft describes the information Connexa handles and how it is used to provide job-search and hiring features.',
    sections: [
      {
        heading: 'Information you provide',
        body: 'Depending on how you use Connexa, this may include your name, email, phone number, candidate profile, resume, skills, work and education history, applications, interview responses, and recruiter or company details.',
      },
      {
        heading: 'How information is used',
        body: 'We use this information to create and secure accounts, show relevant job listings, deliver applications to recruiters, provide resume and interview features, display application progress, and operate and protect the platform.',
      },
      {
        heading: 'When information is shared',
        body: 'When you apply for a role, the recruiter responsible for that role can access the application information you submit and related screening insights. When you use an AI-powered feature, relevant resume, job, or interview content may be processed by the configured AI service provider to return that feature’s results.',
      },
      {
        heading: 'Browser storage',
        body: 'Connexa stores session tokens and basic account details in your browser’s local storage to keep you signed in and support authenticated features. Signing out clears these local session values.',
      },
      {
        heading: 'Retention and security',
        body: 'Information is retained for as long as needed to operate the service and meet applicable obligations. We use reasonable safeguards to protect it, but no online service can guarantee absolute security.',
      },
      {
        heading: 'Your choices',
        body: 'Keep your account and application details accurate, and avoid submitting information you do not want considered for a role. You may sign out to clear local session data. Add a privacy contact method and account-data request process here before publishing a final version.',
      },
      {
        heading: 'Updates',
        body: 'This policy may be updated as Connexa changes. The current version should be made available through the platform, with the effective date added before publication.',
      },
    ],
  },
}

function PolicyModal({ policy, onClose }) {
  const { title, intro, sections } = POLICY_DETAILS[policy]
  return <Modal title={title} onClose={onClose} size="modal-large policy-modal">
    <div className="policy-content">
      <p className="policy-draft-note">Draft for review — have this policy checked and complete the contact details before publishing.</p>
      <p className="policy-intro">{intro}</p>
      {sections.map(({ heading, body }) => <section key={heading}><h3>{heading}</h3><p>{body}</p></section>)}
    </div>
    <div className="modal-actions"><button className="button button-secondary button-small" onClick={onClose}>Close</button></div>
  </Modal>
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
