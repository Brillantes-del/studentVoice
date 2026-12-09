# CampusVoice — Entity Relationship Design (Phase 2)

```mermaid
erDiagram
    PROFILES ||--o| REPORT_REPORTERS : "submits identified report"
    REPORTS ||--o| REPORT_REPORTERS : "identified only"
    REPORTS ||--o| ANONYMOUS_TRACKING : "anonymous only"
    CATEGORIES ||--o{ REPORTS : "classifies"
    CAMPUS_LOCATIONS ||--o{ REPORTS : "located at"
    REPORTS ||--o{ REPORT_ASSIGNMENTS : "has history of"
    PROFILES ||--o{ REPORT_ASSIGNMENTS : "assigned to"
    REPORTS ||--o{ REPORT_UPDATES : "has timeline"
    REPORTS ||--o{ REPORT_ATTACHMENTS : "has evidence"
    REPORTS ||--o{ AI_ASSESSMENTS : "has suggestions"
    CATEGORIES ||--o{ AI_ASSESSMENTS : "suggested category"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    REPORTS ||--o{ NOTIFICATIONS : "about"
    PROFILES ||--o{ AUDIT_LOG : "performs"
    PROFILES ||--o{ SUGGESTION_ANALYSES : "requests"
```

## Entities

| Table | Purpose | Privacy note |
|---|---|---|
| `profiles` | One row per Supabase Auth user: display name, school ID, role, account status | Role and status are changed only by the API (service role) |
| `categories` | Issue categories (Suggestion is a report type, not a category) | Admin-managed |
| `campus_locations` | Buildings, rooms and campus areas | Admin-managed |
| `reports` | Issues and suggestions: content, type, status, priority, privacy mode | Contains no reporter identity |
| `report_reporters` | Links an **identified** report to its student | Only owner and admins can read. Anonymous reports have no row here |
| `anonymous_tracking` | Hash of the tracking code for an **anonymous** report | No client access. The raw code is never stored |
| `report_assignments` | Who is assigned, with history. One active assignment per report | Admins write. Assignee sees own rows |
| `report_updates` | Timeline of status changes, notes, evidence and clarification requests | Student-authored rows never store a student ID |
| `report_attachments` | Evidence metadata. Files live in a private Storage bucket | Student uploads are not attributed to the uploader |
| `notifications` | In-app notices per recipient | Messages never include tracking codes |
| `ai_assessments` | AI category/priority suggestions and the human decision | Stores hashed input, not report text |
| `suggestion_analyses` | Admin-run theme analysis over suggestions | Themes are paraphrases with counts. No identities |
| `audit_log` | Record of administrative actions | Admin-only read |

## Status lifecycle

| From | To | Who | Rule |
|---|---|---|---|
| (new) | `submitted` | System | Created on submission |
| `submitted` | `under_review` | Admin | On pickup |
| `under_review` | `approved` | Admin | |
| `under_review` | `rejected` | Admin | Requires a reason |
| `under_review` | `needs_information` | Admin | Requires a question |
| `needs_information` | `under_review` | Student | Student responds |
| `approved` | `assigned` | Admin | Creates an active assignment |
| `assigned` | `in_progress` | Assignee | |
| `in_progress` | `resolved` | Assignee | Completion evidence required |
| `resolved` | `closed` | Admin | Confirms resolution |
| `resolved` | `in_progress` | Admin | Reopen |

Suggestions follow the same path, but skip `assigned`, `in_progress` and `resolved`. An admin can move them to `approved` and then `closed`.

## Key design decisions
1. **Anonymity by structure.** Identity lives in its own table, `report_reporters`. Staff who can read `reports` and assigned updates cannot see the reporter, because the identity is not in those rows. Anonymous reports never create a `report_reporters` row.
2. **Tracking codes.** The server generates a high-entropy code (about 80 bits, shown once). It stores only `HMAC-SHA256(code, server_pepper)`. Lookups use a rate-limited endpoint.
3. **Writes go through Express.** Clients get read access only, enforced by RLS. The API uses the service-role key and performs its own authorization checks. The schema revokes direct writes from `anon` and `authenticated`.
4. **AI is advisory.** `ai_assessments.human_decision` starts as `pending`. Priority on `reports` is set only by a human.
5. **Minimal retention.** Assessments store an input hash, not the text. Audit details contain IDs and status values, never personal content.

## Items to confirm before implementation
- School email domain restriction (enforced in Supabase Auth settings and checked by the API).
- Account deletion: `report_reporters` uses a restrictive foreign key, so deletion needs a process that detaches or anonymizes those reports first.
- Retention periods for `audit_log`, `notifications` and attachments.
- Where rate-limit counters live (Express memory for the demo, or a table later).
