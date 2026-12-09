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
