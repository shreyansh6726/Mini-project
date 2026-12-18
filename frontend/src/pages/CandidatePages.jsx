import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, Loading, Notice, PageError, PageHeading, Score, StatusPill } from '../components/UI'
import { get, patch, post, remove } from '../services/api'
import { formatDate } from '../utils/format'
import { useAuth } from '../context/useAuth'

const APPLICATION_STATUSES = ['Applied', 'ATS Screened', 'AI Interview Pending', 'AI Interview Completed', 'Shortlisted', 'Rejected', 'Hired']
const emptyResume = (user) => ({
  title: 'My ATS Resume', targetRole: '', templateName: 'Classic ATS Single-Column',
  header: { fullName: user?.fullName || '', email: user?.email || '', phoneNumber: user?.phoneNumber || '', location: '', linkedinUrl: '', githubUrl: '', portfolioUrl: '' },
  summary: '', skills: [], experience: [], projects: [], education: [], certifications: [],
})

export function ApplicationsPage() {
  const [filters, setFilters] = useState({ status: '', screenedOnly: false, minScore: '', sortBy: 'recent' })
  const [data, setData] = useState({ applications: [], atsOverview: {}, pagination: { totalPages: 1 } })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    const query = new URLSearchParams({ page: String(page), limit: '10', sortBy: filters.sortBy })
    if (filters.status) query.set('status', filters.status)
    if (filters.screenedOnly) query.set('screenedOnly', 'true')
    if (filters.minScore !== '') query.set('minScore', filters.minScore)
    try { const result = await get(`/applications/my-applications?${query}`); setData(result.data) }
    catch (reason) { setError(reason.message) }
    finally { setLoading(false) }
  }, [filters, page])
  useEffect(() => { void Promise.resolve().then(load) }, [load])
  const updateFilter = (event) => {
    const { name, value, checked, type } = event.target
    setFilters((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setPage(1)
  }
  const screen = async (id) => {
    setBusyId(id); setNotice('')
    try { await post(`/ats/screen/${id}`, {}); setNotice('Screening completed. Your application score has been updated.'); await load() }
    catch (reason) { setError(reason.message) } finally { setBusyId('') }
  }
  const stats = data.atsOverview || {}
  return <div className="container">
    <PageHeading eyebrow="YOUR JOURNEY" title="My applications" description="Follow your applications and see where your experience stands." />
    {notice && <Notice type="success" onClose={() => setNotice('')}>{notice}</Notice>}
    <div className="stats-grid">
      <StatCard label="Applications" value={stats.totalApplications ?? 0} note="Across all roles" />
      <StatCard label="AI screened" value={stats.screenedCount ?? 0} note="Skills-based reviews" />
      <StatCard label="Average match" value={stats.averageMatchScore == null ? '—' : `${stats.averageMatchScore}%`} note="Across screened roles" />
      <StatCard label="Highest match" value={stats.highestMatchScore == null ? '—' : `${stats.highestMatchScore}%`} note="Your strongest alignment" />
    </div>
    <div className="applications-toolbar card">
      <label><span className="sr-only">Application status</span><select name="status" value={filters.status} onChange={updateFilter}><option value="">All statuses</option>{APPLICATION_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
      <label className="check-label"><input type="checkbox" name="screenedOnly" checked={filters.screenedOnly} onChange={updateFilter} /> Screened only</label>
      <label className="score-filter">Minimum score <input type="number" min="0" max="100" name="minScore" value={filters.minScore} onChange={updateFilter} placeholder="0" /></label>
      <label className="sort-filter">Sort by<select name="sortBy" value={filters.sortBy} onChange={updateFilter}><option value="recent">Most recent</option><option value="highestScore">Highest score</option><option value="lowestScore">Lowest score</option></select></label>
    </div>
    {loading ? <Loading label="Loading your applications" /> : error ? <PageError error={error} retry={load} /> : !data.applications?.length ? <EmptyState title="Your next opportunity is waiting">When you apply for a role, you’ll find its progress and AI screening insights here.<br /><Link className="button button-primary button-small" to="/jobs">Explore open roles</Link></EmptyState> : <>
      <div className="application-list">{data.applications.map((application) => <ApplicationCard key={application._id} application={application} busy={busyId === application._id} onScreen={() => screen(application._id)} />)}</div>
      <Pagination page={page} pages={data.pagination?.totalPages || 1} setPage={setPage} />
    </>}
  </div>
}

function ApplicationCard({ application, busy, onScreen }) {
  const job = application.jobId || {}
  const ats = application.atsScreening || {}
  const interviewId = application.interviewId?._id || (typeof application.interviewId === 'string' ? application.interviewId : '')
  const canInterview = interviewId || application.status === 'AI Interview Pending'
  return <article className="application-card">
    <div className="application-main">
      <div className="application-brand">{(job.companySnapshot?.name || 'N').slice(0, 1).toUpperCase()}</div>
      <div className="application-title"><div className="application-title-row"><h3>{job.title || 'Job opportunity'}</h3><StatusPill>{application.status}</StatusPill></div><p>{job.companySnapshot?.name || 'Company'} · Applied {formatDate(application.createdAt)}</p></div>
      <Score score={ats.isScreened ? ats.matchScore : null} />
    </div>
    {ats.isScreened ? <div className="ats-details">
      <div className="ats-summary"><span className="eyebrow">YOUR MATCH</span><p>{ats.summary || 'Your application has been reviewed against the role requirements.'}</p></div>
      <div className="ats-skills"><span className="skill-label">Matched skills</span><div className="skill-list">{(ats.matchedSkills || []).length ? ats.matchedSkills.map((skill) => <span className="skill-chip skill-chip-positive" key={skill}>{skill}</span>) : <span className="muted-copy">No matched skills listed</span>}</div></div>
      {!!ats.missingSkills?.length && <div className="ats-skills"><span className="skill-label">Areas to strengthen</span><div className="skill-list">{ats.missingSkills.map((skill) => <span className="skill-chip skill-chip-light" key={skill}>{skill}</span>)}</div></div>}
    </div> : <div className="not-screened">Screen your resume for a tailored view of how your skills align with this role.</div>}
    <div className="application-actions"><span className="application-threshold">Role ATS threshold · {job.aiConfig?.minAtsScoreThreshold ?? 65}%</span><div>
      <button className="button button-secondary button-small" disabled={busy} onClick={onScreen}>{busy ? 'Screening…' : ats.isScreened ? 'Re-run screening' : 'Run ATS screening'}</button>
      {canInterview && <Link className="button button-primary button-small" to={interviewId ? `/interviews/${interviewId}` : `/applications/${application._id}`}>Open AI interview →</Link>}
      {job._id && <Link className="quiet-link" to={`/jobs/${job._id}`}>View role</Link>}
    </div></div>
  </article>
}

function StatCard({ label, value, note }) { return <div className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></div> }
export function Pagination({ page, pages, setPage }) { return pages > 1 ? <div className="pagination"><button className="button button-secondary button-small" disabled={page <= 1} onClick={() => setPage((value) => Math.max(value - 1, 1))}>← Previous</button><span>Page {page} of {pages}</span><button className="button button-secondary button-small" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next →</button></div> : null }

export function ResumeBuilderPage() {
  const { user } = useAuth()
  const [resumes, setResumes] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState(emptyResume(user))
  const [skillsText, setSkillsText] = useState('')
  const [experienceText, setExperienceText] = useState('[]')
  const [projectsText, setProjectsText] = useState('[]')
  const [educationText, setEducationText] = useState('[]')
  const [certificationsText, setCertificationsText] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [targetRole, setTargetRole] = useState('')
  const [jobId, setJobId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selectResume = useCallback((resume) => {
    const defaults = emptyResume(user)
    const value = { ...defaults, ...resume, header: { ...defaults.header, ...resume.header } }
    setSelectedId(resume._id || '')
    setForm(value)
    setSkillsText((value.skills || []).join(', '))
    setExperienceText(JSON.stringify(value.experience || [], null, 2))
    setProjectsText(JSON.stringify(value.projects || [], null, 2))
    setEducationText(JSON.stringify(value.education || [], null, 2))
    setCertificationsText((value.certifications || []).join(', '))
    setAnalysis(null)
  }, [user])

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await get('/resumes')
      setResumes(result.data.resumes || [])
      if (result.data.resumes?.length) selectResume(result.data.resumes[0])
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [selectResume])
  useEffect(() => { void Promise.resolve().then(load) }, [load])
  function newResume() { selectResume(emptyResume(user)); setNotice('New resume draft started.') }
  function update(event) {
    const { name, value } = event.target
    if (name.startsWith('header.')) setForm((current) => ({ ...current, header: { ...current.header, [name.slice(7)]: value } }))
    else setForm((current) => ({ ...current, [name]: value }))
  }
  async function save(event) {
    event.preventDefault()
    setError(''); setNotice('')
    let experience, projects, education
    try {
      experience = JSON.parse(experienceText || '[]')
      projects = JSON.parse(projectsText || '[]')
      education = JSON.parse(educationText || '[]')
      if (![experience, projects, education].every(Array.isArray)) throw new Error('Experience, projects, and education must each be JSON arrays.')
    } catch (reason) { setError(`Please check your section data: ${reason.message}`); return false }
    setSaving(true)
    const payload = { ...form, skills: skillsText.split(',').map((item) => item.trim()).filter(Boolean), experience, projects, education, certifications: certificationsText.split(',').map((item) => item.trim()).filter(Boolean) }
    try {
      const result = selectedId ? await patch(`/resumes/${selectedId}`, payload) : await post('/resumes', payload)
      const saved = result.data.resume
      setResumes((current) => [saved, ...current.filter((item) => item._id !== saved._id)])
      selectResume(saved)
      setNotice('Resume saved successfully.')
      return true
    } catch (reason) { setError(reason.message); return false } finally { setSaving(false) }
  }
  async function deleteSelected() {
    if (!selectedId || !window.confirm('Delete this resume? This cannot be undone.')) return
    try {
      await remove(`/resumes/${selectedId}`)
      const remaining = resumes.filter((item) => item._id !== selectedId)
      setResumes(remaining); selectResume(remaining[0] || emptyResume(user)); setNotice('Resume deleted.')
    } catch (reason) { setError(reason.message) }
  }
  async function analyze() {
    if (!selectedId) { setError('Save this resume before running an analysis.'); return }
    setError('')
    try {
      const saved = await save({ preventDefault() {} })
      if (!saved) return
      const result = await post(`/resumes/${selectedId}/analyze`, { targetRole: targetRole || form.targetRole, ...(jobId ? { jobId } : {}) })
      setAnalysis(result.data); setNotice('Your ATS readiness analysis is ready.')
      const refresh = await get('/resumes')
      setResumes(refresh.data.resumes || [])
    } catch (reason) { setError(reason.message) }
  }

  const previewSkills = useMemo(() => skillsText.split(',').map((skill) => skill.trim()).filter(Boolean), [skillsText])
  if (loading) return <div className="container"><Loading label="Loading your resumes" /></div>
  return <div className="container">
    <PageHeading eyebrow="CANDIDATE STUDIO" title="Resume builder" description="Build a clear, ATS-friendly resume that helps your experience speak for itself." action={<button className="button button-primary" onClick={newResume}>＋ New resume</button>} />
    {error && <Notice>{error}</Notice>}{notice && <Notice type="success" onClose={() => setNotice('')}>{notice}</Notice>}
    <div className="resume-workspace">
      <section className="resume-editor">
        <div className="resume-select-row"><label>Selected resume<select value={selectedId} onChange={(event) => selectResume(resumes.find((item) => item._id === event.target.value) || emptyResume(user))}><option value="">New resume draft</option>{resumes.map((resume) => <option key={resume._id} value={resume._id}>{resume.title}</option>)}</select></label>{selectedId && <button className="text-button text-danger" onClick={deleteSelected}>Delete</button>}</div>
        <form className="form-stack" onSubmit={save}>
          <FormSection title="Resume details"><div className="form-grid"><label>Resume title<input name="title" required value={form.title} onChange={update} /></label><label>Target role<input name="targetRole" value={form.targetRole} onChange={update} placeholder="Product Designer" /></label></div><label>Template<select name="templateName" value={form.templateName} onChange={update}>{['Classic ATS Single-Column', 'Modern Minimal ATS', 'Technical Clean ATS'].map((template) => <option key={template}>{template}</option>)}</select></label></FormSection>
          <FormSection title="Contact information"><div className="form-grid"><label>Full name<input name="header.fullName" required value={form.header.fullName} onChange={update} /></label><label>Email<input name="header.email" required type="email" value={form.header.email} onChange={update} /></label><label>Phone<input name="header.phoneNumber" value={form.header.phoneNumber} onChange={update} /></label><label>Location<input name="header.location" value={form.header.location} onChange={update} /></label><label>LinkedIn URL<input name="header.linkedinUrl" value={form.header.linkedinUrl} onChange={update} /></label><label>GitHub URL<input name="header.githubUrl" value={form.header.githubUrl} onChange={update} /></label><label>Portfolio URL<input name="header.portfolioUrl" value={form.header.portfolioUrl} onChange={update} /></label></div></FormSection>
          <FormSection title="Professional summary"><label className="sr-only">Professional summary<textarea name="summary" rows="4" value={form.summary} onChange={update} placeholder="A concise introduction to your experience and strengths…" /></label><label>Skills <span className="field-hint">Separate each skill with a comma</span><input value={skillsText} onChange={(event) => setSkillsText(event.target.value)} placeholder="React, Product strategy, Research" /></label></FormSection>
          <JsonSection title="Experience" description="Each item: roleTitle, companyName, location, fromDate, toDate, isCurrent, bulletPoints." value={experienceText} onChange={setExperienceText} placeholder={'[{"roleTitle":"Designer","companyName":"Studio","fromDate":"2022-01-01","isCurrent":true,"bulletPoints":["Improved onboarding"]}]'} />
          <JsonSection title="Projects" description="Each item: title, link, techStack, bulletPoints." value={projectsText} onChange={setProjectsText} />
          <JsonSection title="Education" description="Each item: institutionName, degree, fieldOfStudy, graduationYear, scoreOrGpa." value={educationText} onChange={setEducationText} />
          <FormSection title="Certifications"><label>Certifications <span className="field-hint">Separate each item with a comma</span><input value={certificationsText} onChange={(event) => setCertificationsText(event.target.value)} placeholder="AWS Certified Developer, ..." /></label></FormSection>
          <div className="form-actions"><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : selectedId ? 'Save changes' : 'Create resume'}</button></div>
        </form>
        {selectedId && <div className="analysis-box"><div><span className="eyebrow">AI CAREER INSIGHTS</span><h3>Run skill gap & ATS analysis</h3><p>Get a readiness score and practical suggestions to sharpen your fit.</p></div><div className="form-grid"><label>Target role<input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} placeholder={form.targetRole || 'Software Engineer'} /></label><label>Target job ID <span className="optional">Optional</span><input value={jobId} onChange={(event) => setJobId(event.target.value)} placeholder="Paste a job ID" /></label></div><button className="button button-secondary" onClick={analyze}>✳ Analyze resume</button>
          {analysis && <div className="analysis-result"><div className="analysis-score"><span>ATS readiness</span><strong>{analysis.atsReadinessScore}%</strong></div><div className="suggestion-list">{analysis.skillSuggestions?.length ? analysis.skillSuggestions.map((suggestion) => <div className="suggestion" key={`${suggestion.skill}-${suggestion.priority}`}><div><b>{suggestion.skill}</b><span className={`priority priority-${suggestion.priority?.toLowerCase()}`}>{suggestion.priority} priority</span></div><p>{suggestion.reason}</p><small>{suggestion.suggestedLearningFocus}</small></div>) : <p>Your resume is looking well aligned for this role.</p>}</div></div>}
        </div>}
      </section>
      <aside className="resume-preview-wrap"><div className="preview-label"><span>LIVE PREVIEW</span><span className="preview-dot">Updates as you type</span></div><ResumePreview form={form} skills={previewSkills} /></aside>
    </div>
  </div>
}

