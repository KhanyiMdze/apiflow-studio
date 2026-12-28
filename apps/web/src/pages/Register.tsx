import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Register() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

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
        <div style={{
            minHeight: 'calc(100vh - 53px)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', background: '#090e17', padding: 24,
        }}>
            <div style={{
                width: 390, background: '#111927', border: '1px solid #1e2c40',
                borderRadius: 12, padding: 28,
            }}>
                <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>Create your account</h2>
                <p style={{ color: '#64748b', fontSize: 13, marginBottom: 24 }}>
                    Start building visual APIs today
                </p>

                <form onSubmit={onSubmit}>
                    <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Display Name</label>
                    <input
                        required value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your name" style={{ marginBottom: 14 }}
                    />

                    <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Email</label>
                    <input
                        type="email" required value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com" style={{ marginBottom: 14 }}
                    />

                    <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Password</label>
                    <input
                        type="password" required minLength={6} value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters" style={{ marginBottom: 20 }}
                    />

                    {error && (
                        <div style={{
                            background: '#7f1d1d', color: '#fecaca', padding: '8px 12px',
                            borderRadius: 6, fontSize: 13, marginBottom: 14,
                        }}>
                            {error}
                        </div>
                    )}

                    <button type="submit" className="primary" disabled={busy} style={{ width: '100%', padding: 10 }}>
                        {busy ? 'Creating account...' : 'Create Account'}
                    </button>
                </form>

                <p style={{ marginTop: 20, fontSize: 13, color: '#64748b', textAlign: 'center' }}>
                    Already have an account? <Link to="/login" style={{ color: '#22d3ee' }}>Sign in</Link>
                </p>
            </div>
        </div>
    );
}