# CampusVoice — Deployment Runbook

Deploy in this order: Supabase, then the API on Render, then the frontend on Vercel, then the links between them. Complete each step before moving on.

## 1. Supabase (production project)
1. Create a new project. Choose a region near the school and save the database password.
2. SQL editor: run `docs/schema.sql`, then `docs/migrations/002_dashboard_functions.sql`. Both must finish without errors.
3. Authentication > Providers > Email: keep email sign-in on. Turn on email confirmation.
4. Authentication > Sign-up: restrict to the school's email domain if the project plan allows it. Otherwise enforce it in the API before launch (see security review, item 3).
5. Authentication > URL configuration: set the Site URL to the Vercel address (step 3). Add the same address under Redirect URLs.
6. Settings > API: copy the project URL, the publishable key, and the service-role key. The service-role key stays on the server only.
7. Check the password policy and session length. Turn on MFA for administrator accounts.

## 2. API on Render
1. New > Blueprint, and point it at this repository. Render reads `render.yaml`.
2. Enter the secrets when prompted: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TRACKING_PEPPER` (from `openssl rand -hex 32`), and `CORS_ORIGINS` (leave blank for now, fill in after step 3).
3. Deploy. Check `https://YOUR-API.onrender.com/api/health` returns `status: ok`.
4. Confirm `/api/health/db` returns 404. That confirms production mode.
5. Free and starter instances may sleep. Upgrade to a paid plan if the first request after a quiet period is too slow for users.

## 3. Frontend on Vercel
1. New project, import the repository, and leave the root directory as the project root.
2. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL` (the Render URL from step 2).
3. Deploy.
4. In `vercel.json`, replace `YOUR-API-HOST.onrender.com` in the Content-Security-Policy with the real Render host. Commit and redeploy.

## 4. Connect the pieces
1. Render: set `CORS_ORIGINS` to the Vercel URL, then redeploy the API.
2. Supabase: confirm the Site URL and Redirect URLs use the Vercel URL.

## 5. First administrator
The app cannot make its first admin, because role changes need an existing admin. Do this once in the Supabase SQL editor, after that user has signed up:

    update public.profiles set role = 'admin' where school_id = 'THEIR-STUDENT-OR-STAFF-ID';

Sign in as that user and create the other accounts from the Users page. Remove any test accounts afterwards.

## 6. Smoke test (production)
Run these in order, then check the expected result:
1. Sign up as a test student. Confirm the email. Sign in.
2. Submit an identified issue. It appears under My reports.
3. Submit an anonymous issue. Save the tracking code. Look it up on the Track page.
4. As admin: start review, request information, and confirm the student sees the request.
5. Student replies. Admin approves and assigns to a test staff account.
6. Staff starts work and marks it resolved. Admin confirms and closes.
7. Dashboard counts update. Notifications arrive for the student and the staff member.
8. Try a student opening an admin URL. Expect "You do not have access to this page."

Delete all test data before real users start.

## 7. Ongoing
- Watch Render and Supabase logs for errors after each deploy.
- Rotate `TRACKING_PEPPER` only with a plan, because it invalidates existing tracking codes.
- Keep the Node version pinned to 22 (`.nvmrc`).
- Run `cd server && npm test` and `npm audit --omit=dev` before each release.
