-- CampusVoice — Phase 2 database schema (Supabase / PostgreSQL 15+)
-- Run once in the Supabase SQL editor, top to bottom.

create extension if not exists pgcrypto;

-- ============================================================
-- 1. Enums
-- ============================================================
create type user_role as enum ('student', 'admin', 'personnel');
create type account_status as enum ('active', 'suspended');
create type report_type as enum ('issue', 'suggestion');
create type privacy_mode as enum ('identified', 'anonymous');
create type report_status as enum (
  'submitted', 'under_review', 'needs_information', 'rejected',
  'approved', 'assigned', 'in_progress', 'resolved', 'closed'
);
create type report_priority as enum ('low', 'medium', 'high', 'urgent');
create type ai_decision as enum ('pending', 'accepted', 'overridden', 'dismissed');
create type attachment_purpose as enum ('report_evidence', 'completion_evidence');

-- ============================================================
-- 2. Tables
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  school_id text unique,
  display_name text not null check (char_length(display_name) between 1 and 100),
  role user_role not null default 'student',
  account_status account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.campus_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  building text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, building)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  type report_type not null,
  title text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 2000),
  category_id uuid references public.categories (id),
  location_id uuid references public.campus_locations (id),
  privacy_mode privacy_mode not null,
  status report_status not null default 'submitted',
  priority report_priority,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint issue_requires_category check (type = 'suggestion' or category_id is not null),
  constraint issue_requires_location check (type = 'suggestion' or location_id is not null)
);

-- Only identified reports have a row here. Anonymous reports have none.
create table public.report_reporters (
  report_id uuid primary key references public.reports (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id)
);

-- Only anonymous reports have a row here. The raw code is never stored.
create table public.anonymous_tracking (
  report_id uuid primary key references public.reports (id) on delete cascade,
  tracking_hash bytea not null unique,
  created_at timestamptz not null default now(),
  last_lookup_at timestamptz
);

create table public.report_assignments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  assignee_id uuid not null references public.profiles (id),
  assigned_by uuid not null references public.profiles (id),
  assigned_at timestamptz not null default now(),
  released_at timestamptz
);

create table public.report_updates (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  author_id uuid references public.profiles (id),   -- staff only; null for system and students
  author_role user_role,                            -- role at the time; 'student' for reporter replies
  kind text not null check (kind in (
    'status_change', 'note', 'evidence', 'clarification_request',
    'student_response', 'assignment', 'priority_change'
  )),
  from_status report_status,
  to_status report_status,
  body text check (body is null or char_length(body) <= 2000),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  constraint no_student_author_id check (author_role is distinct from 'student' or author_id is null)
);

create table public.report_attachments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  purpose attachment_purpose not null,
  uploaded_by uuid references public.profiles (id),  -- staff completion evidence only
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at timestamptz not null default now(),
  constraint student_upload_unattributed check (purpose = 'completion_evidence' or uploaded_by is null)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  report_id uuid references public.reports (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.ai_assessments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  suggested_category_id uuid references public.categories (id),
  suggested_priority report_priority,
  rationale text check (char_length(rationale) <= 500),
  confidence numeric(3, 2) check (confidence between 0 and 1),
  model_name text not null,
  prompt_version text not null,
  input_hash text not null,
  human_decision ai_decision not null default 'pending',
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint decision_fields_match check ((human_decision = 'pending') = (decided_at is null))
);

