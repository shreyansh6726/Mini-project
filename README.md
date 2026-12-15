# AI-Powered MERN Job Portal & Recruitment Platform

An end-to-end full-stack career and hiring platform built with the **MERN stack** (MongoDB, Express.js, React, Node.js), inspired by LinkedIn. It connects recruiters and job seekers while embedding generative AI across the entire hiring workflow—from resume creation and skill gap analysis to automated ATS screening and AI-led interviews.

---

## Key Features

### For Candidates
- **Job Discovery & One-Click Apply:** Browse active job postings with filters for role, location, experience level, and tech stack.
- **ATS-Friendly Resume Builder:** Generate clean, single-column, parser-friendly resumes tailored to industry standards and export them directly.
- **AI Skill Gap Recommendations:** Compare your profile and resume against target job descriptions to identify missing skills and get actionable learning suggestions.
- **AI-Conducted Mock & Screening Interviews:** Complete automated, role-specific technical and behavioral interviews with instant evaluation feedback.

### For Recruiters
- **Job Posting & Pipeline Management:** Create, edit, and manage job listings while tracking applicants across hiring stages (`Applied`, `Shortlisted`, `Interviewing`, `Hired`, `Rejected`).
- **AI ATS Resume Screener:** Automatically score and rank incoming resumes (`0–100`) against job requirements, highlighting matched skills, missing keywords, and candidate summaries.
- **Automated AI Interviewer:** Conduct initial screening rounds automatically and review structured per-question scores and hiring recommendations before scheduling live rounds.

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
├── client/                 # React frontend application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Views (Jobs, ResumeBuilder, AIInterview, Dashboard)
│   │   ├── hooks/          # Custom React hooks
│   │   ├── store/          # State management
│   │   └── services/       # API service modules
├── server/                 # Express backend API
│   ├── config/             # Database, AI client, and storage configurations
│   ├── controllers/        # Request handlers
│   ├── middleware/         # JWT auth, role guards, error handling
│   ├── models/             # Mongoose schemas (User, Job, Application, Interview)
│   ├── routes/             # REST API endpoints
│   └── services/           # AI pipelines (ATS screener, resume builder, interviewer)
├── AGENTS.md               # Context and conventions for AI coding agents
└── README.md

```

---

## Getting Started

### Prerequisites

* **Node.js** (v18 or higher)
* **MongoDB** (Local instance or MongoDB Atlas URI)
* **AI API Key** (OpenAI or Google Gemini API key)

### Installation

1. **Clone the repository**
```bash
git clone [https://github.com/shreyansh6726/Mini-project.git](https://github.com/shreyansh6726/Mini-project.git)
cd Mini-project

```


2. **Configure Environment Variables**
Create a `.env` file inside the `server/` directory:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
AI_API_KEY=your_llm_api_key
CLIENT_URL=http://localhost:5173

```


3. **Install Dependencies & Run**
```bash
# Start the backend server
cd server
npm install
npm run dev

# In a new terminal, start the frontend client
cd client
npm install
npm run dev

```



---

## License

This project is licensed under the **MIT License** — see the LICENSE file for details.