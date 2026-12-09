import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { apiRequest } from '../lib/api.js';

const AuthContext = createContext(null);

// status: 'loading' | 'signed-out' | 'ready' | 'error'
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);

  const loadProfile = useCallback(async () => {
    setStatus('loading');
    try {
      const { user } = await apiRequest('/api/me');
      setProfile(user);
      setError(null);
      setStatus('ready');
    } catch (err) {
      setProfile(null);
      setError(err.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    // INITIAL_SESSION fires once on load, then on every sign-in and sign-out.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        loadProfile();
      } else {
        setProfile(null);
        setError(null);
        setStatus('signed-out');
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });

  const signUp = ({ email, password, displayName, schoolId }) =>
    supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName, school_id: schoolId } },
    });

  const signOut = () => supabase.auth.signOut();

  return (
    <AuthContext.Provider
      value={{ session, profile, status, error, signIn, signUp, signOut, reload: loadProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
