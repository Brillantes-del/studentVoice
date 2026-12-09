import { adminClient } from './supabase.js';
import { HttpError } from './errors.js';
import { writeAudit } from './audit.js';

export const STATUSES = [
  'submitted', 'under_review', 'needs_information', 'rejected',
  'approved', 'assigned', 'in_progress', 'resolved', 'closed',
];
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

export const STATUS_TEXT = {
  submitted: 'Submitted',
  under_review: 'Under review',
  needs_information: 'More information needed',
  rejected: 'Not accepted',
  approved: 'Approved',
  assigned: 'Assigned',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

// Every allowed status change. Anything not listed is refused.
// reason: a message is required. issueOnly and suggestionOnly limit a rule to one report type.
// The student's reply (needs_information -> under_review) is handled in the student routes.
export const TRANSITIONS = [
  { from: 'submitted', to: 'under_review', roles: ['admin'] },
  { from: 'under_review', to: 'approved', roles: ['admin'] },
  { from: 'under_review', to: 'rejected', roles: ['admin'], reason: true },
  { from: 'under_review', to: 'needs_information', roles: ['admin'], reason: true },
  { from: 'needs_information', to: 'under_review', roles: ['student'] },
  { from: 'rejected', to: 'under_review', roles: ['admin'], reason: true },
  { from: 'approved', to: 'assigned', roles: ['admin'], issueOnly: true },
  { from: 'approved', to: 'closed', roles: ['admin'], suggestionOnly: true },
  { from: 'assigned', to: 'in_progress', roles: ['personnel'], issueOnly: true },
  { from: 'in_progress', to: 'resolved', roles: ['personnel'], issueOnly: true, reason: true },
  { from: 'resolved', to: 'closed', roles: ['admin'] },
  { from: 'resolved', to: 'in_progress', roles: ['admin'], reason: true },
];

export function findTransition(report, to, role) {
  const isSuggestion = report.type === 'suggestion';
  return (
    TRANSITIONS.find(
      (t) =>
        t.from === report.status &&
        t.to === to &&
        t.roles.includes(role) &&
        !(t.issueOnly && isSuggestion) &&
        !(t.suggestionOnly && !isSuggestion)
    ) ?? null
  );
}

// Strips characters that would change the search pattern or the filter syntax.
// Statuses from which an issue can be (re)assigned. In-progress reports can be reassigned
// when the assignee has been removed or suspended.
export function isAssignableStatus(status) {
  return ['approved', 'assigned', 'in_progress'].includes(status);
}

export function sanitizeSearch(value) {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[%_*(),]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  return cleaned || null;
}

const CORE_FIELDS =
  'id, type, title, description, status, priority, privacy_mode, created_at, updated_at, ' +
  'category:categories(name), location:campus_locations(name, building)';
const UPDATE_FIELDS = 'id, kind, from_status, to_status, body, author_role, is_public, created_at';

// profiles has two foreign keys from report_assignments, so the embed names the one used here.
export async function activeAssignees(reportIds) {
  if (reportIds.length === 0) return {};
  const { data, error } = await adminClient
    .from('report_assignments')
    .select('report_id, assignee:profiles!assignee_id(id, display_name)')
    .in('report_id', reportIds)
    .is('released_at', null);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((row) => [row.report_id, row.assignee]));
}

