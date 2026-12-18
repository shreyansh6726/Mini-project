import { Link } from 'react-router-dom'
import { Modal, PageHeading } from '../components/UI'
import ABOUT_OPTIONS from '../utils/aboutLinks'

export const POLICY_DETAILS = {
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

function PolicyContent({ policy }) {
  const { intro, sections } = POLICY_DETAILS[policy]
  return <div className="policy-content">
    <p className="policy-draft-note">Draft for review — have this policy checked and complete the contact details before publishing.</p>
    <p className="policy-intro">{intro}</p>
    {sections.map(({ heading, body }) => <section key={heading}><h3>{heading}</h3><p>{body}</p></section>)}
  </div>
}

export function PolicyModal({ policy, onClose }) {
  const { title } = POLICY_DETAILS[policy]
  return <Modal title={title} onClose={onClose} size="modal-large policy-modal">
    <PolicyContent policy={policy} />
    <div className="modal-actions"><button type="button" className="button button-secondary button-small" onClick={onClose}>Close</button></div>
  </Modal>
}

export function PolicyPage({ policy }) {
  const { title } = POLICY_DETAILS[policy]
  return <div className="container policy-page">
    <PageHeading eyebrow="ABOUT CONNEXA" title={title} description="Review this draft policy before relying on it." />
    <section className="content-card policy-page-card"><PolicyContent policy={policy} /></section>
  </div>
}

export function AboutInfoPage({ title }) {
  return <div className="container about-info-page">
    <PageHeading eyebrow="ABOUT CONNEXA" title={title} description="More information about Connexa is on the way." />
    <div className="content-card about-placeholder-card"><p>This page is under development.</p></div>
  </div>
}

export function AboutPage() {
  return <div className="container about-page">
    <PageHeading eyebrow="ABOUT CONNEXA" title="About Us" description="Explore more about Connexa, our policies, and ways to get help." />
    <div className="about-options-grid">
      {ABOUT_OPTIONS.map(({ title, to, description }) => <Link className="about-option-card" key={to} to={to}>
        <span className="about-option-title">{title}</span>
        <p>{description}</p>
        <span className="about-option-arrow" aria-hidden="true">→</span>
      </Link>)}
    </div>
  </div>
}
