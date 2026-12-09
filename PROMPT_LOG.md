# Prompt Log

One entry per prompt sent to the AI assistant (Claude), in order. Each entry records what the prompt asked for and what was produced. The author reviewed and tested every change. Entries are short because most prompts were brief continuation requests, and the assistant's own plan for each phase drove the work.

Commit references are to the rebuilt history in this repository (`v0.2.0` tag). Dates are the session date.

---

### 1. "help me todo this capstone" (with three screenshots and the starter project zip)
- **Asked:** What the capstone requires and how to start it.
- **Produced:** A review of the uploaded starter (a default Vite demo) and of the existing plan. The assistant identified that the SDG selected in the form (SDG 15) did not match the project plan (SDG 4 primary, SDG 16 secondary). It proposed a phased build plan.
- **Commit:** `Phase 1` (3d31d92)

### 2. "proceed to phase 2"
- **Asked:** Produce the architecture details, ERD, database schema and RLS policies.
- **Produced:** `docs/erd.md`, `docs/schema.sql`, `docs/sample.json`, and an architecture section. The schema keeps reporter identity in a separate table so anonymity is enforced by structure.
- **Commit:** `Phase 2` (36a9fcb)

### 3. "next"
- **Asked:** Phase 3, project setup and the Supabase connection.
- **Produced:** An Express 5 API with validated config, a server-only Supabase client, auth middleware, error handling, and health checks. The frontend got a Supabase client and an API helper. Tracking codes were moved out of URLs at this stage, which corrected a conflict with the plan.
- **Commit:** `Phase 3` (a57b785)

### 4. "next"
- **Asked:** Phase 4, authentication and role-based access.
- **Produced:** Admin user and role management, with each change recorded in the audit log; route guards on the server and in React, sign-in and sign-up screens, and 10 server tests.
- **Commit:** `Phase 4` (922ce1a)

### 5. "next"
- **Asked:** Phase 5, student reporting.
- **Produced:** Issue and suggestion forms, identified and anonymous submission, a one-time tracking code, a student list and detail view, and a public tracking page. Tracking codes travel in POST bodies only.
- **Commit:** `Phase 5` (408012a)

### 6. "next"
- **Asked:** Phase 6, admin review and personnel workflow.
- **Produced:** A central table of allowed status changes, admin review and assignment, priority and notes, personnel start and completion, notifications, and 38 server tests.
- **Commit:** `Phase 6` (797dcd0)

### 7. "next"
- **Asked:** Phase 7, dashboard and analytics.
- **Produced:** A dashboard with summary cards, status and category breakdowns, and a 12-week trend. Aggregates run as Postgres functions in a migration. Expanded report filters, including a stale-report filter.
- **Commit:** `Phase 7` (739e211)

### 8. "next"
- **Asked:** Phase 8, AI features.
- **Produced:** A provider adapter with Gemini as the included implementation, off by default. Issue classification with accept, override and dismiss, and suggestion theme analysis. Output is validated against allowed values, and identifiers are redacted before sending.
- **Commit:** `Phase 8` (7acd84a)

### 9. "next"
- **Asked:** Phase 9, testing, security review and api.http.
- **Produced:** `server/api.http` with 33 requests, and `docs/security-review.md`. The review found and fixed a last-admin lockout, stale assignments on suspension, a reassignment bug, and an exposed health route in production.
- **Commit:** `Phase 9` (0dff0e4)

### 10. "next"
- **Asked:** Phases 10 and 11, polish, accessibility, and deployment.
- **Produced:** A privacy notice page, page titles and focus management, reduced-motion support, `vercel.json` with a Content-Security-Policy, `render.yaml`, Node version pinning, and `DEPLOY.md`.
- **Commit:** `Phase 10-11` (966be71)

### 11. "next"
- **Asked:** Phase 12, the submission package.
- **Produced:** This log, the README, `docs/test-results.md`, `docs/demo-script.md`, and a rebuilt commit history with one commit per phase and the `v0.2.0` tag.
- **Commit:** `Phase 12` (see tag `v0.2.0`)
