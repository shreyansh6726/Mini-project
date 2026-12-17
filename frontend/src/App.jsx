import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AppLayout, ProtectedRoute } from './components/UI'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { JobBoardPage, JobDetailPage } from './pages/JobPages'
import { ApplicationsPage, ResumeBuilderPage } from './pages/CandidatePages'
import { InterviewPage, InterviewRedirectPage, RecruiterDashboardPage } from './pages/Workflows'
import { RecruiterProfilePage } from './pages/RecruiterProfilePage'
import { CandidateProfilePage } from './pages/CandidateProfilePage'
import './App.css'

function NotFound() {
  return <div className="container not-found"><span className="eyebrow">404 · PAGE NOT FOUND</span><h1>This page took a different path.</h1><p>The link may be out of date, or the page may have moved.</p><a className="button button-primary" href="/">Return to opportunities</a></div>
}

export default function App() {
  return <AuthProvider><BrowserRouter><Routes>
    <Route element={<AppLayout />}>
      <Route index element={<JobBoardPage />} />
      <Route path="jobs" element={<JobBoardPage />} />
      <Route path="jobs/:id" element={<JobDetailPage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute roles={['candidate']} />}>
        <Route path="my-applications" element={<ApplicationsPage />} />
        <Route path="resume-builder" element={<ResumeBuilderPage />} />
        <Route path="candidate/profile" element={<CandidateProfilePage />} />
        <Route path="applications/:id" element={<InterviewRedirectPage />} />
      </Route>
      <Route element={<ProtectedRoute roles={['candidate', 'recruiter']} />}>
        <Route path="interviews/:id" element={<InterviewPage />} />
      </Route>
      <Route element={<ProtectedRoute roles={['recruiter']} />}>
        <Route path="recruiter/dashboard" element={<RecruiterDashboardPage />} />
        <Route path="recruiter/profile" element={<RecruiterProfilePage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter></AuthProvider>
}
