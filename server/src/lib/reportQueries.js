import { adminClient } from './supabase.js';

const STUDENT_REPORT_FIELDS =
  'id, type, title, description, status, privacy_mode, created_at, updated_at, ' +
  'category:categories(name), location:campus_locations(name, building)';

// Student-facing shape. Never includes priority, AI data, reporter IDs or internal notes.
export function toStudentReport(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    status: row.status,
    privacy_mode: row.privacy_mode,
    category: row.category?.name ?? null,
    location: row.location ? { name: row.location.name, building: row.location.building } : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function fetchStudentReport(reportId) {
  const { data, error } = await adminClient
    .from('reports')
    .select(STUDENT_REPORT_FIELDS)
    .eq('id', reportId)
    .maybeSingle();
  if (error) throw error;
  return data ? toStudentReport(data) : null;
}

// Only public entries. Author IDs are never selected.
export async function fetchPublicUpdates(reportId) {
  const { data, error } = await adminClient
    .from('report_updates')
    .select('kind, from_status, to_status, body, author_role, created_at')
    .eq('report_id', reportId)
    .eq('is_public', true)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// Records a student's reply and moves the report back to review.
export async function recordStudentResponse(reportId, body) {
  const { error: insertError } = await adminClient.from('report_updates').insert({
    report_id: reportId,
    author_id: null,
    author_role: 'student',
    kind: 'student_response',
    from_status: 'needs_information',
    to_status: 'under_review',
    body,
    is_public: true,
  });
  if (insertError) throw insertError;

  const { error: statusError } = await adminClient
    .from('reports')
    .update({ status: 'under_review' })
    .eq('id', reportId)
    .eq('status', 'needs_information');
  if (statusError) throw statusError;
}
