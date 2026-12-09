# Test Results

Recorded for the `v0.2.0` release. Commands are run from the project root unless stated.

## Automated checks (run on the release code)

| Check | Command | Result |
|---|---|---|
| Server unit and API tests | `cd server && npm test` | 55 of 55 passed, 0 failed |
| Lint | `npx oxlint src server/src` | 0 errors, 5 warnings (style rules, accepted) |
| Dependency audit | `cd server && npm audit --omit=dev` | 0 vulnerabilities |
| Frontend build | `npx vite build` | Builds successfully |

### What the server tests cover
- Authentication and role checks on every protected route, including requests with missing or malformed tokens.
- Request validation: field limits, enum values, UUID checks, invalid JSON, and unknown routes.
- Anonymous tracking: code format, normalization, look-alike character rejection, keyed hashing, and that codes are not accepted in URLs.
- Status rules: allowed and refused transitions for each role, reasons required where specified, and issue-only and suggestion-only rules.
- Reassignment rules for each status.
- Search sanitizing for filters.
- Dashboard shaping: zero-filling, numeric conversion, and missing data.
- AI: redaction of identifiers, output validation (unknown categories, priorities and confidence values are refused), trimming, minimized input, hashing, and AI being off by default.

### What the tests do not cover
- The database itself. No test has run against a live Supabase project, so RLS policies, the profile trigger, and the Postgres functions are unverified until the live run below is completed.
- The browser interface. No end-to-end browser test exists.
- Real AI calls. The Gemini request format is untested against the live service.

## Live API checks (pending)

Run `server/api.http` against a staging project and record the result. Expected status codes are noted in each request's comment.

| Group | Requests | Expected | Result |
|---|---|---|---|
| Health and identity | 1 to 4 | 200, 200, 200, 401 | Pending |
| Student reporting | 5 to 12 | 201, 201, 201, 422, 200, 200, 200, 201 | Pending |
| Admin review and dashboard | 13 to 22 | 200, 200, 200, 200, 200, 422 (no message), 200, 200, 200, 200 | Pending |
| Personnel | 23 to 26 | 200, 200, 200, 403 | Pending |
| Admin close and users | 27 to 29 | 200, 200, 200 | Pending |
| AI (requires `AI_PROVIDER`) | 30 to 32 | 201 and 200, or 503 when AI is off | Pending |
| Notifications | 33 | 200 | Pending |

## Manual browser checks (pending)

- Sign up, confirm the email, sign in.
- Submit identified and anonymous reports, and look up the anonymous report.
- Confirm that a student cannot open admin pages, and that personnel cannot reach admin routes.
- Confirm the full lifecycle ends with a closed report and notifications in the right inboxes.
- Check the layout at phone width and the keyboard path through the report form.

Record the date, the tester, and any failures here before submitting.
