# CampusVoice — Phase 1: Project Plan

## 1. Project identity
- **Project name:** CampusVoice
- **Tagline:** Your voice. Your campus. Your improvement.
- **Project type:** Full-stack school issue reporting and suggestion management web application
- **Primary SDG:** SDG 4 — Quality Education
- **Secondary SDG:** SDG 16 — Peace, Justice and Strong Institutions
- **Technology:** React + Vite, Node.js + Express, Supabase (PostgreSQL, Auth, Storage)
- **Deployment target:** Vercel (frontend), Render (API), Supabase (managed backend services/database)

## 2. Project overview
CampusVoice provides a centralized platform where authenticated students can report school facility issues and other campus concerns, or submit suggestions for school improvement. School administrators review reports, set priorities, assign work to appropriate personnel, and publish progress updates. Students can follow the status of their submissions.

The platform supports both identified and anonymous-to-school reports. An identified report is associated with the student's profile and visible to authorized staff. An anonymous report does not expose or store the student's profile identifier in the report record; the student receives a private tracking code to check progress. Authentication is still required to reduce spam and ensure that only eligible students can submit. The interface and privacy notice must explain that anonymity is from school report viewers, not a guarantee against infrastructure-level logs or legal disclosure.

## 3. SDG alignment
### Primary: SDG 4 — Quality Education
CampusVoice supports the aim of safe, inclusive and effective learning environments by giving students a structured way to report problems affecting classrooms, facilities, equipment and access to learning resources. Its closest conceptual alignment is Target 4.a, which concerns safe, non-violent, inclusive and effective learning environments.

Official reference: https://sdgs.un.org/goals/goal4

### Secondary: SDG 16 — Peace, Justice and Strong Institutions
CampusVoice supports accountable and transparent school-level processes by recording report status, staff assignments, decisions and updates. It also gives students a channel to participate in decisions affecting their campus. Its conceptual alignment is with Targets 16.6 (effective, accountable and transparent institutions) and 16.7 (responsive, inclusive and participatory decision-making).

Official reference: https://sdgs.un.org/goals/goal16

These are project contributions and alignment claims, not a claim that the application alone achieves the global SDG targets.

## 4. Problem statement
Students may communicate school facility problems and improvement ideas through verbal reports, paper forms, group chats or direct messages. These scattered channels can make it difficult for school personnel to consolidate concerns, identify urgent issues, assign responsibility, communicate progress and maintain a searchable history. Students may also be unsure whether their concern was received or acted upon.

CampusVoice addresses this gap through one organized reporting and suggestion workflow. It enables students to submit and track concerns while authorized school staff review, prioritize, assign and update them.

## 5. Project objectives
1. Provide a centralized, accessible channel for student issue reports and suggestions.
2. Allow students to submit identified or anonymous-to-school reports.
3. Help administrators categorize, review, prioritize and assign reports.
4. Let assigned personnel update progress and provide resolution evidence.
5. Keep a time-stamped history of report status changes and staff actions.
6. Provide dashboards and summaries that help administrators identify recurring concerns.
7. Use AI to suggest report categories/priorities and summarize recurring suggestion themes, with staff retaining final decision-making authority.

## 6. Intended users and permissions
### Student
- Sign in using school email or student ID.
- Submit facility/ campus issue reports and suggestions.
- Add category, location, description and optional photo evidence.
- Choose identified or anonymous-to-school submission.
- View and track own submissions; anonymous submissions are tracked using a private code.
- Receive status updates and staff responses.

### Administrator
- View and manage incoming reports.
- Review, accept, reject or request clarification with a reason.
- Set or confirm priority.
- Assign reports to maintenance personnel or another responsible unit.
- Update categories, locations and report status where authorized.
- View dashboard metrics, recurring issues and suggestion analysis.
- Manage user roles and report categories.

### Maintenance personnel / assigned staff
- View only reports assigned to them (and any explicitly authorized queue).
- Update work status and add notes.
- Upload completion evidence.
- Mark work as completed for administrator review.

