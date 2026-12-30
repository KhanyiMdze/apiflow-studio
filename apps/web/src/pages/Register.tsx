import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Handle Google redirect errors (if a token arrives here, log in and go to dashboard)
  useEffect(() => {
    const token = searchParams.get('token');
    const err = searchParams.get('error');

    if (token) {
      localStorage.setItem('apiflow_token', token);
      window.location.href = '/dashboard';
      return;
    }
    if (err) {
      setError(
        err === 'google_cancelled'
          ? 'Google sign-in was cancelled.'
          : err === 'account_disabled'
          ? 'Your account has been disabled. Contact admin.'
          : `Google sign-in failed: ${err}`
      );
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await register(email, password, displayName);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Registration failed');
      return;
    }
    navigate('/dashboard');
  }

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 53px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#090e17',
        padding: 24,
      }}
    >
      <div
        style={{
          width: 390,
          background: '#111927',
          border: '1px solid #1e2c40',
          borderRadius: 12,
          padding: 28,
        }}
      >
        <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>Create your account</h2>
        <p style={{ color: '#64748b', fontSize: 13, marginBottom: 24 }}>
          Start building visual APIs today
        </p>

        {/* Google Sign-Up button */}
        <a
          href="/api/auth/google"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            width: '100%',
            padding: '10px 14px',
            borderRadius: 8,
            background: '#ffffff',
            color: '#1f2937',
            fontWeight: 600,
            fontSize: 14,
            textDecoration: 'none',
            border: '1px solid #cbd5e1',
            marginBottom: 20,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          Continue with Google
        </a>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            margin: '4px 0 18px',
            color: '#475569',
            fontSize: 11,
          }}
        >
          <div style={{ flex: 1, height: 1, background: '#1e2c40' }} />
          OR
          <div style={{ flex: 1, height: 1, background: '#1e2c40' }} />
        </div>

        <form onSubmit={onSubmit}>
          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
            Display Name
          </label>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            style={{ marginBottom: 14 }}
          />

          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={{ marginBottom: 14 }}
          />

          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            style={{ marginBottom: 20 }}
          />

          {error && (
            <div
              style={{
                background: '#7f1d1d',
                color: '#fecaca',
                padding: '8px 12px',
                borderRadius: 6,
                fontSize: 13,
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="primary"
            disabled={busy}
            style={{ width: '100%', padding: 10 }}
          >
            {busy ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ marginTop: 20, fontSize: 13, color: '#64748b', textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#22d3ee' }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
