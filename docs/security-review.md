# CampusVoice — Security Review (Phase 9)

## Scope and method
- Static review of `server/`, `src/`, and `docs/schema.sql` and the migrations.
- Automated checks: 55 server tests, `oxlint` (0 errors), a `dangerouslySetInnerHTML` search, a secret-exposure search, and `npm audit` on production dependencies (0 vulnerabilities).
- Not done: penetration testing, and no test against a live Supabase project. Those are the next steps before real use.

## Controls verified in code
| Area | Control | Where |
|---|---|---|
| Authentication | Every protected route verifies the Supabase token server-side and loads the profile on each request | `middleware/auth.js` |
| Account state | Suspended accounts are refused on every request, not only at sign-in | `middleware/auth.js` |
| Authorization | Role checks on every admin, personnel and student route; the frontend only controls what it shows | `middleware/auth.js`, route files |
| Object access | Students only reach their own reports. Missing or foreign reports return the same 404 | `studentReports.js` |
| Secrets | Service-role key and tracking pepper are server-only. The frontend has only the public URL and publishable key | `config.js`, `.env.example` |
| Database | RLS on every public table. Clients have no write rights; writes go through the API | `schema.sql` |
| Anonymity | Anonymous reports have no reporter row. Staff and personnel views never include reporter identity | `schema.sql`, `workflow.js` |
| Tracking codes | Stored as an HMAC with a pepper. Sent in POST bodies only. Failed lookups are rate-limited | `tracking.js`, `track.js` |
| Transitions | One table of allowed status changes. Optimistic checks prevent lost updates | `workflow.js` |
| Audit | Admin and AI actions are logged. A failed audit write fails the request | `audit.js` |
| AI | Input is minimized and redacted. Output is validated against allowed values. AI never changes a report on its own | `lib/ai/*` |
| Input | Length limits, control-character stripping, UUID checks, and search-pattern sanitizing | `validation.js`, `workflow.js` |
| Errors | Clients receive codes and messages only, never stack traces | `middleware/errors.js` |
| Transport | `helmet` headers, CORS allowlist, 100 KB body limit | `app.js` |
| Frontend | No raw HTML injection (checked). React escapes all text | `src/` |

## Findings and fixes in this phase
| ID | Severity | Finding | Status |
|---|---|---|---|
| F1 | Medium | The database health route was reachable in production, so anyone could probe database reachability | Fixed: returns 404 when `NODE_ENV=production` |
| F2 | High | An administrator could remove or suspend the last active admin, locking everyone out | Fixed: 409 `LAST_ADMIN` when no other active admin would remain |
| F3 | Medium | Suspending or demoting personnel left their open assignments active | Fixed: assignments are released, the reports stay in place, and the audit entry lists the affected reports |
| F4 | Medium | Reassignment was refused for in-progress reports, although the screen offered it | Fixed: one shared rule allows reassignment from approved, assigned or in-progress |
| F5 | Medium | Dashboard functions could fail for the API role after execute rights were revoked | Fixed: explicit grants to `service_role` in migration 002 |
| F6 | Low | Lint warnings (5): effects that set state, and a hook exported beside a component | Accepted: style rules, no behavioral risk. Revisit during UI polish |

## Open risks before launch
1. **Multi-step writes are not atomic.** Status changes, timeline entries, and assignments are separate database calls. A failure between them can leave a partial state. Fix: move these into Postgres functions. This is the most important open item.
2. **Rate limits are per instance.** The limiters keep counts in memory. Several Render instances each keep their own count, so set the limits accordingly or move counts to a shared store.
3. **School email domain is not enforced by the app.** It depends on the Supabase Auth setting. Confirm it is set before opening sign-up.
4. **`school_id` is self-declared.** Students type their own ID at sign-up. Verify against a roster or have admins confirm IDs.
5. **Names are not redacted before AI calls.** Emails, links, IDs and phone numbers are removed, but personal names are not. Prompts forbid repeating names, which is a request, not a guarantee. Review AI output before sharing it.
6. **Session storage.** The Supabase browser session lives in local storage. React's escaping and the absence of raw HTML injection limit XSS. Add a Content-Security-Policy header on the frontend host (for example in Vercel's configuration).
7. **No password reset, MFA, or session-length review.** Check the Supabase Auth settings for session lifetime and enable MFA for administrators.
8. **Privacy notice not built.** The plan requires an in-app notice that explains anonymity limits, AI use, and infrastructure logs. It is not yet written into the UI.
9. **Retention not implemented.** Audit logs, notifications, and reports have no automatic deletion yet. Set policy before real data is stored.
10. **Account deletion** needs a process (see `erd.md`). Not yet built.
11. **Attachments are not built.** When added, EXIF stripping, MIME checks and private storage must be implemented as designed in `architecture.md`.
12. **Anonymity limits.** Hosting and database providers keep request logs. The privacy notice must say so, as the plan requires.

## How to re-check
- `cd server && npm test`
- `npx oxlint src server/src`
- `cd server && npm audit --omit=dev`
- Run through `server/api.http` against a staging project, checking each expected status code.
