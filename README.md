# CampusVoice

**Your voice. Your campus. Your improvement.**

CampusVoice is a school issue reporting and suggestion management platform built with React, Node.js, Express and Supabase.

## Project status
Phase 2 — Architecture, ERD, schema and RLS completed. See:
- [`docs/plan.md`](docs/plan.md)
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/erd.md`](docs/erd.md), [`docs/schema.sql`](docs/schema.sql), [`docs/sample.json`](docs/sample.json)

## Technology
- React + Vite
- Node.js + Express
- Supabase PostgreSQL, Auth and Storage
- Vercel frontend deployment
- Render API deployment

## Development
The uploaded starter is a React/Vite frontend template. Install dependencies and run:

```bash
npm install
npm run dev
```

The Express backend, Supabase schema and application features will be added in subsequent phases.

## SDG alignment
- Primary: SDG 4 — Quality Education
- Secondary: SDG 16 — Peace, Justice and Strong Institutions

## Privacy note
Anonymous reports are designed to hide the student's profile from ordinary school report viewers. The system must clearly explain the limits of anonymity and protect tracking codes and infrastructure logs.

## Local setup (Phase 3)

### 1. Supabase
1. Create a project at supabase.com.
2. In the SQL editor, run `docs/schema.sql` once, from top to bottom, then `docs/migrations/002_dashboard_functions.sql`.
3. Copy the project URL, publishable key and service-role key from the project's API settings.
4. In Authentication settings, restrict sign-ups to your school email domain.

### 2. API (Express)
```bash
cd server
cp .env.example .env        # then fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev                  # http://localhost:4000
```
Checks:
- `GET http://localhost:4000/api/health` should return `status: ok`.
- `GET http://localhost:4000/api/health/db` should return `database: reachable` once the schema is in place.

### 3. Frontend (React)
```bash
cp .env.example .env         # then fill in the VITE_ values
npm install
npm run dev                  # http://localhost:5173
```

Only the publishable key goes in the frontend. The service-role key stays in `server/.env`.
