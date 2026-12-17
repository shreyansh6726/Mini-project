import { useEffect, useState } from 'react'
import { get, patch, remove } from '../services/api'
import { useAuth } from '../context/useAuth'
import { Loading, Notice, PageError, PageHeading } from '../components/UI'

const emptyProfile = {
  fullName: '',
  email: '',
  phoneNumber: '',
  profilePictureUrl: '',
  headline: '',
  about: '',
  location: { city: '', country: '', openToRemote: true },
  socialLinks: { github: '', linkedin: '', portfolio: '' },
  skills: [],
  experience: [],
  education: [],
  projects: [],
}

function mapProfile(user) {
  return {
    fullName: user.fullName || '',
    email: user.email || '',
    phoneNumber: user.phoneNumber || '',
    profilePictureUrl: user.profilePictureUrl || '',
    headline: user.headline || '',
    about: user.about || '',
    location: { ...emptyProfile.location, ...user.location },
    socialLinks: { ...emptyProfile.socialLinks, ...user.socialLinks },
    skills: Array.isArray(user.skills) ? user.skills : [],
    experience: Array.isArray(user.experience) ? user.experience : [],
    education: Array.isArray(user.education) ? user.education : [],
    projects: Array.isArray(user.projects) ? user.projects : [],
  }
}

function ProfileField({ label, value, onChange, onRemove, type = 'text', rows, placeholder }) {
  return <div className="profile-field">
    <label>{label}
      {rows
        ? <textarea rows={rows} value={value || ''} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
        : <input type={type} value={value || ''} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />}
    </label>
    {onRemove && <button className="text-button text-danger" type="button" onClick={onRemove}>Remove</button>}
  </div>
}

