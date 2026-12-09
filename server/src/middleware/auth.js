import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';

// Verifies the Supabase access token, loads the caller's profile, and attaches req.user.
export async function requireAuth(req, res, next) {
  try {
    const match = (req.headers.authorization ?? '').match(/^Bearer\s+(.+)$/i);
    if (!match) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    }

    const { data: authData, error: authError } = await adminClient.auth.getUser(match[1]);
    if (authError || !authData?.user) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Your session is invalid or has expired.');
    }

    const { data: profile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, role, account_status, display_name')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      throw new HttpError(403, 'NO_PROFILE', 'No CampusVoice profile exists for this account.');
    }
    if (profile.account_status !== 'active') {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.');
    }

    req.user = {
      id: profile.id,
      role: profile.role,
      displayName: profile.display_name,
    };
    next();
  } catch (err) {
    next(err);
  }
}

// Use after requireAuth. Checks the role on the server. Hiding a button in React is not security.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
    }
    next();
  };
}