async function loadCore(reportId) {
  const { data, error } = await adminClient
    .from('reports')
    .select(CORE_FIELDS)
    .eq('id', reportId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');
  return data;
}

async function loadUpdates(reportId) {
  const { data, error } = await adminClient
    .from('report_updates')
    .select(UPDATE_FIELDS)
    .eq('report_id', reportId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// Admin view: includes the reporter's identity for identified reports only.
export async function getStaffReport(reportId) {
  const report = await loadCore(reportId);

  const { data: link, error: linkError } = await adminClient
    .from('report_reporters')
    .select('reporter_id')
    .eq('report_id', reportId)
    .maybeSingle();
  if (linkError) throw linkError;

  let reporter = null;
  if (link) {
    const { data: profile, error: profileError } = await adminClient
      .from('profiles')
      .select('display_name, school_id')
      .eq('id', link.reporter_id)
      .maybeSingle();
    if (profileError) throw profileError;
    reporter = profile;
  }

  const assignees = await activeAssignees([reportId]);
  return {
    report,
    reporter,
    assignee: assignees[reportId] ?? null,
    updates: await loadUpdates(reportId),
  };
}

// Personnel view: never includes the reporter.
export async function getAssignedReport(reportId) {
  const report = await loadCore(reportId);
  return { report, updates: await loadUpdates(reportId) };
}

async function notify(recipientId, reportId, message) {
  const { error } = await adminClient
    .from('notifications')
    .insert({ recipient_id: recipientId, report_id: reportId, message });
  if (error) throw error;
}

// Anonymous reports have no reporter row, so they produce no notification.
async function notifyReporter(reportId, status) {
  const { data: link, error } = await adminClient
    .from('report_reporters')
    .select('reporter_id')
    .eq('report_id', reportId)
    .maybeSingle();
  if (error) throw error;
  if (!link) return;
  await notify(link.reporter_id, reportId, `Your report is now: ${STATUS_TEXT[status]}.`);
}

export async function assertActiveAssignee(reportId, userId) {
  const { data, error } = await adminClient
    .from('report_assignments')
    .select('id')
    .eq('report_id', reportId)
    .eq('assignee_id', userId)
    .is('released_at', null)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'NOT_FOUND', 'Assignment not found.');
}

export async function applyTransition({ reportId, to, actor, reason = null, isPublic = true }) {
  const report = await loadCore(reportId);
  const rule = findTransition(report, to, actor.role);
  if (!rule) {
    throw new HttpError(409, 'INVALID_TRANSITION', `A report cannot move from ${STATUS_TEXT[report.status]} to ${STATUS_TEXT[to]}.`);
  }
  if (rule.reason && !reason) {
    throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', {
      reason: 'A message is required for this change.',
    });
  }

  // Optimistic check: the update only applies if the status is still what we read.
  const { data: updated, error: updateError } = await adminClient
    .from('reports')
    .update({ status: to })
    .eq('id', reportId)
    .eq('status', report.status)
    .select('id');
  if (updateError) throw updateError;
  if (!updated || updated.length === 0) {
    throw new HttpError(409, 'CONFLICT', 'The report changed while you were working. Refresh and try again.');
  }

  const { error: insertError } = await adminClient.from('report_updates').insert({
    report_id: reportId,
    author_id: actor.id,
    author_role: actor.role,
    kind: 'status_change',
    from_status: report.status,
    to_status: to,
    body: reason,
    is_public: isPublic,
  });
  if (insertError) throw insertError;

  await writeAudit({
    actorId: actor.id,
    action: 'report.status_changed',
    entityType: 'report',
    entityId: reportId,
    details: { from: report.status, to },
  });
  await notifyReporter(reportId, to);
  return { from: report.status, to };
}

export async function assignReport({ reportId, assigneeId, actor, note = null }) {
  const report = await loadCore(reportId);
  if (report.type !== 'issue') {
    throw new HttpError(409, 'INVALID_STATE', 'Suggestions cannot be assigned.');
  }
  if (!isAssignableStatus(report.status)) {
    throw new HttpError(409, 'INVALID_STATE', 'Only approved reports can be assigned.');
  }

  const { data: assignee, error: assigneeError } = await adminClient
    .from('profiles')
    .select('id, role, account_status')
    .eq('id', assigneeId)
    .maybeSingle();
  if (assigneeError) throw assigneeError;
  if (!assignee || assignee.role !== 'personnel' || assignee.account_status !== 'active') {
    throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', {
      assignee_id: 'Choose an active maintenance staff member.',
    });
  }

  const { error: releaseError } = await adminClient
    .from('report_assignments')
    .update({ released_at: new Date().toISOString() })
    .eq('report_id', reportId)
    .is('released_at', null);
  if (releaseError) throw releaseError;

  const { error: assignError } = await adminClient.from('report_assignments').insert({
    report_id: reportId,
    assignee_id: assigneeId,
    assigned_by: actor.id,
  });
  if (assignError) throw assignError;

  if (report.status === 'approved') {
    await applyTransition({ reportId, to: 'assigned', actor });
  }

  // Internal entry: the assignee's identity stays out of the reporter's view.
  const { error: noteError } = await adminClient.from('report_updates').insert({
    report_id: reportId,
    author_id: actor.id,
    author_role: actor.role,
    kind: 'assignment',
    body: note,
    is_public: false,
  });
  if (noteError) throw noteError;

  await writeAudit({
    actorId: actor.id,
    action: 'report.assigned',
    entityType: 'report',
    entityId: reportId,
    details: { assignee_id: assigneeId },
  });
  await notify(assigneeId, reportId, 'A report has been assigned to you.');
}

export async function setPriority({ reportId, priority, actor }) {
  await loadCore(reportId);

  const { error: updateError } = await adminClient
    .from('reports')
    .update({ priority })
    .eq('id', reportId);
  if (updateError) throw updateError;

  const { error: noteError } = await adminClient.from('report_updates').insert({
    report_id: reportId,
    author_id: actor.id,
    author_role: actor.role,
    kind: 'priority_change',
    body: `Priority set to ${priority}.`,
    is_public: false,
  });
  if (noteError) throw noteError;

  await writeAudit({
    actorId: actor.id,
    action: 'report.priority_set',
    entityType: 'report',
    entityId: reportId,
    details: { priority },
  });
}

export async function addNote({ reportId, body, isPublic, actor }) {
  await loadCore(reportId);

  const { error } = await adminClient.from('report_updates').insert({
    report_id: reportId,
    author_id: actor.id,
    author_role: actor.role,
    kind: 'note',
    body,
    is_public: isPublic,
  });
  if (error) throw error;

  await writeAudit({
    actorId: actor.id,
    action: 'report.note_added',
    entityType: 'report',
    entityId: reportId,
    details: { is_public: isPublic },
  });
}