export function CandidateProfilePage() {
  const { setProfileUser } = useAuth()
  const [form, setForm] = useState(emptyProfile)
  const [skillsText, setSkillsText] = useState('')
  const [experienceText, setExperienceText] = useState('[]')
  const [educationText, setEducationText] = useState('[]')
  const [projectsText, setProjectsText] = useState('[]')
  const [loading, setLoading] = useState(true)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [removingField, setRemovingField] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const syncProfile = (user) => {
    const mapped = mapProfile(user)
    setForm(mapped)
    setSkillsText(mapped.skills.join(', '))
    setExperienceText(JSON.stringify(mapped.experience, null, 2))
    setEducationText(JSON.stringify(mapped.education, null, 2))
    setProjectsText(JSON.stringify(mapped.projects, null, 2))
    setProfileUser(user)
  }

  useEffect(() => {
    let active = true
    get('/candidates/profile')
      .then((result) => {
        if (active) {
          const user = result.data.user
          const mapped = mapProfile(user)
          setForm(mapped)
          setSkillsText(mapped.skills.join(', '))
          setExperienceText(JSON.stringify(mapped.experience, null, 2))
          setEducationText(JSON.stringify(mapped.education, null, 2))
          setProjectsText(JSON.stringify(mapped.projects, null, 2))
          setProfileLoaded(true)
        }
      })
      .catch((reason) => {
        if (active) setError(reason.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const update = (path, value) => {
    const [group, field] = path.split('.')
    if (group === 'location' || group === 'socialLinks') {
      setForm((current) => ({ ...current, [group]: { ...current[group], [field]: value } }))
      return
    }
    setForm((current) => ({ ...current, [path]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    let experience
    let education
    let projects
    try {
      experience = JSON.parse(experienceText || '[]')
      education = JSON.parse(educationText || '[]')
      projects = JSON.parse(projectsText || '[]')
      if (![experience, education, projects].every(Array.isArray)) {
        throw new Error('Experience, education, and projects must each be JSON arrays.')
      }
    } catch (reason) {
      setError(`Please check your section data: ${reason.message}`)
      setBusy(false)
      return
    }

    try {
      const result = await patch('/candidates/profile', {
        ...form,
        skills: skillsText.split(',').map((skill) => skill.trim()).filter(Boolean),
        experience,
        education,
        projects,
      })
      syncProfile(result.data.user)
      setNotice(result.message || 'Profile updated successfully.')
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteField = async (field) => {
    setRemovingField(field)
    setError('')
    setNotice('')
    try {
      const result = await remove(`/candidates/profile/fields/${field}`)
      syncProfile(result.data.user)
      setNotice(result.message || 'Profile information removed.')
    } catch (reason) {
      setError(reason.message)
    } finally {
      setRemovingField('')
    }
  }

  const optionalField = (path, label, value, type, removeField = path) => (
    <ProfileField
      label={label}
      value={value}
      type={type}
      onChange={(nextValue) => update(path, nextValue)}
      onRemove={busy || removingField ? undefined : () => deleteField(removeField)}
    />
  )

  const jsonSection = (label, value, onChange, field) => (
    <div className="profile-field-wide">
      <ProfileField
        label={`${label} — JSON array`}
        value={value}
        rows={8}
        placeholder="[]"
        onChange={onChange}
        onRemove={busy || removingField ? undefined : () => deleteField(field)}
      />
    </div>
  )

  if (loading) return <div className="container"><Loading label="Loading candidate profile" /></div>
  if (!profileLoaded) return <div className="container">
    <PageHeading eyebrow="CANDIDATE ACCOUNT" title="Your profile" />
    <PageError error={error} retry={() => window.location.reload()} />
  </div>

  return <div className="container">
    <PageHeading
      eyebrow="CANDIDATE ACCOUNT"
      title="Your profile"
      description="Manage the details employers see. Changes are saved to your candidate account."
    />
    <Notice>{error}</Notice>
    <Notice type="success">{notice}</Notice>
    <form className="profile-form" onSubmit={submit}>
      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Personal details</h2><p>Your name and email are required account details.</p></div>
        <div className="profile-grid">
          <ProfileField label="Full name" value={form.fullName} onChange={(value) => update('fullName', value)} />
          <ProfileField label="Email address" type="email" value={form.email} onChange={(value) => update('email', value)} />
          {optionalField('phoneNumber', 'Phone number', form.phoneNumber, 'tel')}
          {optionalField('profilePictureUrl', 'Profile picture URL', form.profilePictureUrl, 'url')}
        </div>
      </section>

      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Professional profile</h2><p>Add a concise introduction, skills, and work preferences.</p></div>
        <div className="profile-grid">
          {optionalField('headline', 'Professional headline', form.headline)}
          <ProfileField
            label="Skills (comma-separated)"
            value={skillsText}
            onChange={setSkillsText}
            onRemove={busy || removingField ? undefined : () => deleteField('skills')}
          />
          <div className="profile-field-wide">
            <ProfileField label="About you" value={form.about} rows={4} onChange={(value) => update('about', value)} onRemove={busy || removingField ? undefined : () => deleteField('about')} />
          </div>
        </div>
      </section>

      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Location & availability</h2><p>Share where you are based and whether you are open to remote work.</p></div>
        <div className="profile-grid">
          {optionalField('location.city', 'City', form.location.city, undefined, 'locationCity')}
          {optionalField('location.country', 'Country', form.location.country, undefined, 'locationCountry')}
          <label className="profile-checkbox">
            <input type="checkbox" checked={Boolean(form.location.openToRemote)} onChange={(event) => update('location.openToRemote', event.target.checked)} />
            Open to remote opportunities
          </label>
        </div>
      </section>

      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Experience, education & projects</h2><p>Edit each section as a JSON array using the profile field names. Removing a section clears its entries.</p></div>
        <div className="profile-grid">
          {jsonSection('Experience', experienceText, setExperienceText, 'experience')}
          {jsonSection('Education', educationText, setEducationText, 'education')}
          {jsonSection('Projects', projectsText, setProjectsText, 'projects')}
        </div>
      </section>

      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Social links</h2><p>Optional links to your professional work and profiles.</p></div>
        <div className="profile-grid">
          {optionalField('socialLinks.github', 'GitHub URL', form.socialLinks.github, 'url', 'github')}
          {optionalField('socialLinks.linkedin', 'LinkedIn URL', form.socialLinks.linkedin, 'url', 'linkedin')}
          {optionalField('socialLinks.portfolio', 'Portfolio URL', form.socialLinks.portfolio, 'url', 'portfolio')}
        </div>
      </section>

      <div className="profile-actions">
        <p>Optional information can be removed individually. Account name and email can be changed but not removed.</p>
        <button className="button button-primary" disabled={busy || Boolean(removingField)}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  </div>
}