create table public.suggestion_analyses (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles (id),
  suggestion_count int not null check (suggestion_count >= 0),
  date_from date,
  date_to date,
  themes jsonb not null default '[]'::jsonb,  -- [{theme, summary, count, paraphrases[]}], no identities
  model_name text not null,
  prompt_version text not null,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 3. Indexes
-- ============================================================
create index reports_type_status_idx on public.reports (type, status);
create index reports_category_idx on public.reports (category_id);
create index reports_location_idx on public.reports (location_id);
create index reports_created_idx on public.reports (created_at desc);
create unique index one_active_assignment_idx on public.report_assignments (report_id) where released_at is null;
create index assignments_by_assignee_idx on public.report_assignments (assignee_id) where released_at is null;
create index updates_report_idx on public.report_updates (report_id, created_at);
create index attachments_report_idx on public.report_attachments (report_id);
create index notifications_inbox_idx on public.notifications (recipient_id, read_at);
create index ai_report_idx on public.ai_assessments (report_id);
create index audit_entity_idx on public.audit_log (entity_type, entity_id);

-- ============================================================
-- 4. Helper functions (SECURITY DEFINER avoids recursive RLS checks)
-- ============================================================
create or replace function public.current_app_role()
returns user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_report_owner(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.report_reporters r
    where r.report_id = rid and r.reporter_id = auth.uid()
  );
$$;

create or replace function public.is_active_assignee(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.report_assignments a
    where a.report_id = rid and a.assignee_id = auth.uid() and a.released_at is null
  );
$$;

-- ============================================================
-- 5. Triggers
-- ============================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger reports_set_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- Create a profile for each new Auth user. Role is never read from user metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, school_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'school_id'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 6. Privilege lockdown: clients read, the API writes
-- ============================================================
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on public.anonymous_tracking from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ============================================================
-- 7. Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.campus_locations enable row level security;
alter table public.reports enable row level security;
alter table public.report_reporters enable row level security;
alter table public.anonymous_tracking enable row level security;
alter table public.report_assignments enable row level security;
alter table public.report_updates enable row level security;
alter table public.report_attachments enable row level security;
alter table public.notifications enable row level security;
alter table public.ai_assessments enable row level security;
alter table public.suggestion_analyses enable row level security;
alter table public.audit_log enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.current_app_role() = 'admin');
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- categories and locations: any signed-in user reads active rows; admins read all
create policy categories_select on public.categories for select to authenticated
  using (is_active or public.current_app_role() = 'admin');
create policy locations_select on public.campus_locations for select to authenticated
  using (is_active or public.current_app_role() = 'admin');

-- reports: owner, admin, or active assignee. Anonymous reports have no owner, so only admins and assignees see them.
create policy reports_select_owner on public.reports for select to authenticated
  using (public.is_report_owner(id));
create policy reports_select_admin on public.reports for select to authenticated
  using (public.current_app_role() = 'admin');
create policy reports_select_assignee on public.reports for select to authenticated
  using (public.is_active_assignee(id));

-- identity link: owner and admins only
create policy reporters_select on public.report_reporters for select to authenticated
  using (reporter_id = auth.uid() or public.current_app_role() = 'admin');

-- anonymous_tracking: no policies, so clients get nothing. Only the service role (Express) reads it.

-- assignments: admins see all, assignees see their own
create policy assignments_select on public.report_assignments for select to authenticated
  using (assignee_id = auth.uid() or public.current_app_role() = 'admin');

-- updates: admins all; assignees for their reports; owners only public entries
create policy updates_select_admin on public.report_updates for select to authenticated
  using (public.current_app_role() = 'admin');
create policy updates_select_assignee on public.report_updates for select to authenticated
  using (public.is_active_assignee(report_id));
create policy updates_select_owner on public.report_updates for select to authenticated
  using (is_public and public.is_report_owner(report_id));

-- attachments: admins and assignees see all; owners see their report's files
create policy attachments_select_admin on public.report_attachments for select to authenticated
  using (public.current_app_role() = 'admin');
create policy attachments_select_assignee on public.report_attachments for select to authenticated
  using (public.is_active_assignee(report_id));
create policy attachments_select_owner on public.report_attachments for select to authenticated
  using (public.is_report_owner(report_id));

-- notifications: recipients only
create policy notifications_select_own on public.notifications for select to authenticated
  using (recipient_id = auth.uid());
create policy notifications_update_own on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- AI assessments, theme analyses and audit log: admins only
create policy ai_assessments_admin on public.ai_assessments for select to authenticated
  using (public.current_app_role() = 'admin');
create policy suggestion_analyses_admin on public.suggestion_analyses for select to authenticated
  using (public.current_app_role() = 'admin');
create policy audit_log_admin on public.audit_log for select to authenticated
  using (public.current_app_role() = 'admin');

-- ============================================================
-- 8. Storage: private evidence bucket, no direct client access
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
-- No storage.objects policies: the API issues short-lived signed URLs after authorization checks.