## 7. Functional requirements
- **FR-01 Authentication:** users must authenticate before submitting; support school email and student-ID-based sign-in.
- **FR-02 Role access:** enforce student, administrator and personnel permissions on the server/API and database.
- **FR-03 Issue submission:** students can submit a title, description, category, campus location, optional image and privacy choice.
- **FR-04 Suggestion submission:** students can submit improvement ideas separately from maintenance issues.
- **FR-05 Anonymous mode:** anonymous-to-school reports must not expose the student's profile to report viewers; issue a secure tracking code.
- **FR-06 Student tracking:** students can view report status and updates; anonymous reports use the tracking code.
- **FR-07 Review workflow:** admins can review, request clarification, accept or reject with a reason.
- **FR-08 Assignment:** admins can assign an accepted issue to authorized personnel.
- **FR-09 Progress updates:** assigned personnel can post updates and upload evidence.
- **FR-10 Status history:** record who changed a status, what changed and when, subject to privacy rules.
- **FR-11 Notifications:** notify relevant users when report status or assignment changes.
- **FR-12 Search/filter:** filter reports by status, category, location, date, priority and assignment.
- **FR-13 Dashboard:** show counts and trends for submitted, under-review, assigned, in-progress and resolved reports.
- **FR-14 AI report assistance:** suggest a category and priority from the report text; never automatically approve, reject or dispatch an urgent safety response.
- **FR-15 AI suggestion analysis:** group similar suggestions, summarize recurring themes and show frequency; administrators verify the analysis.
- **FR-16 Admin controls:** manage categories, locations, accounts/roles and report assignments.

## 8. Non-functional requirements
- Responsive layout for desktop, tablet and mobile.
- Validate and sanitize all input on the server.
- Use HTTPS in deployment and keep secrets in environment variables.
- Never expose Supabase service-role keys or AI provider keys in React.
- Apply Supabase Row Level Security (RLS) and API authorization checks.
- Restrict image type and size; use private storage where evidence is sensitive.
- Provide clear loading, empty, success and error states.
- Keep an audit trail for administrative actions.
- Use accessible labels, readable contrast and keyboard-friendly controls.
- AI outputs are advisory; staff make final decisions.
- Do not send student identity, contact details or sensitive image metadata to an AI provider. Minimize text sent to AI and disclose the use of AI in the privacy notice.

## 9. Report categories and statuses
Suggested categories:
- Classroom furniture and fixtures
- Electrical and lighting
- Water, plumbing and sanitation
- Cleanliness and waste
- Laboratory and computer equipment
- Internet and connectivity
- Campus safety and accessibility
- Other
- Suggestion (separate submission type)

Suggested workflow:
`Submitted → Under Review → Approved → Assigned → In Progress → Resolved`

Additional terminal/exception statuses:
- `Rejected` (requires reason)
- `Needs Information` (student can respond)
- `Closed` (admin closes after resolution confirmation or policy-defined period)

Priority values: `Low`, `Medium`, `High`, `Urgent`. AI may recommend a priority, but an authorized administrator confirms it. Reports involving immediate danger should display an instruction to contact school authorities/emergency services directly; the app is not an emergency response channel.

## 10. Scope
### In scope for the capstone
- School email/student-ID login.
- Student, administrator and personnel roles.
- Identified and anonymous-to-school reports.
- Issue and suggestion submission.
- Photo evidence uploads.
- Report review, assignment and status tracking.
- Notifications/in-app updates.
- Admin dashboards, search, filters and basic analytics.
- AI category/priority suggestions.
- AI clustering/summarization of suggestion themes.
- REST API, API tests, documentation and deployment.

### Out of scope for the initial version
- Native Android/iOS applications.
- Integration with the school's official student information system unless API access is provided.
- Automated emergency dispatch or emergency response guarantees.
- AI making final decisions or automatically closing reports.
- Public exposure of student reports or personal information.
- Complex inventory, procurement, budgeting or contractor payment modules.
- Real-time chat between students and staff.

