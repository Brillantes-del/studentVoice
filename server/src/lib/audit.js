import { adminClient } from './supabase.js';

// Writes an audit record for an administrative action.
// Fails loudly: if the audit row cannot be written, the caller gets an error.
export async function writeAudit({ actorId, action, entityType, entityId, details = {} }) {
  const { error } = await adminClient.from('audit_log').insert({
    actor_id: actorId ?? null,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    details,
  });
  if (error) {
    throw new Error(`Audit write failed for action ${action}: ${error.message}`);
  }
}
