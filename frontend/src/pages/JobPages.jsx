import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState, Loading, Modal, Notice, PageError, StatusPill } from '../components/UI'
import { moneyRange } from '../utils/format'
import { useAuth } from '../context/useAuth'
import { get, post } from '../services/api'

const WORK_MODES = ['Remote', 'Hybrid', 'On-Site']
const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Internship', 'Contract']
const EXPERIENCE_LEVELS = ['Fresher / Entry Level', 'Mid Level', 'Senior', 'Lead']

export function JobBoardPage() {
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState({
    search: params.get('search') || '',
    workMode: params.get('workMode') || '',
    employmentType: params.get('employmentType') || '',
    experienceLevel: params.get('experienceLevel') || '',
    skill: params.get('skill') || '',
  })
  const [jobs, setJobs] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(Number(params.get('page')) || 1)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const query = new URLSearchParams({ page: String(page), limit: '9' })
    Object.entries(filters).forEach(([key, value]) => value && query.set(key, value))
    setParams(query, { replace: true })
    try {
      const result = await get(`/jobs?${query}`)
      setJobs(result.data.jobs || [])
      setPagination(result.data.pagination || { page: 1, totalPages: 1 })
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [filters, page, setParams])
  useEffect(() => { void Promise.resolve().then(load) }, [load])

  const changeFilter = (event) => {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    setPage(1)
  }
  return <div className="container">
    <section className="board-hero">
      <div className="hero-copy"><span className="eyebrow eyebrow-light">THE NEXT STEP STARTS HERE</span><h1>Find work that<br /><em>fits your life.</em></h1><p>Good work isn’t just a job title. Discover teams and opportunities built for your next chapter.</p><div className="hero-proof"><span className="proof-star">✦</span> Thoughtful roles, real possibility</div></div>
      <div className="hero-art" aria-hidden="true"><div className="hero-card hero-card-main"><div className="hero-card-logo">✳</div><div className="hero-card-lines"><b /><i /><i /></div><div className="hero-card-tag">Good work, ahead</div></div><div className="hero-card hero-card-float">↗<span>New possibilities</span></div><div className="hero-ring" /></div>
    </section>
    <div className="board-intro"><div><span className="eyebrow">CURATED OPPORTUNITIES</span><h2>Explore open roles</h2></div><span className="muted-copy">Find the right role, at the right moment.</span></div>
    <section className="filter-panel">
      <label className="search-field"><span>⌕</span><input aria-label="Search jobs" name="search" value={filters.search} onChange={changeFilter} placeholder="Role, company, or keyword" /></label>
      <label><span className="sr-only">Work mode</span><select name="workMode" value={filters.workMode} onChange={changeFilter}><option value="">All work modes</option>{WORK_MODES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><span className="sr-only">Employment type</span><select name="employmentType" value={filters.employmentType} onChange={changeFilter}><option value="">All job types</option>{EMPLOYMENT_TYPES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><span className="sr-only">Experience level</span><select name="experienceLevel" value={filters.experienceLevel} onChange={changeFilter}><option value="">Any experience</option>{EXPERIENCE_LEVELS.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><span className="sr-only">Skill</span><input name="skill" value={filters.skill} onChange={changeFilter} placeholder="Filter by skill" /></label>
    </section>
    <div className="results-meta"><span>{pagination.total ?? jobs.length} roles to explore</span><span>Page {pagination.page || page} of {pagination.totalPages || 1}</span></div>
    {loading ? <Loading label="Finding your next opportunity" /> : error ? <PageError error={error} retry={load} /> : jobs.length === 0 ? <EmptyState title="No roles match just yet">Try a different search or clear a filter to see more opportunities.</EmptyState> : <>
      <div className="job-grid">{jobs.map((job) => <JobCard key={job._id} job={job} />)}</div>
      <div className="pagination"><button className="button button-secondary button-small" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>← Previous</button><span>{page} / {pagination.totalPages || 1}</span><button className="button button-secondary button-small" disabled={page >= (pagination.totalPages || 1)} onClick={() => setPage((value) => value + 1)}>Next →</button></div>
    </>}
  </div>
}

function JobCard({ job }) {
  const company = job.companySnapshot?.name || job.postedBy?.company?.name || 'Hiring company'
  return <Link to={`/jobs/${job._id}`} className="job-card">
    <div className="job-card-top"><div className="company-monogram">{company.slice(0, 1).toUpperCase()}</div><span className="job-date">{job.createdAt ? new Date(job.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : 'Recently'}</span></div>
    <h3>{job.title}</h3><div className="company-name">{company}{job.postedBy?.isVerified && <span className="verified-mark" title="Verified recruiter">✓</span>}</div>
    <div className="job-tags"><span>{job.workMode}</span><span>{job.employmentType}</span><span>{job.experienceLevel}</span></div>
    <p className="job-description">{job.description}</p>
    <div className="job-card-bottom"><span className="salary-label">{moneyRange(job.salary)}</span><span className="text-link">View role <b>↗</b></span></div>
  </Link>
}

export function JobDetailPage() {
  const { id } = useParams()
  const { isAuthenticated, role } = useAuth()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [applyOpen, setApplyOpen] = useState(false)
  const [sourceType, setSourceType] = useState('ats-builder')
  const [resumeId, setResumeId] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [coverNote, setCoverNote] = useState('')
  const [notice, setNotice] = useState({ type: '', text: '' })
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await get(`/jobs/${id}`)
      setJob(result.data.job)
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [id])
  useEffect(() => { void Promise.resolve().then(load) }, [load])

  const openApplication = async () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: { pathname: `/jobs/${id}` } } }); return }
    if (role !== 'candidate') return
    try {
      const result = await get('/resumes')
      setResumes(result.data.resumes || [])
      setResumeId(result.data.resumes?.[0]?._id || '')
      setApplyOpen(true)
      setNotice({ type: '', text: '' })
    } catch (reason) { setNotice({ type: 'error', text: reason.message }) }
  }
  const submitApplication = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    try {
      const body = sourceType === 'ats-builder'
        ? { jobId: id, sourceType, resumeId, coverNote }
        : { jobId: id, sourceType, fileUrl, fileName, coverNote }
      await post('/applications', body)
      setApplyOpen(false)
      setNotice({ type: 'success', text: 'Your application is in. You can follow its progress from My applications.' })
    } catch (reason) { setNotice({ type: 'error', text: reason.message }) } finally { setSubmitting(false) }
  }

  if (loading) return <div className="container"><Loading label="Loading role" /></div>
  if (error || !job) return <div className="container"><PageError error={error || 'This role could not be found.'} retry={load} /></div>
  const company = job.companySnapshot?.name || job.postedBy?.company?.name || 'Hiring company'
  const location = job.location?.city || job.location?.country ? [job.location.city, job.location.country].filter(Boolean).join(', ') : job.companySnapshot?.location
  return <div className="container detail-container">
    <Link className="back-link" to="/jobs">← Back to opportunities</Link>
    {notice.text && <Notice type={notice.type} onClose={() => setNotice({ type: '', text: '' })}>{notice.text}</Notice>}
    <section className="detail-hero card">
      <div className="company-monogram company-monogram-large">{company.slice(0, 1).toUpperCase()}</div>
      <div className="detail-title"><div className="eyebrow">{company}{job.postedBy?.isVerified && <span className="verified-mark">✓ Verified</span>}</div><h1>{job.title}</h1><p>{[location, job.workMode, job.employmentType].filter(Boolean).join(' · ')}</p><div className="detail-tags"><StatusPill>{job.status}</StatusPill><span>{job.experienceLevel}</span><span>{job.createdAt ? `Posted ${new Date(job.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}` : ''}</span></div></div>
      {role === 'candidate' && <button className="button button-primary" disabled={job.status !== 'Open'} onClick={openApplication}>{job.status === 'Open' ? 'Apply for this role' : 'Applications closed'} <span>→</span></button>}
    </section>
    <div className="detail-layout"><article className="detail-main">
      <section className="content-card"><h2>About the role</h2><p className="preserve-lines">{job.description}</p></section>
      {job.requiredSkills?.length > 0 && <section className="content-card"><h2>What you’ll bring</h2><div className="skill-list">{job.requiredSkills.map((skill) => <span className="skill-chip" key={skill}>{skill}</span>)}</div>{job.preferredSkills?.length > 0 && <><h3 className="subsection-title">Nice to have</h3><div className="skill-list">{job.preferredSkills.map((skill) => <span className="skill-chip skill-chip-light" key={skill}>{skill}</span>)}</div></>}</section>}
    </article><aside className="detail-sidebar">
      <section className="content-card"><h3>Role overview</h3><DetailFact label="Compensation" value={moneyRange(job.salary)} /><DetailFact label="Work arrangement" value={`${job.workMode}${location ? ` · ${location}` : ''}`} /><DetailFact label="Employment" value={job.employmentType} /><DetailFact label="Experience" value={job.experienceLevel} /></section>
      <section className="content-card ai-card"><div className="ai-icon">✳</div><h3>Skills-first hiring</h3><p>Applications are reviewed against role requirements for a consistent, skills-focused process.</p><div className="ai-fact"><span>ATS consideration threshold</span><b>{job.aiConfig?.minAtsScoreThreshold ?? 65}%</b></div><div className="ai-fact"><span>AI interview</span><b>{job.aiConfig?.aiInterviewEnabled ? 'Included' : 'Not enabled'}</b></div></section>
      {job.postedBy && <section className="content-card company-card"><h3>About {company}</h3><p>{job.postedBy.company?.about || 'A team looking for thoughtful people to do meaningful work.'}</p>{job.postedBy.designation && <span className="company-contact">{job.postedBy.designation} · Hiring team</span>}</section>}
    </aside></div>
    {applyOpen && <Modal title="Apply for this role" onClose={() => setApplyOpen(false)}><form className="form-stack modal-form" onSubmit={submitApplication}>
      <p className="modal-intro">Choose the resume you’d like to share with {company}.</p>
      <div className="source-options"><button type="button" className={sourceType === 'ats-builder' ? 'source-option selected' : 'source-option'} onClick={() => setSourceType('ats-builder')}><b>Use a Northstar resume</b><span>ATS-friendly and ready to share</span></button><button type="button" className={sourceType === 'uploaded' ? 'source-option selected' : 'source-option'} onClick={() => setSourceType('uploaded')}><b>Use an existing resume</b><span>Share a secure file URL</span></button></div>
      {sourceType === 'ats-builder' ? resumes.length ? <label>Select a resume<select required value={resumeId} onChange={(event) => setResumeId(event.target.value)}>{resumes.map((resume) => <option key={resume._id} value={resume._id}>{resume.title} · {resume.targetRole || 'General'}</option>)}</select></label> : <div className="inline-empty">No resumes yet. <Link to="/resume-builder" onClick={() => setApplyOpen(false)}>Create one in Resume builder</Link>.</div> : <><label>Resume URL<input type="url" required value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} placeholder="https://…" /></label><label>File name<input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="Alex-Morgan-Resume.pdf" /></label></>}
      <label>Cover note <span className="optional">Optional</span><textarea rows="4" maxLength="1500" value={coverNote} onChange={(event) => setCoverNote(event.target.value)} placeholder="A short note to the hiring team…" /></label>
      <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setApplyOpen(false)}>Cancel</button><button className="button button-primary" disabled={submitting || (sourceType === 'ats-builder' && !resumeId)}>{submitting ? 'Submitting…' : 'Submit application'}</button></div>
    </form></Modal>}
  </div>
}

function DetailFact({ label, value }) { return <div className="detail-fact"><span>{label}</span><strong>{value || '—'}</strong></div> }
