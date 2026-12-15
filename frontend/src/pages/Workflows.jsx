import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EmptyState, Loading, Modal, Notice, PageError, PageHeading, Score, StatusPill } from '../components/UI'
import { get, patch, post } from '../services/api'
import { formatDate } from '../utils/format'
import { Pagination } from './CandidatePages'

const PIPELINE_STATUSES = ['Applied', 'ATS Screened', 'AI Interview Pending', 'AI Interview Completed', 'Shortlisted', 'Rejected', 'Hired']

export function InterviewRedirectPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  useEffect(() => {
    get(`/applications/${id}`)
      .then((result) => {
        const interviewId = result.data.application?.interviewId?._id || result.data.application?.interviewId
        if (interviewId) navigate(`/interviews/${interviewId}`, { replace: true })
        else setError('This application does not have an interview session yet. Ask the hiring team to schedule one.')
      })
      .catch((reason) => setError(reason.message))
  }, [id, navigate])
  return <div className="container"><PageError error={error || 'Finding your interview session…'} /></div>
}

export function InterviewPage() {
  const { id } = useParams()
  const [interview, setInterview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [questionCount, setQuestionCount] = useState(5)
  const [answers, setAnswers] = useState([])
  const [seconds, setSeconds] = useState(0)
  const [timing, setTiming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await get(`/interviews/${id}`)
      setInterview(result.data.interview)
      setAnswers((result.data.interview.questions || []).map((question) => ({ answerText: question.candidateAnswer || '', timeTakenSeconds: question.timeTakenSeconds || 0 })))
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [id])
  useEffect(() => { void Promise.resolve().then(load) }, [load])
  useEffect(() => {
    if (!timing) return undefined
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [timing])
  const generate = async () => {
    setBusy(true); setError('')
    try { const result = await post(`/interviews/${id}/generate-questions`, { questionCount }); setInterview(result.data.interview); setAnswers(result.data.interview.questions.map(() => ({ answerText: '', timeTakenSeconds: 0 }))); setNotice('Your interview questions are ready.') }
    catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  const submitAnswers = async () => {
    const questions = interview?.questions || []
    if (answers.some((answer) => !answer.answerText.trim())) { setError('Please answer every question before submitting for evaluation.'); return }
    setBusy(true); setError('')
    try {
      const result = await post(`/interviews/${id}/evaluate`, { answers: answers.map((answer, questionIndex) => ({ questionIndex, answerText: answer.answerText, timeTakenSeconds: answer.timeTakenSeconds })) })
      setInterview(result.data.interview); setNotice('Your answers have been evaluated.')
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
    void questions
  }
  const updateAnswer = (index, value) => setAnswers((current) => current.map((answer, i) => i === index ? { ...answer, answerText: value, timeTakenSeconds: timing ? seconds : answer.timeTakenSeconds } : answer))
  const formatTime = (value) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`

  if (loading) return <div className="container"><Loading label="Preparing your interview" /></div>
  if (error && !interview) return <div className="container"><PageError error={error} retry={load} /></div>
  const questions = interview?.questions || []
  const evaluation = interview?.evaluation
  return <div className="container interview-container">
    <Link className="back-link" to="/my-applications">← Back to applications</Link>
    <PageHeading eyebrow="NORTHSTAR INTERVIEW STUDIO" title={interview.jobId?.title || 'AI interview'} description={`${interview.candidateId?.fullName || 'Your interview'} · ${interview.jobId?.workMode || 'Interview workspace'}`} action={<StatusPill>{interview.status}</StatusPill>} />
    {notice && <Notice type="success" onClose={() => setNotice('')}>{notice}</Notice>}{error && <Notice>{error}</Notice>}
    {!questions.length ? <section className="content-card generate-card"><div className="ai-icon">✳</div><div><h2>Get interview-ready</h2><p>Generate a set of role-specific questions to help you show your strengths. Your answers are evaluated against clear, consistent criteria.</p></div><div className="generate-controls"><label>Question count<select value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))}>{[3, 4, 5, 6, 7, 8, 9, 10].map((number) => <option key={number}>{number}</option>)}</select></label><button className="button button-primary" disabled={busy} onClick={generate}>{busy ? 'Preparing questions…' : 'Generate questions →'}</button></div></section> : <>
      {evaluation && <EvaluationSummary evaluation={evaluation} />}
      <div className="interview-progress"><div><strong>{questions.length} questions</strong><span>Take your time. You can save your answers before submitting.</span></div>{!evaluation && <div className="timer-control"><span className="timer">{formatTime(seconds)}</span><button className={timing ? 'button button-secondary button-small timer-running' : 'button button-secondary button-small'} onClick={() => setTiming(!timing)}>{timing ? 'Pause timer' : 'Start timer'}</button></div>}</div>
      <div className="question-list">{questions.map((question, index) => <article className="question-card" key={`${index}-${question.questionText}`}><div className="question-header"><span className="question-number">0{index + 1}</span><div><div className="question-tags"><span>{question.category}</span><span>{question.difficulty}</span></div><h3>{question.questionText}</h3></div>{question.score != null && <span className="question-score">{question.score}/10</span>}</div>
        {evaluation ? <div className="evaluation-feedback"><span className="eyebrow">AI FEEDBACK</span><p>{question.aiFeedback || 'Response reviewed.'}</p>{question.expectedKeyPoints?.length > 0 && <div className="expected-points"><span>Key points considered</span><ul>{question.expectedKeyPoints.map((point) => <li key={point}>{point}</li>)}</ul></div>}</div> : <><label className="sr-only" htmlFor={`answer-${index}`}>Your answer</label><textarea id={`answer-${index}`} rows="6" value={answers[index]?.answerText || ''} onChange={(event) => updateAnswer(index, event.target.value)} placeholder="Outline your approach and share a specific example…" /><div className="answer-meta"><span>{(answers[index]?.answerText || '').trim().split(/\s+/).filter(Boolean).length} words</span><span>{answers[index]?.timeTakenSeconds ? `${answers[index].timeTakenSeconds}s recorded` : 'Not timed'}</span></div></>}
      </article>)}</div>
      {!evaluation && <div className="interview-submit"><p>Your answers will be reviewed individually and summarized for the hiring team.</p><button className="button button-primary" disabled={busy} onClick={submitAnswers}>{busy ? 'Evaluating answers…' : 'Submit for evaluation →'}</button></div>}
    </>}
  </div>
}

function EvaluationSummary({ evaluation }) {
  return <section className="evaluation-summary"><div className="evaluation-score"><span>Overall score</span><strong>{evaluation.overallScore ?? '—'}<small>/100</small></strong></div><div className="evaluation-content"><span className="eyebrow">INTERVIEW OUTCOME</span><div className="evaluation-title"><h2>{evaluation.recommendation || 'Evaluation complete'}</h2><p>{evaluation.executiveSummary}</p></div><div className="evaluation-columns"><div><h3>Strengths</h3><ul>{(evaluation.strengths || []).map((item) => <li key={item}>{item}</li>)}</ul></div><div><h3>Areas to improve</h3><ul>{(evaluation.areasToImprove || []).map((item) => <li key={item}>{item}</li>)}</ul></div></div></div></section>
}

const emptyJob = {
  title: '', description: '', employmentType: 'Full-Time', workMode: 'Hybrid', experienceLevel: 'Fresher / Entry Level',
  location: { city: '', country: '' }, salary: { min: '', max: '', currency: 'INR', payPeriod: 'Yearly', isDisclosed: true },
  requiredSkills: [], preferredSkills: [], aiConfig: { minAtsScoreThreshold: 65, aiInterviewEnabled: false },
}

export function RecruiterDashboardPage() {
  const [jobs, setJobs] = useState([])
  const [summary, setSummary] = useState({ Open: 0, Paused: 0, Closed: 0 })
  const [applicants, setApplicants] = useState(null)
  const [selectedJob, setSelectedJob] = useState('')
  const [jobForm, setJobForm] = useState(emptyJob)
  const [jobModal, setJobModal] = useState(false)
  const [editingJob, setEditingJob] = useState('')
  const [filters, setFilters] = useState({ status: '', search: '' })
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [applicantBusy, setApplicantBusy] = useState('')
  const [applicantFilters, setApplicantFilters] = useState({ status: '', screenedOnly: false, minScore: '' })
  const [applicantPage, setApplicantPage] = useState(1)
  const [applicantData, setApplicantData] = useState(null)

  const loadJobs = useCallback(async () => {
    setLoading(true); setError('')
    const query = new URLSearchParams({ page: String(page), limit: '10' })
    if (filters.status) query.set('status', filters.status)
    if (filters.search) query.set('search', filters.search)
    try {
      const result = await get(`/jobs/my-jobs?${query}`)
      setJobs(result.data.jobs || [])
      setSummary(result.data.statusSummary || { Open: 0, Paused: 0, Closed: 0 })
      setPagination(result.data.pagination || { totalPages: 1 })
      if (selectedJob && !result.data.jobs.some((job) => job._id === selectedJob)) { setSelectedJob(''); setApplicants(null) }
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [filters, page, selectedJob])
  useEffect(() => { void Promise.resolve().then(loadJobs) }, [loadJobs])

  const loadApplicants = useCallback(async () => {
    if (!selectedJob) return
    const query = new URLSearchParams({ page: String(applicantPage), limit: '20', sortBy: 'highestScore' })
    if (applicantFilters.status) query.set('status', applicantFilters.status)
    if (applicantFilters.screenedOnly) query.set('screenedOnly', 'true')
    if (applicantFilters.minScore) query.set('minScore', applicantFilters.minScore)
    try {
      const result = await get(`/applications/job/${selectedJob}?${query}`)
      setApplicantData(result.data); setApplicants(result.data.applicants || [])
    } catch (reason) { setError(reason.message) }
  }, [selectedJob, applicantFilters, applicantPage])
  useEffect(() => { void Promise.resolve().then(loadApplicants) }, [loadApplicants])

  const startCreate = () => { setEditingJob(''); setJobForm({ ...emptyJob, location: { ...emptyJob.location }, salary: { ...emptyJob.salary }, aiConfig: { ...emptyJob.aiConfig } }); setJobModal(true) }
  const startEdit = (job) => {
    setEditingJob(job._id)
    setJobForm({ ...emptyJob, ...job, location: { ...emptyJob.location, ...job.location }, salary: { ...emptyJob.salary, ...job.salary }, aiConfig: { ...emptyJob.aiConfig, ...job.aiConfig }, requiredSkills: job.requiredSkills || [], preferredSkills: job.preferredSkills || [] })
    setJobModal(true)
  }
  const updateJobField = (event) => {
    const { name, value, checked, type } = event.target
    if (name.startsWith('location.') || name.startsWith('salary.') || name.startsWith('aiConfig.')) {
      const [group, field] = name.split('.')
      setJobForm((current) => ({ ...current, [group]: { ...current[group], [field]: type === 'checkbox' ? checked : value } }))
    } else setJobForm((current) => ({ ...current, [name]: value }))
  }
  const saveJob = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    const payload = {
      ...jobForm,
      salary: { ...jobForm.salary, min: jobForm.salary.min === '' ? null : Number(jobForm.salary.min), max: jobForm.salary.max === '' ? null : Number(jobForm.salary.max) },
      requiredSkills: typeof jobForm.requiredSkills === 'string' ? jobForm.requiredSkills.split(',').map((skill) => skill.trim()).filter(Boolean) : jobForm.requiredSkills,
      preferredSkills: typeof jobForm.preferredSkills === 'string' ? jobForm.preferredSkills.split(',').map((skill) => skill.trim()).filter(Boolean) : jobForm.preferredSkills,
      aiConfig: { ...jobForm.aiConfig, minAtsScoreThreshold: Number(jobForm.aiConfig.minAtsScoreThreshold) },
    }
    try {
      if (editingJob) await patch(`/jobs/${editingJob}`, payload)
      else await post('/jobs', payload)
      setJobModal(false); setNotice(editingJob ? 'Role updated.' : 'Your new role is live.'); await loadJobs()
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  const closeJob = async (job) => {
    if (!window.confirm(`Close applications for “${job.title}”?`)) return
    try { await patch(`/jobs/${job._id}/close`, {}); setNotice('Applications closed.'); await loadJobs() }
    catch (reason) { setError(reason.message) }
  }
  const runBatchScreen = async (job) => {
    setApplicantBusy('screen')
    try { const result = await post(`/ats/screen-job/${job._id}?reScreen=false`, {}); setNotice(`Screening complete. ${result.data.screenedCount} applications reviewed.`); await loadApplicants() }
    catch (reason) { setError(reason.message) } finally { setApplicantBusy('') }
  }
  const updateStatus = async (application, status) => {
    setApplicantBusy(application._id)
    try { await patch(`/applications/${application._id}/status`, { status }); setNotice('Application status updated.'); await loadApplicants(); await loadJobs() }
    catch (reason) { setError(reason.message) } finally { setApplicantBusy('') }
  }
  const selectJob = (id) => { setSelectedJob(id); setApplicantPage(1); setApplicantData(null); setApplicants(null) }
  const setArrayField = (name, value) => setJobForm((current) => ({ ...current, [name]: value }))

  return <div className="container recruiter-container">
    <PageHeading eyebrow="RECRUITER WORKSPACE" title="Hiring dashboard" description="Create roles, review applicants, and keep your hiring pipeline moving." action={<button className="button button-primary" onClick={startCreate}>＋ Post a role</button>} />
    {error && <Notice>{error}</Notice>}{notice && <Notice type="success" onClose={() => setNotice('')}>{notice}</Notice>}
    <div className="stats-grid recruiter-stats"><Stat label="Open roles" value={summary.Open || 0} tone="green" /><Stat label="Paused" value={summary.Paused || 0} tone="amber" /><Stat label="Closed" value={summary.Closed || 0} tone="muted" /><Stat label="Total roles" value={summary.totalAllStatuses || 0} tone="purple" /></div>
    <div className="recruiter-layout">
      <section className="recruiter-jobs">
        <div className="section-heading"><div><span className="eyebrow">YOUR OPENINGS</span><h2>Manage roles</h2></div></div>
        <div className="job-manage-filters"><input aria-label="Search your jobs" placeholder="Search roles…" value={filters.search} onChange={(event) => { setFilters({ ...filters, search: event.target.value }); setPage(1) }} /><select aria-label="Filter by status" value={filters.status} onChange={(event) => { setFilters({ ...filters, status: event.target.value }); setPage(1) }}><option value="">All statuses</option>{['Open', 'Paused', 'Closed'].map((status) => <option key={status}>{status}</option>)}</select></div>
        {loading ? <Loading label="Loading your roles" /> : error && !jobs.length ? <PageError error={error} retry={loadJobs} /> : jobs.length === 0 ? <EmptyState title="Your first role starts here">Create a clear, compelling opening to meet your next great hire.<button className="button button-primary button-small" onClick={startCreate}>Post a role</button></EmptyState> : <>
          <div className="managed-job-list">{jobs.map((job) => <article className={selectedJob === job._id ? 'managed-job selected' : 'managed-job'} key={job._id} onClick={() => selectJob(job._id)}>
            <div className="managed-job-title"><div><h3>{job.title}</h3><span>{[job.location?.city, job.workMode, job.employmentType].filter(Boolean).join(' · ')}</span></div><StatusPill>{job.status}</StatusPill></div>
            <div className="managed-job-bottom"><span>◉ {job.applicantsCount || 0} applicants</span><span>Posted {formatDate(job.createdAt)}</span></div>
            <div className="managed-job-actions"><button className="text-button" onClick={(event) => { event.stopPropagation(); startEdit(job) }}>Edit role</button>{job.status !== 'Closed' && <button className="text-button text-danger" onClick={(event) => { event.stopPropagation(); closeJob(job) }}>Close applications</button>}<button className="text-button" onClick={(event) => { event.stopPropagation(); selectJob(job._id) }}>View applicants →</button></div>
          </article>)}</div>
          <Pagination page={page} pages={pagination.totalPages || 1} setPage={setPage} />
        </>}
      </section>
      <section className="applicant-panel">
        {!selectedJob ? <div className="applicant-placeholder"><span>◎</span><h3>Select a role</h3><p>Choose an opening to review applicants and manage their progress.</p></div> : <div className="applicants-content">
          <div className="section-heading"><div><span className="eyebrow">CANDIDATE PIPELINE</span><h2>{applicantData?.job?.title || jobs.find((job) => job._id === selectedJob)?.title || 'Applicants'}</h2><p>{applicantData?.pagination?.total || 0} candidates · ATS threshold {applicantData?.job?.minAtsScoreThreshold ?? 65}%</p></div><button className="button button-secondary button-small" disabled={applicantBusy === 'screen'} onClick={() => runBatchScreen(jobs.find((job) => job._id === selectedJob) || { _id: selectedJob })}>{applicantBusy === 'screen' ? 'Screening…' : '✳ Screen applicants'}</button></div>
          <div className="pipeline-counts">{Object.entries(applicantData?.statusCounts || {}).slice(0, 5).map(([status, count]) => <span key={status}>{status} <b>{count}</b></span>)}</div>
          <div className="applicant-filters"><select aria-label="Applicant status" value={applicantFilters.status} onChange={(event) => { setApplicantFilters({ ...applicantFilters, status: event.target.value }); setApplicantPage(1) }}><option value="">All pipeline stages</option>{PIPELINE_STATUSES.map((status) => <option key={status}>{status}</option>)}</select><label className="check-label"><input type="checkbox" checked={applicantFilters.screenedOnly} onChange={(event) => { setApplicantFilters({ ...applicantFilters, screenedOnly: event.target.checked }); setApplicantPage(1) }} /> Screened</label><input aria-label="Minimum applicant ATS score" type="number" min="0" max="100" placeholder="Min score" value={applicantFilters.minScore} onChange={(event) => { setApplicantFilters({ ...applicantFilters, minScore: event.target.value }); setApplicantPage(1) }} /></div>
          {!applicants ? <Loading label="Loading applicants" /> : applicants.length === 0 ? <EmptyState title="No applicants yet">Applications for this role will appear here.</EmptyState> : <div className="applicant-list">{applicants.map((application) => <ApplicantCard key={application._id} application={application} busy={applicantBusy === application._id} onStatus={updateStatus} />)}</div>}
          {applicantData?.pagination && <Pagination page={applicantPage} pages={applicantData.pagination.totalPages || 1} setPage={setApplicantPage} />}
        </div>}
      </section>
    </div>
    {jobModal && <Modal title={editingJob ? 'Edit role' : 'Create a role'} onClose={() => setJobModal(false)} size="modal-large"><form className="form-stack modal-form job-form" onSubmit={saveJob}>
      <div className="form-grid"><label>Job title<input required name="title" value={jobForm.title} onChange={updateJobField} placeholder="Senior Product Designer" /></label><label>Employment type<select name="employmentType" value={jobForm.employmentType} onChange={updateJobField}>{['Full-Time', 'Part-Time', 'Internship', 'Contract'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Work mode<select name="workMode" value={jobForm.workMode} onChange={updateJobField}>{['Remote', 'Hybrid', 'On-Site'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Experience level<select name="experienceLevel" value={jobForm.experienceLevel} onChange={updateJobField}>{['Fresher / Entry Level', 'Mid Level', 'Senior', 'Lead'].map((value) => <option key={value}>{value}</option>)}</select></label><label>City<input name="location.city" value={jobForm.location.city} onChange={updateJobField} /></label><label>Country<input name="location.country" value={jobForm.location.country} onChange={updateJobField} /></label><label>Minimum salary<input type="number" min="0" name="salary.min" value={jobForm.salary.min ?? ''} onChange={updateJobField} /></label><label>Maximum salary<input type="number" min="0" name="salary.max" value={jobForm.salary.max ?? ''} onChange={updateJobField} /></label></div>
      <label>Role description<textarea required rows="7" name="description" value={jobForm.description} onChange={updateJobField} placeholder="Describe the role, impact, and what success looks like…" /></label>
      <div className="form-grid"><label>Required skills <span className="field-hint">Separate with commas</span><input value={Array.isArray(jobForm.requiredSkills) ? jobForm.requiredSkills.join(', ') : jobForm.requiredSkills} onChange={(event) => setArrayField('requiredSkills', event.target.value)} /></label><label>Preferred skills <span className="field-hint">Separate with commas</span><input value={Array.isArray(jobForm.preferredSkills) ? jobForm.preferredSkills.join(', ') : jobForm.preferredSkills} onChange={(event) => setArrayField('preferredSkills', event.target.value)} /></label></div>
      <div className="form-grid"><label>ATS threshold (%)<input type="number" min="0" max="100" name="aiConfig.minAtsScoreThreshold" value={jobForm.aiConfig.minAtsScoreThreshold} onChange={updateJobField} /></label><label className="check-label form-check"><input type="checkbox" name="aiConfig.aiInterviewEnabled" checked={jobForm.aiConfig.aiInterviewEnabled} onChange={updateJobField} /> Enable AI interview</label></div>
      {editingJob && <label>Status<select name="status" value={jobForm.status} onChange={updateJobField}>{['Open', 'Paused', 'Closed'].map((status) => <option key={status}>{status}</option>)}</select></label>}
      <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setJobModal(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingJob ? 'Save changes' : 'Publish role'}</button></div>
    </form></Modal>}
  </div>
}

function ApplicantCard({ application, busy, onStatus }) {
  const candidate = application.candidateId || {}
  const ats = application.atsScreening || {}
  const interview = application.interviewId
  const interviewId = interview?._id || (typeof interview === 'string' ? interview : '')
  return <article className="applicant-card">
    <div className="applicant-heading"><div className="avatar applicant-avatar">{(candidate.fullName || 'C').slice(0, 1)}</div><div className="applicant-name"><h3>{candidate.fullName || 'Candidate'}</h3><p>{candidate.headline || candidate.email || 'Candidate profile'}</p><small>{candidate.totalExperienceYears ? `${candidate.totalExperienceYears} years’ experience` : 'Experience not specified'}</small></div><Score score={ats.isScreened ? ats.matchScore : null} /></div>
    {ats.isScreened && <><p className="applicant-summary">{ats.summary}</p><div className="skill-list">{(ats.matchedSkills || []).slice(0, 5).map((skill) => <span className="skill-chip skill-chip-positive" key={skill}>{skill}</span>)}{(ats.missingSkills || []).slice(0, 3).map((skill) => <span className="skill-chip skill-chip-light" key={skill}>{skill}</span>)}</div></>}
    <div className="applicant-footer"><span>Applied {formatDate(application.createdAt)}</span><select aria-label={`Pipeline status for ${candidate.fullName || 'candidate'}`} value={application.status} disabled={busy} onChange={(event) => onStatus(application, event.target.value)}>{PIPELINE_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></div>
    {interviewId && <div className="interview-result-link"><StatusPill>{interview?.status}</StatusPill>{interview?.evaluation?.recommendation && <span>{interview.evaluation.recommendation} · {interview.evaluation.overallScore}/100</span>}<Link className="quiet-link" to={`/interviews/${interviewId}`}>Inspect interview →</Link></div>}
  </article>
}

function Stat({ label, value, tone }) { return <div className="stat-card"><span>{label}</span><strong className={`stat-${tone}`}>{value}</strong><small>Roles in your workspace</small></div> }
