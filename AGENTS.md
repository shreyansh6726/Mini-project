# Repository Guide for AI Coding Agents

This guide describes the repository as it exists today. Read it before making
changes, especially when working across the frontend and backend: the two
applications share API contracts, role names, status values, and Mongoose
document shapes.

## 1. Introduction and Project Background

This repository is an AI-enabled hiring and job-search platform built as a
MERN application. It connects two kinds of users:

- **Candidates** discover roles, submit applications, manage ATS-oriented
  resumes, see screening insights, and complete AI-assisted interviews.
- **Recruiters** publish and manage openings, review applicants, trigger ATS
  screening, move candidates through a hiring pipeline, and inspect interview
  results.

The product goal is a formal, calm, skills-first hiring experience rather than
a generic job-listing template. The interface uses restrained green tones,
neutral backgrounds, clear typography, concise cards, ATS score badges, and
explicit loading, error, empty, and success states.

### Repository history and important context

The project began with a basic Vite/React starter in `frontend/` and an
incomplete Express/Mongoose backend in `backend/`. Earlier documentation
referred to `client/` and `server/`, but those are not the real application
directories. The actual folders are:

- `frontend/` — Vite, React, React Router, CSS, auth/session state, API client,
  and route-level views.
- `backend/` — Express API, Mongoose models, controllers, authorization
  middleware, route modules, token helpers, and tests.

The backend initially had several integration blockers: it declared CommonJS
while using ES modules, route imports referenced nonexistent plural or
misnamed folders, model imports did not match the actual filenames, and the
resume controller had no mounted router. Those mismatches have been corrected.
Keep the current names and wiring consistent when adding files.

An auth integration issue was also identified: token signing requires
`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. If these values are missing,
registration and login must not proceed as if successful. The auth controller
now checks configuration before database work and returns a clear `503`.
Previously, a registration could persist an account before token signing
failed, causing a later attempt to return `409` for the duplicate email. If
that happens, configure the secrets and sign in with the existing account
instead of registering it again.

## 2. Technology and Runtime Requirements

| Area | Implementation |
| --- | --- |
| Frontend | React, Vite, React Router, ES modules, plain CSS |
| Backend | Node.js, Express 4, ES modules |
| Persistence | MongoDB with Mongoose |
| Authentication | Access and refresh JWTs, candidate/recruiter roles |
| Interview AI | Groq Chat Completions API, configured by `GROQ_API_KEY` |
| Resume analysis | OpenAI when `OPENAI_API_KEY` is set; deterministic fallback otherwise |

The backend uses Mongoose 9, which requires **Node.js 20.19.0 or newer**.
`backend/package.json` records that engine constraint. Use ES module syntax
(`import`/`export`) throughout the backend; its `package.json` has
`"type": "module"`.

## 3. Complete Repository Structure

The listing below describes source and configuration files. Generated
directories such as `node_modules/` and `frontend/dist/` are intentionally
omitted.

```text
.
├── .gitignore
├── AGENTS.md
├── LICENSE
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   ├── config/
│   │   └── db.js
│   ├── controller/
│   │   ├── applicationController.js
│   │   ├── atsController.js
│   │   ├── authController.js
│   │   ├── interviewController.js
│   │   ├── jobController.js
│   │   └── resumeController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── models/
│   │   ├── applications.js
│   │   ├── candidate.js
│   │   ├── interview.js
│   │   ├── job.js
│   │   ├── recruiter.js
│   │   └── resume.js
│   ├── routes/
│   │   ├── applicationRoutes.js
│   │   ├── atsRoutes.js
│   │   ├── authRoutes.js
│   │   ├── interviewRoutes.js
│   │   ├── jobRoutes.js
│   │   └── resumeRoutes.js
│   ├── test/
│   │   ├── resumeRoutes.test.js
│   │   └── tokenConfig.test.js
│   └── utils/
│       ├── authConfig.js
│       └── tokenUtils.js
└── frontend/
    ├── .env.example
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── App.css
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── assets/
        │   ├── hero.png
        │   ├── react.svg
        │   └── vite.svg
        ├── components/
        │   └── UI.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   ├── auth-context.js
        │   └── useAuth.js
        ├── pages/
        │   ├── AuthPages.jsx
        │   ├── CandidatePages.jsx
        │   ├── JobPages.jsx
        │   └── Workflows.jsx
        ├── services/
        │   └── api.js
        └── utils/
            └── format.js
