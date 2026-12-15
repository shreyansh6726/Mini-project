This file provides context, architectural guidelines, and coding conventions for AI coding agents working on this repository.

## Project Overview

An AI-powered MERN stack job portal inspired by LinkedIn. It connects recruiters and job seekers while integrating generative AI across the entire hiring lifecycle:
- **Recruiter Workflows:** Job posting, applicant tracking, automated **AI ATS Resume Screening**, and **AI-Conducted Interviews**.
- **Candidate Workflows:** Job discovery, one-click applications, **ATS-Friendly Resume Builder**, and **AI Skill Gap Recommendations** tailored to target roles.

---

## Tech Stack

- **Frontend:** React (Vite / Next.js), Tailwind CSS, React Router, Redux Toolkit / Zustand (state management), Axios
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose ODM
- **Authentication:** JWT (Access + Refresh tokens) & Role-Based Access Control (`candidate`, `recruiter`, `admin`)
- **AI / LLM Integration:** OpenAI API / Google Gemini API (structured JSON outputs for ATS scoring, interview question generation, resume parsing/building, and skill gap analysis)
- **File Storage & Parsing:** Multer, Cloudinary / AWS S3 (PDF/DOCX storage), `pdf-parse` / `mammoth` (text extraction)

---

## Repository Structure

```text
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components (modals, cards, forms)
│   │   ├── pages/          # Route-level views (Feed, Jobs, ATSBuilder, AIInterview, Dashboard)
│   │   ├── hooks/          # Custom React hooks
│   │   ├── store/          # Global state slices / context
│   │   └── services/       # API client modules
├── server/                 # Express backend
│   ├── config/             # DB connection, AI client setup, cloud storage
│   ├── controllers/        # Route handler logic
│   ├── middleware/         # Auth verification, role guards, error handler, rate limiters
│   ├── models/             # Mongoose schemas (User, Job, Application, Resume, Interview)
│   ├── routes/             # Express API route definitions
│   ├── services/           # Business logic & AI prompt/parsing pipelines
│   └── utils/              # Helpers (PDF text extraction, token generators)
└── AGENTS.md

```

---

## Core Domain Models

1. **User:** Stores profile info, role (`candidate` | `recruiter`), skills array, experience, education, and saved resume references.
2. **Job:** Title, company, description, required skills, experience level, location/remote status, recruiter reference, and status (`open` | `closed`).
3. **Application:** Links `candidateId` and `jobId`, stores submitted resume URL, **ATS Match Score (0–100)**, **AI Screening Summary** (matched/missing skills), and pipeline status (`applied` | `shortlisted` | `interviewing` | `rejected` | `hired`).
4. **Interview:** Links `applicationId`, stores AI-generated questions, candidate responses (text/transcript), per-question evaluation scores, and overall hiring recommendation.

---

## AI Feature Guidelines

When modifying or building AI services (`server/services/ai*`), strictly follow these rules:

* **Structured Outputs:** Always enforce JSON schema / structured JSON responses from the LLM so frontend components receive predictable payloads.
* **ATS Resume Screener:** Compare extracted resume text against `Job.description` and `Job.requiredSkills`. Return a numerical `score`, `matchedSkills[]`, `missingSkills[]`, and concise `recruiterFeedback`.
* **AI Interviewer:** Generate role-specific technical and behavioral questions dynamically based on the job description and candidate's resume. Evaluate answers objectively with a rubric before generating a final summary.
* **ATS-Friendly Resume Maker:** Output clean, single-column, standard-heading resume data structures that export cleanly to semantic PDF/DOCX without complex tables or graphics that break ATS parsers.
* **Skill Suggestions:** Cross-reference candidate profile skills against target job trends/descriptions and return actionable learning paths or missing keywords.

---

## Coding Conventions & Best Practices

* **API Responses:** Standardize all Express responses as `{ success: boolean, message: string, data?: any, error?: string }`.
* **Error Handling:** Use an async wrapper (`asyncHandler`) in controllers and pass errors to a centralized Express error middleware. Never leak raw stack traces or API keys to the client.
* **Validation:** Validate all incoming request bodies and file uploads (restrict resumes to `.pdf` and `.docx`, max 5MB) before invoking AI services to prevent unnecessary token usage.
* **Environment Variables:** Never hardcode secrets. Always document new `.env` keys in `.env.example` (e.g., `MONGO_URI`, `JWT_SECRET`, `AI_API_KEY`, `CLOUDINARY_URL`).
* **Security:** Enforce role middleware (`authorizeRoles('recruiter')`) on job creation, ATS screening triggers, and candidate evaluation endpoints.

---

## Common Commands

```bash
# Install dependencies (root / client / server)
npm install

# Run backend in development mode
cd server && npm run dev

# Run frontend in development mode
cd client && npm run dev

```