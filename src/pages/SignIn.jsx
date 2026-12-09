import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY_FORM = { email: '', password: '', displayName: '', schoolId: '' };

export default function SignIn() {
  const { signIn, signUp, status } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  if (status === 'ready') {
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }

  const isSignUp = mode === 'signup';

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await signUp({
          email: form.email.trim(),
          password: form.password,
          displayName: form.displayName.trim(),
          schoolId: form.schoolId.trim(),
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setNotice('Check your school email to confirm your account, then sign in.');
        }
      } else {
        const { error: signInError } = await signIn(form.email.trim(), form.password);
        if (signInError) setError('Email or password is incorrect.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <h1>{isSignUp ? 'Create your account' : 'Sign in'}</h1>
      <p>Use your school email address.</p>

      <form onSubmit={handleSubmit} noValidate={false}>
        {isSignUp && (
          <>
            <label>
              Full name
              <input name="displayName" value={form.displayName} onChange={updateField} required maxLength={100} autoComplete="name" />
            </label>
            <label>
              Student ID
              <input name="schoolId" value={form.schoolId} onChange={updateField} required maxLength={40} />
            </label>
          </>
        )}

        <label>
          School email
          <input name="email" type="email" value={form.email} onChange={updateField} required autoComplete="email" />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={updateField}
            required
            minLength={8}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
          />
        </label>

        {error && <p role="alert" className="error">{error}</p>}
        {notice && <p role="status" className="notice">{notice}</p>}

        <button type="submit" disabled={busy}>
          {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(isSignUp ? 'signin' : 'signup');
          setError(null);
          setNotice(null);
          setForm(EMPTY_FORM);
        }}
      >
        {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
    </main>
  );
}