function FormSection({ title, children }) { return <section className="editor-section"><h3>{title}</h3>{children}</section> }
function JsonSection({ title, description, value, onChange, placeholder = '[]' }) { return <FormSection title={title}><p className="field-hint json-help">{description}</p><label className="sr-only">{title} data<textarea rows="5" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label></FormSection> }
function ResumePreview({ form, skills }) {
  return <article className="resume-paper"><header><h2>{form.header.fullName || 'Your name'}</h2><p>{[form.header.email, form.header.phoneNumber, form.header.location].filter(Boolean).join(' · ') || 'Email · Phone · Location'}</p><div className="preview-links">{[form.header.linkedinUrl, form.header.githubUrl, form.header.portfolioUrl].filter(Boolean).join('  ·  ')}</div></header>
    {form.summary && <PreviewSection title="Professional Summary"><p>{form.summary}</p></PreviewSection>}
    {skills.length > 0 && <PreviewSection title="Skills"><p>{skills.join('  ·  ')}</p></PreviewSection>}
    {form.experience?.length > 0 && <PreviewSection title="Experience">{form.experience.map((entry, index) => <div className="preview-entry" key={index}><b>{entry.roleTitle || 'Role'}{entry.companyName && ` · ${entry.companyName}`}</b><small>{entry.fromDate || ''}{entry.toDate && ` – ${entry.toDate}`}</small>{(entry.bulletPoints || []).map((item, i) => <p key={i}>• {item}</p>)}</div>)}</PreviewSection>}
    {form.projects?.length > 0 && <PreviewSection title="Projects">{form.projects.map((entry, index) => <div className="preview-entry" key={index}><b>{entry.title}</b><p>{(entry.bulletPoints || []).join(' · ')}</p></div>)}</PreviewSection>}
    {form.education?.length > 0 && <PreviewSection title="Education">{form.education.map((entry, index) => <div className="preview-entry" key={index}><b>{entry.degree} {entry.fieldOfStudy}</b><p>{entry.institutionName} · {entry.graduationYear}</p></div>)}</PreviewSection>}
    {form.certifications?.length > 0 && <PreviewSection title="Certifications"><p>{form.certifications.join('  ·  ')}</p></PreviewSection>}
    {!form.summary && !skills.length && !form.experience?.length && !form.projects?.length && !form.education?.length && <div className="preview-empty">Your professional story will appear here as you fill it in.</div>}
  </article>
}
function PreviewSection({ title, children }) { return <section className="preview-section"><h3>{title}</h3>{children}</section> }
