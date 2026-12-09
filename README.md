# CampusVoice

**Your voice. Your campus. Your improvement.**

CampusVoice is a web application where students report school facility problems and suggest improvements, and where school staff review, assign, and resolve them. Students can report identified or anonymous to school staff. Anonymous reports are tracked with a one-time code.

## Sustainable Development Goals
- **Primary: SDG 4, Quality Education.** Closest to Target 4.a: safe, inclusive and effective learning environments.
- **Secondary: SDG 16, Peace, Justice and Strong Institutions.** Closest to Targets 16.6 (accountable institutions) and 16.7 (participatory decisions).

These are alignment claims. The app alone does not achieve these targets.

## The problem
Students report campus problems verbally, on paper, or in group chats. These channels scatter concerns, make urgent issues hard to spot, and leave students unsure whether anyone acted. CampusVoice gives students one place to report and track, and gives staff one queue to review, prioritize, assign and close.

## What it does
**Students**
- Submit an issue or a suggestion, identified or anonymous to school staff.
- Get a tracking code for anonymous reports, shown once.
- Follow the status and public updates, and reply when staff ask for more information.
- Receive notifications.

**Administrators**
- Review a queue with filters, and approve, reject, or request information.
- Assign issues to maintenance staff, set priority, and add internal or public notes.
- Use a dashboard: open reports, reports needing attention, median time to resolve, and recurring concerns by category.
- Manage user roles and account status, with an audit trail.

**Maintenance staff**
- See only the reports assigned to them.
- Start work, post updates, and mark work resolved with a written account of what was done.

**AI assistance (optional, off by default)**
- Suggests a category, priority and rationale for new issues. Staff accept, override or dismiss each suggestion. Urgent priority is never set automatically.
- Groups suggestions into themes for review.

## Technology
- **Frontend:** React 19 with Vite, deployed on Vercel.
- **API:** Node.js with Express 5, deployed on Render.
- **Data and identity:** Supabase (PostgreSQL with Row Level Security, Auth, Storage).
- **AI (optional):** a provider adapter, with Gemini as the included implementation.

## Repository layout
```
src/            React frontend (pages, components, context, API client)
server/         Express API (routes, middleware, workflow rules, AI layer, tests)
docs/           Plan, architecture, ERD, schema, sample payloads, security review,
                test results, demo scripts, migrations
DEPLOY.md       Step-by-step deployment runbook
PROMPT_LOG.md   Record of the prompts used to build the project
```

## Run it locally
You need Node.js 22 and a Supabase project. Full steps for hosted setup are in `DEPLOY.md`.

1. In Supabase, run `docs/schema.sql`, then `docs/migrations/002_dashboard_functions.sql`.
2. API:
   ```bash
   cd server
   cp .env.example .env        # add SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TRACKING_PEPPER
   npm install
   npm run dev                 # http://localhost:4000
   ```
3. Frontend:
   ```bash
   cp .env.example .env        # add VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
   npm install
   npm run dev                 # http://localhost:5173
   ```

Create the first administrator with the SQL in `DEPLOY.md`, section 5.

## Tests and checks
- Server tests: `cd server && npm test` (55 tests, see `docs/test-results.md`).
- Manual API checks: `server/api.http` (33 requests, for the VS Code REST Client extension).
- Lint: `npx oxlint src server/src`.
- Dependency audit: `cd server && npm audit --omit=dev`.

## Documentation
- [`docs/plan.md`](docs/plan.md): requirements, roles, privacy design, and build sequence.
- [`docs/architecture.md`](docs/architecture.md): system design, API endpoints, and security boundaries.
- [`docs/erd.md`](docs/erd.md): entities, status lifecycle, and design decisions.
- [`docs/schema.sql`](docs/schema.sql) and [`docs/migrations/`](docs/migrations/): database schema, RLS policies and dashboard functions.
- [`docs/sample.json`](docs/sample.json): example request and response payloads.
- [`docs/security-review.md`](docs/security-review.md): controls, findings, and open risks.
- [`docs/test-results.md`](docs/test-results.md): what was tested and what is still pending.
- [`docs/demo-script.md`](docs/demo-script.md): scripts for the video demo and the 60-second lightning demo.

## Privacy and safety
- Anonymity hides a report from school report viewers. It does not hide the report from platform logs, and the law may require disclosure. The in-app privacy notice explains this.
- Tracking codes are stored only as a keyed hash.
- AI suggestions are advisory. Emails, links, ID numbers and phone numbers are removed before text is sent to the AI provider. Names are not removed, so reporters are asked not to include them.
- CampusVoice is not an emergency service. Urgent safety issues must go to school authorities or emergency services directly.

## Known limitations
- Some multi-step database writes are not atomic. A failure partway through can leave a partial change. Moving these into Postgres functions is the first fix for production.
- Rate limits are kept per server instance.
- Photo evidence uploads are not built yet. Completion is recorded as a written note.
- Student IDs are self-declared and not yet verified against a roster.

## Live links
- Live app: `[Vercel URL, to be added after deployment]`
- API health: `[Render URL]/api/health`
- Video demo (2 to 3 minutes): `[link]`
- Lightning demo (60 seconds): `[link]`

## AI use disclosure
This project was built with AI assistance (Claude). Each prompt and what it produced is recorded in [`PROMPT_LOG.md`](PROMPT_LOG.md). All code was reviewed and tested by the author.

## Licence
`[choose a licence, or state that the code is for coursework only]`