```

### Root-level files

- **`.gitignore`** — excludes local dependencies, build output, and environment
  files; keep real `.env` files out of version control.
- **`README.md`** — human-facing project overview and local setup.
- **`AGENTS.md`** — architecture, implementation conventions, and agent
  guidance (this file).
- **`LICENSE`** — repository license.

### Backend files

- **`backend/server.js`** — loads dotenv configuration, configures CORS and
  JSON parsing, exposes `/api/health`, mounts each API router, connects to
  MongoDB, and starts the HTTP server.
- **`backend/config/db.js`** — opens the Mongoose connection using `MONGO_URI`
  and reports connection lifecycle events.
- **`backend/controller/authController.js`** — registration, login, refresh,
  current-user profile, and logout logic. Checks required JWT secrets before
  token-dependent auth operations.
- **`backend/controller/jobController.js`** — public job discovery/details and
  recruiter job creation, listing, updates, closing, and status summaries.
- **`backend/controller/applicationController.js`** — application submission,
  candidate application lists and ATS overview, recruiter applicant lists,
  interview provisioning on pipeline transition, and status updates.
- **`backend/controller/atsController.js`** — application-level and
  job-batch ATS screening; produces/updates screening data on applications.
- **`backend/controller/resumeController.js`** — resume CRUD and target-role
  skill-gap/ATS readiness analysis.
- **`backend/controller/interviewController.js`** — interview retrieval,
  question generation, answer grading, and final evaluation persistence.
- **`backend/middleware/authMiddleware.js`** — validates the Bearer access
  token, loads the corresponding candidate/recruiter, and sets `req.user` and
  `req.userRole`.
- **`backend/middleware/roleMiddleware.js`** — blocks requests whose loaded
  role is not in the allowed role list.
- **`backend/models/candidate.js`** — candidate account, skills/profile,
  experience/education/projects, saved jobs, and uploaded resume metadata.
- **`backend/models/recruiter.js`** — recruiter account, company snapshot
  information, verification flag, and posted-job references.
- **`backend/models/job.js`** — job description, company snapshot, work and
  compensation fields, skill requirements, AI hiring settings, status, and
  applicant count.
- **`backend/models/applications.js`** — candidate/job relationship, selected
  resume details, ATS screening result, pipeline status, and interview link.
- **`backend/models/resume.js`** — ATS-friendly structured resume sections,
  template choice, readiness score, and skill suggestions.
- **`backend/models/interview.js`** — generated questions, candidate answers,
  per-question scores/feedback, interview lifecycle, and final evaluation.
- **`backend/routes/*.js`** — Express route declarations and role gates.
  `resumeRoutes.js` is candidate-only and is mounted at `/api/resumes`.
- **`backend/utils/tokenUtils.js`** — access/refresh JWT sign and verify
  helpers. It reads secrets from environment variables at call time.
- **`backend/utils/authConfig.js`** — identifies missing JWT signing secrets
  without returning or logging secret values.
- **`backend/test/resumeRoutes.test.js`** — verifies the resume router exposes
  collection CRUD, item CRUD, and analysis routes.
- **`backend/test/tokenConfig.test.js`** — verifies missing-secret detection
  and that registration rejects missing auth secrets before database writes.
- **`backend/.env.example`** — names and placeholder values for backend
  configuration. Placeholders are documentation only, not usable secrets.
- **`backend/package.json` / `package-lock.json`** — ESM mode, runtime
  dependencies, Node requirement, and `start`, `dev`, and `test` scripts.

### Frontend files

- **`frontend/src/main.jsx`** — React entry point; mounts `<App />` under
  `StrictMode` and imports global styles.
- **`frontend/src/App.jsx`** — wraps the app in `AuthProvider` and
  `BrowserRouter`; declares public routes, role-protected routes, and the
  not-found view.
- **`frontend/src/components/UI.jsx`** — shared layout/navigation, protected
  route guard, loading/notice/empty/error UI, modal, score badge, status pill,
  and page heading.
- **`frontend/src/context/AuthContext.jsx`** — stores auth state, restores the
  current user on startup, and exposes login/register/logout/profile refresh.
- **`frontend/src/context/auth-context.js`** — context instance separated from
  component exports for Fast Refresh compatibility.
- **`frontend/src/context/useAuth.js`** — typed-by-contract hook to access
  auth context and fail clearly if used outside its provider.
- **`frontend/src/services/api.js`** — central `fetch` client; adds JSON headers
  and Bearer tokens, handles API error messages, retries one `401` after token
  renewal, and shares one refresh promise among concurrent failed requests.
- **`frontend/src/pages/AuthPages.jsx`** — candidate/recruiter registration
  and login screens, input validation, and role-aware redirect.
- **`frontend/src/pages/JobPages.jsx`** — public job search/filter/pagination,
  job details, company and AI hiring details, and candidate apply modal.
- **`frontend/src/pages/CandidatePages.jsx`** — candidate application history,
  ATS metrics/screening controls, and resume builder/editor/preview/analysis.
- **`frontend/src/pages/Workflows.jsx`** — candidate/recruiter interview
  workspace, application-to-interview redirect, recruiter job management, and
  applicant pipeline tools.
- **`frontend/src/utils/format.js`** — display formatting for dates and
  compensation ranges.
- **`frontend/src/App.css`** — component and page styling, responsive layout,
  interaction states, and the Northstar visual system.
- **`frontend/src/index.css`** — global resets, typography, palette variables,
  and base accessibility/focus styles.
- **`frontend/index.html`** — document metadata, app title, and Vite entry.
- **`frontend/vite.config.js`** — Vite React and React Compiler plugins.
- **`frontend/eslint.config.js`** — ESLint configuration for frontend source.
- **`frontend/.env.example`** — `VITE_API_BASE_URL` default.
- **`frontend/public/*` and `frontend/src/assets/*`** — static and starter
  assets; do not assume every inherited Vite asset is currently used.

## 4. Architecture and Main Code Flows

### Frontend startup and routing

`main.jsx` mounts `App.jsx`. `App.jsx` provides authentication state and
browser routing, then wraps each view in `AppLayout` so shared navigation and
the footer remain consistent.

| Route | Access | View |
| --- | --- | --- |
| `/`, `/jobs` | Public | Job board |
| `/jobs/:id` | Public; apply requires candidate | Job detail/application modal |
| `/login`, `/register` | Public | Authentication |
| `/my-applications` | Candidate | Application and ATS overview |
| `/resume-builder` | Candidate | Resume CRUD and analysis |
| `/applications/:id` | Candidate | Resolves an application’s interview ID |
| `/interviews/:id` | Candidate or recruiter | Interview workspace/results |
| `/recruiter/dashboard` | Recruiter | Role management and applicant pipeline |

`ProtectedRoute` first waits for session restoration, redirects unauthenticated
users to login, then enforces the route’s role allow-list.

### Auth and session lifecycle

1. Login/register forms call the corresponding `AuthContext` method.
2. The context posts to `/auth/login` or `/auth/register`.
3. On success it stores `accessToken`, `refreshToken`, cached `user`, and `role`
   in `localStorage`, then updates React state.
4. On app startup, cached tokens trigger `GET /auth/me`; the API client handles
   an expired access token through refresh if needed.
5. Logout calls `/auth/logout` when possible and clears all local session keys
   in a `finally` block.

`services/api.js` is the intended client for API requests. A `401` response
uses `POST /auth/refresh`; concurrent `401`s share a single `refreshPromise`.
The original request is retried once with the new access token. If refresh
fails, local session data is cleared and the browser navigates to `/login`.
Do not add independent per-page refresh logic.

### Backend request lifecycle

`server.js` mounts API routers beneath `/api`. Protected routes run through
`protect`, which validates the Bearer token and attaches the database account
and role to the request. `authorizeRoles(...)` then checks access for the
resource. Controllers validate inputs, interact with Mongoose models, and
return JSON using the project’s `{ success, message?, data?, error? }` shape.

### Candidate application and ATS flow

1. Candidate views an open job and submits either an ATS Builder `resumeId` or
   an uploaded resume URL (`fileUrl`, optional `fileName`), plus optional
   `coverNote`.
2. Backend stores resume source data under `application.resume`; duplicate
   applications for a candidate/job pair are rejected.
3. Candidate or recruiter triggers ATS screening through `/api/ats/screen/:id`;
   recruiter can screen a whole job through `/api/ats/screen-job/:jobId`.
4. Screening results are stored in `application.atsScreening`, including
   `isScreened`, `matchScore`, `matchedSkills`, `missingSkills`, and `summary`.
5. Moving an application to `AI Interview Pending` creates or links an
   interview session when required by the controller.

### Resume builder and analysis

The resume frontend saves the schema defined in `backend/models/resume.js`:
`title`, `targetRole`, `templateName`, `header`, `summary`, `skills`,
`experience`, `projects`, `education`, and `certifications`. Experience,
project, and education lists are edited as JSON arrays in the current editor;
the live preview renders their structured values.

Analysis posts `targetRole` and optional `jobId` to
`POST /api/resumes/:id/analyze`. The backend returns `atsReadinessScore` and
`skillSuggestions`. With `OPENAI_API_KEY`, analysis can use the configured
OpenAI model; without it, the controller has a deterministic fallback based
on resume completeness and target-job skills.

### Interview flow

`GET /api/interviews/:id` returns the interview and related role/candidate
context. `POST /generate-questions` creates role-specific questions using
Groq. The candidate submits an `answers` array with `questionIndex`,
`answerText`, and optional `timeTakenSeconds` to `/evaluate`. The backend
persists per-question `score`/`aiFeedback`, overall score, recommendation,
strengths, improvement areas, and executive summary. The recruiter dashboard
can link to the same interview for inspection.

AI question generation and grading require a working `GROQ_API_KEY`; missing
or invalid AI service configuration is an API error and should be shown as an
error state, not represented as a successful evaluation.

## 5. Backend API Surface and Roles

All paths below are relative to `/api`.

| Router | Main paths | Access |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout` | Register/login/refresh public; profile/logout authenticated |
| Jobs | `GET /jobs`, `GET /jobs/:id` | Public |
| Jobs | `GET /jobs/my-jobs`, `POST /jobs`, `PATCH /jobs/:id`, `PATCH /jobs/:id/close` | Recruiter |
| Applications | `POST /applications`, `GET /applications/my-applications`, `GET /applications/:id` | Candidate |
| Applications | `GET /applications/job/:jobId`, `PATCH /applications/:id/status` | Recruiter |
| ATS | `POST /ats/screen/:applicationId` | Candidate or recruiter, ownership enforced by controller |
| ATS | `POST /ats/screen-job/:jobId` | Recruiter |
| Resumes | `GET/POST /resumes`, `GET/PATCH/DELETE /resumes/:id`, `POST /resumes/:id/analyze` | Candidate |
| Interviews | `GET /interviews/:id` | Authenticated; ownership enforced by controller |
| Interviews | `POST /interviews/:id/generate-questions` | Candidate or recruiter, ownership enforced |
| Interviews | `POST /interviews/:id/evaluate` | Candidate |

Keep the backend router mounted in `server.js` whenever adding a new API area.
A controller file alone does not make an endpoint available.

## 6. Domain Models and Stable Values

- **Candidate / Recruiter** — separate account collections; JWT role values
  are exactly `candidate` and `recruiter`.
- **Job** — company snapshot, title/description, location, employment,
  experience, salary, required/preferred skills, AI settings, and status.
  Job status values are `Open`, `Paused`, and `Closed`.
- **Application** — candidate/job references, nested `resume` data, nested
  `atsScreening` results, status, and optional `interviewId`. Pipeline statuses
  are `Applied`, `ATS Screened`, `AI Interview Pending`,
  `AI Interview Completed`, `Shortlisted`, `Rejected`, and `Hired`.
- **Resume** — candidate-owned single-column ATS resume data and persisted
  analysis output.
- **Interview** — application/job/candidate links, question records, and final
  evaluation. Interview statuses include `Pending`, `In Progress`, and
  `Completed`.

Status values and field names are API contracts. Preserve exact capitalization
and nesting across frontend filters/forms, backend validators, and Mongoose
schemas.

## 7. Environment Configuration and Local Development

Never put credentials into source code, `AGENTS.md`, logs, or commits. Copy
example files locally and replace placeholders with private values:

- Backend: copy `backend/.env.example` to `backend/.env`.
- Frontend: copy `frontend/.env.example` to `frontend/.env` only when
  overriding the default API URL.

Important backend keys:

| Key | Purpose |
| --- | --- |
| `PORT` | Express listening port; defaults to `5000`. |
| `CLIENT_URL` | Allowed CORS origin; defaults to `http://localhost:5173`. |
| `MONGO_URI` | MongoDB connection string. |
| `JWT_ACCESS_SECRET` | Private signing/verification key for access JWTs. |
| `JWT_REFRESH_SECRET` | Separate private signing/verification key for refresh JWTs. |
| `JWT_ACCESS_EXPIRES_IN` | Access-token expiry; defaults to `15m`. |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token expiry; defaults to `7d`. |
| `GROQ_API_KEY` | Required for interview generation and grading. |
| `OPENAI_API_KEY` | Optional model-backed resume skill-gap analysis. |
| `OPENAI_MODEL` | Optional OpenAI model override. |

Use distinct, strong values for the two JWT secrets. Example-file placeholders
are not valid production secrets. If authentication returns a configuration
`503`, configure the JWT keys and restart the backend. A duplicate-email
`409` after an earlier registration `500` may mean that account creation
succeeded before token signing failed; try login after fixing the keys.

### Commands

Run each app in its own terminal from its own directory:

```bash
# Terminal 1: API
cd backend
npm install
npm run dev

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

Useful checks:

```bash
# Backend tests
cd backend
npm test

# Frontend static checks and production bundle
cd frontend
npm run lint
npm run build
```

The backend test script uses Node’s built-in test runner. It currently verifies
resume route coverage and auth-secret preflight behavior; it does not replace
database-backed integration testing.

## 8. Implementation Methodology for Future Changes

Use this sequence for work that crosses the frontend/backend boundary:

1. **Inspect the live repository tree first.** Do not assume the names in old
   docs are current. The controller directory is singular (`controller/`),
   model filenames are lowercase, and the application model filename is
   plural (`applications.js`).
2. **Trace the existing contract end to end.** Check the frontend caller,
   Express route, middleware, controller, and schema before changing a field
   or endpoint.
3. **Reuse existing patterns.** Use the central frontend `api` service, auth
   context, shared UI components, Express routers, and existing response
   shape. Avoid duplicating request or auth logic.
4. **Preserve role and ownership enforcement.** Authentication establishes
   identity; role middleware and controller ownership checks protect records.
   Never rely on a hidden button or client-only route guard as authorization.
5. **Keep failures explicit.** Return meaningful API error messages, surface
   them in a visible UI notice, and avoid silent fallbacks that look successful.
6. **Keep secret handling private.** Add only key names/placeholders to
   `.env.example`; do not inspect, copy, print, or commit a real `.env`.
7. **Make focused changes and update relevant documentation.** Do not fix
   unrelated behavior while implementing a feature.
8. **Run targeted checks.** Backend route/auth changes should run `npm test`,
   route import/syntax checks as appropriate, and `npm audit`. Frontend
   changes should run `npm run lint` and `npm run build`.

## 9. Coding and UX Conventions

### Frontend

- Use ES module `import`/`export`, React function components, and React Router
  for navigation.
- Use `useAuth()` for identity/session state and the shared API methods for
  network calls. Do not hard-code an API host outside the configurable base
  URL.
- Keep loading, error, empty, and success states visible. Disable submit
  controls while requests are in flight and provide user-readable errors.
- Keep role restrictions in both route guards and backend authorization.
- Preserve the current clean, formal, responsive visual system in
  `App.css`/`index.css`; avoid adding a UI framework without a clear need.
- Use backend response nesting accurately (for example
  `application.atsScreening.matchScore`, `application.resume`, and
  `job.aiConfig`).

### Backend

- Use ES modules and semicolons, matching the current backend style.
- Match import paths exactly, including case and pluralization. This matters
  on case-sensitive hosts as well as local Windows development.
- Add routes under `backend/routes/`, import controllers from the actual
  `backend/controller/` directory, and mount routers in `server.js`.
- Protect handlers with `protect` and `authorizeRoles(...)` as appropriate;
  enforce document ownership in controllers.
- Preserve the standard API response envelope:
  `{ success, message?, data?, error? }`.
- Keep validation close to the route/controller boundary. Use Mongoose schema
  constraints as an additional validation layer, not the only one.

## 10. Known Boundaries

- The frontend’s uploaded-resume application option accepts a resume URL and
  optional filename; it is not a binary upload workflow.
- Interview question generation/evaluation depends on Groq being configured.
- The resume analysis controller has a deterministic no-OpenAI fallback.
- API controllers depend on a working MongoDB connection. Route-import and
  unit tests do not prove a live database or third-party AI integration.
- There is no separate backend `services/` directory; current business and AI
  workflows live in the controllers.
