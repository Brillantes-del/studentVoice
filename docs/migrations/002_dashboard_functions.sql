-- CampusVoice — Phase 7 dashboard aggregates.
-- Run once after docs/schema.sql. Each function is called only by the API (service role).

-- Clients must not call these directly, so execute rights are revoked from them.

create or replace function public.dashboard_status_counts()
returns table (status report_status, total bigint)
language sql stable security definer set search_path = public as $$
  select r.status, count(*)::bigint
  from public.reports r
  group by r.status;
$$;

create or replace function public.dashboard_category_counts()
returns table (category text, total bigint, open_total bigint)
language sql stable security definer set search_path = public as $$
  select
    coalesce(c.name, 'Suggestions (no category)') as category,
    count(*)::bigint as total,
    count(*) filter (where r.status not in ('rejected', 'closed'))::bigint as open_total
  from public.reports r
  left join public.categories c on c.id = r.category_id
  group by coalesce(c.name, 'Suggestions (no category)')
  order by total desc;
$$;

create or replace function public.dashboard_weekly_volume(weeks int default 12)
returns table (week_start date, submitted bigint, resolved bigint)
language sql stable security definer set search_path = public as $$
  with series as (
    select generate_series(
      date_trunc('week', now()) - ((weeks - 1) * interval '1 week'),
      date_trunc('week', now()),
      interval '1 week'
    ) as wk
  )
  select
    s.wk::date,
    (select count(*) from public.reports r where date_trunc('week', r.created_at) = s.wk)::bigint,
    (select count(*) from public.report_updates u
       where u.to_status = 'resolved' and date_trunc('week', u.created_at) = s.wk)::bigint
  from series s
  order by s.wk;
$$;

-- Days from submission to first 'resolved' entry, for resolutions in the last N days.
create or replace function public.dashboard_resolution_stats(days int default 30)
returns table (resolved_count bigint, avg_days numeric, median_days numeric)
language sql stable security definer set search_path = public as $$
  with first_resolved as (
    select u.report_id, min(u.created_at) as resolved_at
    from public.report_updates u
    where u.to_status = 'resolved'
    group by u.report_id
  ),
  recent as (
    select
      fr.resolved_at,
      extract(epoch from (fr.resolved_at - r.created_at)) / 86400.0 as days_taken
    from first_resolved fr
    join public.reports r on r.id = fr.report_id
    where fr.resolved_at >= now() - make_interval(days => days)
  )
  select
    count(*)::bigint,
    round(avg(days_taken)::numeric, 1),
    round((percentile_cont(0.5) within group (order by days_taken))::numeric, 1)
  from recent;
$$;

revoke execute on function public.dashboard_status_counts() from public, anon, authenticated;
revoke execute on function public.dashboard_category_counts() from public, anon, authenticated;
revoke execute on function public.dashboard_weekly_volume(int) from public, anon, authenticated;
revoke execute on function public.dashboard_resolution_stats(int) from public, anon, authenticated;

-- The API runs as service_role, so it needs explicit execute rights.
grant execute on function public.dashboard_status_counts() to service_role;
grant execute on function public.dashboard_category_counts() to service_role;
grant execute on function public.dashboard_weekly_volume(int) to service_role;
grant execute on function public.dashboard_resolution_stats(int) to service_role;
