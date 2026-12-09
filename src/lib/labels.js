export const STATUS_LABELS = {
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

export const TYPE_LABELS = { issue: 'Issue', suggestion: 'Suggestion' };

export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };

export const ROLE_LABELS = { admin: 'Administrator', personnel: 'Maintenance staff', student: 'Reporter' };

export function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
