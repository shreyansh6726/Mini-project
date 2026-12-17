import { useEffect, useState } from 'react'
import { get, patch, remove } from '../services/api'
import { useAuth } from '../context/useAuth'
import { Loading, Notice, PageError, PageHeading } from '../components/UI'

const emptyProfile = {
  fullName: '',
  email: '',
  phoneNumber: '',
  profilePictureUrl: '',
  designation: '',
  linkedinUrl: '',
  company: {
    name: '',
    logoUrl: '',
    website: '',
    industry: '',
    size: '',
    headquarters: { city: '', country: '' },
    about: '',
  },
}

function mapProfile(user) {
  return {
    ...emptyProfile,
    ...user,
    company: {
      ...emptyProfile.company,
      ...user.company,
      headquarters: {
        ...emptyProfile.company.headquarters,
        ...user.company?.headquarters,
      },
    },
  }
}

function ProfileField({ label, value, onChange, onRemove, type = 'text', rows }) {
  return <div className="profile-field">
    <label>{label}
      {rows
        ? <textarea rows={rows} value={value || ''} onChange={(event) => onChange(event.target.value)} />
        : <input type={type} value={value || ''} onChange={(event) => onChange(event.target.value)} />}
    </label>
    {onRemove && <button className="text-button text-danger" type="button" onClick={onRemove}>Remove</button>}
  </div>
}

export function RecruiterProfilePage() {
  const { setProfileUser } = useAuth()
  const [form, setForm] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [removingField, setRemovingField] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    get('/recruiters/profile')
      .then((result) => {
        if (active) {
          setForm(mapProfile(result.data.user))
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

  const update = (field, value) => {
    if (field.startsWith('company.headquarters.')) {
      const key = field.split('.').pop()
      setForm((current) => ({
        ...current,
        company: {
          ...current.company,
          headquarters: { ...current.company.headquarters, [key]: value },
        },
      }))
      return
    }

    if (field.startsWith('company.')) {
      const key = field.slice('company.'.length)
      setForm((current) => ({ ...current, company: { ...current.company, [key]: value } }))
      return
    }

    setForm((current) => ({ ...current, [field]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await patch('/recruiters/profile', form)
      setForm(mapProfile(result.data.user))
      setProfileUser(result.data.user)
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
      const result = await remove(`/recruiters/profile/fields/${field}`)
      setForm(mapProfile(result.data.user))
      setProfileUser(result.data.user)
      setNotice(result.message || 'Profile information removed.')
    } catch (reason) {
      setError(reason.message)
    } finally {
      setRemovingField('')
    }
  }

  const optionalField = (field, label, value, type, removeField = field) => (
    <ProfileField
      label={label}
      value={value}
      type={type}
      onChange={(nextValue) => update(field, nextValue)}
      onRemove={busy || removingField ? undefined : () => deleteField(removeField)}
    />
  )

  if (loading) return <div className="container"><Loading label="Loading recruiter profile" /></div>
  if (!profileLoaded) return <div className="container">
    <PageHeading eyebrow="RECRUITER ACCOUNT" title="Your profile" />
    <PageError error={error} retry={() => window.location.reload()} />
  </div>

  return <div className="container">
    <PageHeading
      eyebrow="RECRUITER ACCOUNT"
      title="Your profile"
      description="Manage your contact details and company information. Changes are saved to your account."
    />
    <Notice>{error}</Notice>
    <Notice type="success">{notice}</Notice>
    <form className="profile-form" onSubmit={submit}>
      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Personal details</h2><p>Your name and email are required account details.</p></div>
        <div className="profile-grid">
          <ProfileField label="Full name" value={form.fullName} onChange={(value) => update('fullName', value)} />
          <ProfileField label="Work email" type="email" value={form.email} onChange={(value) => update('email', value)} />
          {optionalField('phoneNumber', 'Phone number', form.phoneNumber, 'tel')}
          {optionalField('designation', 'Designation', form.designation)}
          {optionalField('profilePictureUrl', 'Profile picture URL', form.profilePictureUrl, 'url')}
          {optionalField('linkedinUrl', 'LinkedIn URL', form.linkedinUrl, 'url')}
        </div>
      </section>

      <section className="content-card profile-card">
        <div className="profile-card-heading"><h2>Company details</h2><p>Keep your organization information current for candidates.</p></div>
        <div className="profile-grid">
          <ProfileField label="Company name" value={form.company.name} onChange={(value) => update('company.name', value)} />
          {optionalField('company.logoUrl', 'Company logo URL', form.company.logoUrl, 'url', 'companyLogoUrl')}
          {optionalField('company.website', 'Company website', form.company.website, 'url', 'companyWebsite')}
          {optionalField('company.industry', 'Industry', form.company.industry, undefined, 'companyIndustry')}
          <div className="profile-field">
            <label>Company size
              <select value={form.company.size || ''} onChange={(event) => update('company.size', event.target.value)}>
                <option value="">Not specified</option>
                <option value="1-10">1-10</option>
                <option value="11-50">11-50</option>
                <option value="51-200">51-200</option>
                <option value="201-500">201-500</option>
                <option value="500+">500+</option>
              </select>
            </label>
            <button className="text-button text-danger" type="button" disabled={busy || Boolean(removingField)} onClick={() => deleteField('companySize')}>Remove</button>
          </div>
          {optionalField('company.headquarters.city', 'Headquarters city', form.company.headquarters.city, undefined, 'companyHeadquartersCity')}
          {optionalField('company.headquarters.country', 'Headquarters country', form.company.headquarters.country, undefined, 'companyHeadquartersCountry')}
          <div className="profile-field-wide">
            <ProfileField
              label="About the company"
              rows={4}
              value={form.company.about}
              onChange={(value) => update('company.about', value)}
              onRemove={busy || removingField ? undefined : () => deleteField('companyAbout')}
            />
          </div>
        </div>
      </section>

      <div className="profile-actions">
        <p>Optional details can be removed individually. Account name, email, and company name can be changed but not removed.</p>
        <button className="button button-primary" disabled={busy || Boolean(removingField)}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  </div>
}
