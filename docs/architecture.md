# CampusVoice — High-Level Architecture

```mermaid
flowchart TD
    S[Student] --> UI[React + Vite Frontend]
    A[Administrator] --> UI
    P[Assigned Personnel] --> UI
    UI -->|HTTPS REST requests + Supabase access token| API[Node.js + Express API]
    API --> AUTH[Supabase Auth]
    API --> DB[(Supabase PostgreSQL)]
    API --> STORAGE[Supabase Storage]
    API --> AI[External AI Provider]
    DB --> RLS[Row Level Security policies]
    API -->|Validated response| UI
    AI -->|Category / priority / theme suggestions| API
```

## Request flow
1. A user signs in through the React application.
2. Supabase Auth issues an access token.
3. React sends the token with requests to the Express API.
4. Express verifies the token and checks the user's role.
5. Express validates input and performs authorized database/storage operations.
6. For AI-enabled actions, Express sends minimized, de-identified content to the configured AI provider.
7. Express returns validated results to React.

## Important security boundaries
- React contains only public configuration (such as Supabase project URL and anon/publishable key).
- Supabase service-role key and AI provider key exist only in server environment variables.
- Express performs authorization; hiding a button in React is not security.
- Supabase RLS protects rows even if a client accesses Supabase directly.
- Anonymous report access uses a high-entropy tracking secret; only its hash is stored.
- Evidence files use controlled storage access and signed URLs where appropriate.

---

# Phase 2 — Detailed Design

## Authentication and authorization flow
1. The student signs in through Supabase Auth using a school email address (domain restricted in Auth settings). Supabase issues an access token.
2. React sends `Authorization: Bearer <token>` with every API call.
3. Express verifies the token with Supabase, loads the caller's `profiles` row, and checks `account_status = active`.
4. Express enforces the role rules for each route. These checks are the primary control.
5. Express performs the database write with the service-role key. RLS guards direct client reads, so a bypassed API still cannot read rows the caller should not see.

## API endpoints
| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | `/api/me` | any | Current profile and role |
| POST | `/api/reports` | student | Create issue or suggestion (identified or anonymous) |
| GET | `/api/reports` | student (own), admin (all), personnel (assigned) | List with filters: status, type, category, location, priority, assignee, date range |
| GET | `/api/reports/:id` | owner, admin, active assignee | Detail with timeline |
| POST | `/api/reports/:id/review` | admin | `under_review`, `approved`, `rejected` (reason), or `needs_information` (question) |
| POST | `/api/reports/:id/assignment` | admin | Assign an approved issue to personnel |
| POST | `/api/reports/:id/progress` | assignee | `in_progress` or `resolved` (evidence required) |
| POST | `/api/reports/:id/status` | admin | `closed` or reopen to `in_progress` |
| POST | `/api/reports/:id/updates` | staff | Public or internal note |
| POST | `/api/reports/:id/attachments` | owner, assignee | Returns a signed upload URL and records metadata after upload |
| POST | `/api/track/lookup` | anyone with the code (rate-limited) | Body `{code}`. Returns status and public timeline. The code is never in the URL |
| POST | `/api/track/response` | anyone with the code (rate-limited) | Body `{code, body}`. Reply when status is `needs_information` |
| GET | `/api/notifications` | any | Own notifications |
| POST | `/api/notifications/:id/read` | recipient | Mark read |
| GET | `/api/dashboard/summary` | admin | Counts by status, category and trend |
| GET | `/api/admin/categories`, `/api/admin/locations` | admin | Manage lookup data |
| PATCH | `/api/admin/users/:id` | admin | Change role or account status (logged) |
| POST | `/api/ai/classify/:reportId` | admin | Create an `ai_assessments` row |
| POST | `/api/ai/assessments/:id/decision` | admin | Accept, override or dismiss |
| POST | `/api/ai/suggestion-analysis` | admin | Run theme analysis over suggestions |
| GET | `/api/audit` | admin | Audit log |

## Status transitions
Transitions are enforced in one server-side function. Each allowed change writes a `report_updates` row with `from_status`, `to_status` and the actor's role. Requests that break the lifecycle table in `erd.md` return `409 INVALID_TRANSITION`.

## Anonymous report flow
1. The student submits with `privacy_mode = anonymous`. Express writes the `reports` row, but not `report_reporters`.
2. Express generates a tracking code, stores `HMAC-SHA256(code, pepper)` in `anonymous_tracking`, and returns the raw code once.
3. The student posts the code to `/api/track/lookup`. Express normalizes and hashes it, looks up the row, and returns only the report status and public updates. It never returns a profile.
4. Rate limit: failed attempts only, 10 per IP per 15 minutes, so successful lookups are never throttled. Failed lookups return the same generic `404`. The API sits behind a proxy in production, so `TRUST_PROXY=true` must be set for the limit to see real client IPs.
5. Tracking codes never appear in URLs, logs, notifications, or AI prompts. They travel only in POST bodies.

## Evidence upload flow
1. Express checks the caller's right to attach to this report and the file's declared type and size.
2. Express returns a signed upload URL for the private `evidence` bucket, valid for a few minutes.
3. The browser uploads directly to Storage.
4. Express checks the stored object's real MIME type and size, strips image metadata (EXIF and GPS), and writes `report_attachments`.
5. Viewers receive short-lived signed download URLs. The bucket is never public.

## AI flow
1. Express builds a minimized prompt: title, description and category/location labels only. It excludes the reporter, tracking data, and any identifying detail the student typed. Express also removes emails and ID numbers from the text it sends.
2. The model response is validated: category must be in `categories`, priority must be in the enum, confidence must be 0–1, and rationale is capped at 500 characters. Invalid output is discarded and logged.
3. The result is stored in `ai_assessments` with `human_decision = pending`. An admin accepts, overrides or dismisses it. Only then is `reports.priority` set.
4. Urgent or safety-related text never triggers an automatic action. The UI shows a message directing people to school authorities or emergency services.
5. Suggestion analysis takes only suggestion text with identifiers removed, shows counts and paraphrases, and always displays "AI-generated, requires human review."

## Audit trail
Every administrative write (review, assignment, status change, role change, AI decision, category or location edit) writes an `audit_log` row with the actor, action, entity and a small `details` object. The details never contain personal text or tracking data.

## Open questions (carried from erd.md)
- School email domain and account-creation policy
- Retention for audit, notifications and attachments
- Account deletion process
- Rate-limit storage (memory for the demo, a table later)
