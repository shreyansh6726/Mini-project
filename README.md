# AI-Powered MERN Job Portal & Recruitment Platform

An end-to-end full-stack career and hiring platform built with the **MERN stack** (MongoDB, Express.js, React, Node.js), inspired by LinkedIn. It connects recruiters and job seekers while embedding generative AI across the entire hiring workflow—from resume creation and skill gap analysis to automated ATS screening and AI-led interviews.

---

## Key Features

### For Candidates
- **Job Discovery & One-Click Apply:** Browse active job postings with filters for role, location, experience level, and tech stack.
- **Candidate Profile Management:** Maintain contact details, skills, experience, education, projects, and social links from the Profile page.
- **ATS-Friendly Resume Builder:** Generate clean, single-column, parser-friendly resumes tailored to industry standards and export them directly.
- **AI Skill Gap Recommendations:** Compare your profile and resume against target job descriptions to identify missing skills and get actionable learning suggestions.
- **AI-Conducted Mock & Screening Interviews:** Complete automated, role-specific technical and behavioral interviews with instant evaluation feedback.

### For Recruiters
- **Job Posting & Pipeline Management:** Create, edit, and manage job listings while tracking applicants across hiring stages (`Applied`, `Shortlisted`, `Interviewing`, `Hired`, `Rejected`).
- **Recruiter Profile Management:** Update personal and company details from the profile page beside the recruiter dashboard, or remove optional profile information individually.
- **AI ATS Resume Screener:** Automatically score and rank incoming resumes (`0–100`) against job requirements, highlighting matched skills, missing keywords, and candidate summaries.
- **Automated AI Interviewer:** Conduct initial screening rounds automatically and review structured per-question scores and hiring recommendations before scheduling live rounds.

Authenticated profile APIs are role-specific: recruiters use `/api/recruiters/profile`,
and candidates use `/api/candidates/profile`. Both support `GET`, `PATCH`, and
`DELETE` on an allowlisted optional profile field.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Tailwind CSS, React Router, Redux Toolkit / Zustand, Axios |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose ODM |
| **Authentication** | JWT (Access & Refresh Tokens), Role-Based Access Control (`Candidate`, `Recruiter`) |
| **AI Integration** | OpenAI / Google Gemini API (Structured JSON outputs for ATS scoring & interviews) |
| **File Handling** | Multer, Cloudinary / AWS S3, `pdf-parse` / `mammoth` |

---

## Project Structure

```text
├── frontend/               # Vite + React application
│   └── src/                # Context, components, pages, and API services
├── backend/                # Express API
│   ├── config/             # Database configuration
│   ├── controller/         # Request handlers
│   ├── middleware/         # JWT auth and role guards
│   ├── models/             # Mongoose schemas
│   ├── routes/             # REST API endpoints
│   └── utils/              # Token utilities
├── AGENTS.md               # Context and conventions for AI coding agents
└── README.md

```

---

## Getting Started

Recruiters can manage their personal and company profile from **Profile** in the
navbar beside **Dashboard**. The protected API exposes `GET /api/recruiters/profile`,
`PATCH /api/recruiters/profile`, and `DELETE /api/recruiters/profile/fields/:field`
for removing optional profile information without deleting the account.

### Prerequisites

* **Node.js** (v20.19.0 or higher)
* **MongoDB** (Local instance or MongoDB Atlas URI)
* **Groq API key** for AI interviews (OpenAI is optional for resume analysis)

### Installation

1. **Clone the repository**
```bash
git clone [https://github.com/shreyansh6726/Mini-project.git](https://github.com/shreyansh6726/Mini-project.git)
cd Mini-project

```


2. **Configure Environment Variables**
Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`,
`JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`. Add `GROQ_API_KEY` to enable
AI interviews; `OPENAI_API_KEY` enables model-backed resume analysis. Copy
`frontend/.env.example` to `frontend/.env` if you need to change the API URL.


3. **Install Dependencies & Run**
```bash
# Start the backend API
cd backend
npm install
npm run dev

# In a new terminal, start the frontend
cd frontend
npm install
npm run dev

```



---

## License

This project is licensed under the **MIT License** — see the LICENSE file for details.