## 11. Privacy and anonymous-report design
- All submitters authenticate with an approved student account.
- Identified reports store the student's profile ID and are visible only to authorized roles and the submitting student.
- Anonymous-to-school reports should not store the student's profile ID in the report row. The server creates a high-entropy tracking secret; only a hash is stored with the report. The raw code is shown once to the student.
- Anonymous report status can be retrieved using the tracking code through a rate-limited endpoint.
- Do not put tracking codes in URLs, analytics, logs or notification previews.
- Explain clearly that anonymous means hidden from ordinary school report viewers; platform infrastructure may still process security logs.
- Do not include reporter identity in AI prompts or suggestion-analysis exports.

## 12. AI feature requirements
### A. Report classification and priority assistance
Input: report title and description, optionally normalized category/location labels.
Output: suggested category, suggested priority, short rationale and confidence/uncertainty.
Rules: server-side AI call only; validate output against allowed values; show as a suggestion to admin; admin can override; log model result and human decision without retaining unnecessary personal data.

### B. Suggestion analysis
Input: suggestion text with identifiers removed.
Output: recurring themes, concise summaries, frequency counts and representative paraphrases.
Rules: only authorized admin can run/view analysis; do not expose individual student identities; show that AI-generated themes require human review.

AI provider/model will be selected during implementation. The AI provider key must remain on the Express server.

## 13. Proposed database entities
- `profiles`: user profile, school ID, display name, role, account status.
- `categories`: report categories.
- `campus_locations`: buildings, rooms and campus areas.
- `reports`: issue/suggestion content, type, status, priority, privacy mode, optional identified reporter ID.
- `report_attachments`: storage paths and metadata for evidence.
- `report_assignments`: assigned personnel and assignment history.
- `report_updates`: status changes, notes and timestamps.
- `notifications`: recipient, message, read state and timestamp.
- `anonymous_tracking`: report ID and hashed tracking secret (or equivalent secure columns/table).
- `ai_assessments`: AI suggestions, model metadata and human override, with minimized content.

Final columns, constraints, indexes and RLS policies will be specified in Phase 2 database design.

## 14. High-level architecture
1. React/Vite renders the student, administrator and personnel interfaces.
2. React calls the Express REST API over HTTPS.
3. Express validates requests, verifies Supabase access tokens, enforces role permissions and runs business logic.
4. Supabase Auth manages identity; PostgreSQL stores application data; Supabase Storage stores report evidence.
5. Row Level Security provides an additional database protection layer.
6. Express calls the selected AI provider for classification and suggestion analysis; AI secrets remain server-side.
7. Vercel hosts the React frontend; Render hosts the Express API; Supabase hosts database, Auth and Storage.

## 15. Success criteria
The initial release is successful when:
- An eligible student can sign in using school email or student ID.
- A student can submit both an identified and an anonymous-to-school report.
- An anonymous report can be tracked without revealing the student profile to ordinary staff report views.
- An administrator can review, prioritize and assign an issue.
- Assigned personnel can update progress and submit resolution evidence.
- Students can see the status and history of their own reports.
- AI can suggest report categories/priorities and summarize recurring suggestion themes.
- Unauthorized users cannot read or modify reports through direct API requests.
- The deployed app and API tests work, and required documentation is available.

## 16. Starter project assessment
The uploaded `capstoneproject.zip` is a React 19 + Vite starter. It contains the standard Vite demo screen and styling, `package.json`, `vite.config.js`, and the `src` entry files. It does not yet contain CampusVoice features, Express backend, Supabase configuration, database schema or application documentation. The existing React/Vite project will be retained as the frontend foundation; the Express API and Supabase integration will be added in later phases.

## 17. Proposed build sequence
1. Phase 1 — project planning and requirements (this document).
2. Phase 2 — system architecture details, ERD, database schema and RLS policies.
3. Phase 3 — project setup, environment configuration and Supabase connection.
4. Phase 4 — authentication and role-based access.
5. Phase 5 — student reporting and suggestion workflows.
6. Phase 6 — admin and personnel workflows.
7. Phase 7 — notifications, dashboards and analytics.
8. Phase 8 — AI features.
9. Phase 9 — testing, security review and `api.http`.
10. Phase 10 — UI/UX refinement and accessibility.
11. Phase 11 — deployment.
12. Phase 12 — README, prompt log, Git history/tag and demo videos.
