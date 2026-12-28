import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type AdminUser = {
    id: string;
    email: string;
    display_name: string;
    role: 'admin' | 'user';
    active: boolean;
    created_at: string;
    project_count: number;
    workflow_count: number;
};

type Stats = { users: number; projects: number; workflows: number; executions: number };

export default function Admin() {
    const { user, authFetch } = useAuth();
    const navigate = useNavigate();
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [msg, setMsg] = useState('');

    const loadAll = useCallback(async () => {
        const [uRes, sRes] = await Promise.all([
            authFetch('/api/admin/users'),
            authFetch('/api/admin/stats'),
        ]);
        if (uRes.ok) {
            const d = await uRes.json();
            setUsers(d.users ?? []);
        }
        if (sRes.ok) setStats(await sRes.json());
    }, [authFetch]);

    useEffect(() => {
        if (!user) return;
        if (user.role !== 'admin') {
            navigate('/dashboard');
            return;
        }
        loadAll();
    }, [user, navigate, loadAll]);

    async function toggleUser(id: string) {
        const res = await authFetch(`/api/admin/users/${id}/toggle`, { method: 'PATCH' });
        if (res.ok) {
            setMsg('User updated ✓');
            setTimeout(() => setMsg(''), 2000);
            loadAll();
        } else {
            const d = await res.json().catch(() => ({}));
            setMsg(d.message ?? 'Action failed');
        }
    }

    async function deleteUser(id: string) {
        if (!confirm('Delete this user and all their projects? This cannot be undone.')) return;
        const res = await authFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
        if (res.ok) {
            setMsg('User deleted ✓');
            setTimeout(() => setMsg(''), 2000);
            loadAll();
        } else {
            const d = await res.json().catch(() => ({}));
            setMsg(d.message ?? 'Delete failed');
        }
    }

    if (!user || user.role !== 'admin') return null;

    return (
        <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h2 style={{ margin: 0 }}>Admin Console</h2>
                    <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
                        Manage users and monitor platform activity
                    </p>
                </div>
                <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                    ← Back to Dashboard
                </Link>
            </div>

            {stats && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
                    {[
                        { label: 'Users', value: stats.users },
                        { label: 'Projects', value: stats.projects },
                        { label: 'Workflows', value: stats.workflows },
                        { label: 'Executions', value: stats.executions },
                    ].map((s) => (
                        <div key={s.label} style={{
                            background: '#111927', border: '1px solid #1e2c40',
                            borderRadius: 10, padding: 18,
                        }}>
                            <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 1 }}>{s.label.toUpperCase()}</div>
                            <div style={{ fontSize: 28, fontWeight: 700, color: '#22d3ee', marginTop: 6 }}>{s.value}</div>
                        </div>
                    ))}
                </div>
            )}

            {msg && (
                <div style={{
                    background: '#064e3b', border: '1px solid #10b981', color: '#a7f3d0',
                    padding: '8px 14px', borderRadius: 6, marginBottom: 16, fontSize: 13,
                }}>
                    {msg}
                </div>
            )}

            <div style={{
                background: '#111927', border: '1px solid #1e2c40', borderRadius: 10, overflow: 'hidden',
            }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                    <tr style={{ background: '#0d1420', textAlign: 'left' }}>
                        <th style={{ padding: 12, color: '#94a3b8' }}>User</th>
                        <th style={{ padding: 12, color: '#94a3b8' }}>Role</th>
                        <th style={{ padding: 12, color: '#94a3b8' }}>Projects</th>
                        <th style={{ padding: 12, color: '#94a3b8' }}>Workflows</th>
                        <th style={{ padding: 12, color: '#94a3b8' }}>Status</th>
                        <th style={{ padding: 12, color: '#94a3b8' }}>Actions</th>
                    </tr>
                    </thead>
                    <tbody>
                    {users.map((u) => (
                        <tr key={u.id} style={{ borderTop: '1px solid #1e2c40' }}>
                            <td style={{ padding: 12 }}>
                                <div style={{ fontWeight: 600 }}>{u.display_name}</div>
                                <div style={{ fontSize: 12, color: '#64748b' }}>{u.email}</div>
                            </td>
                            <td style={{ padding: 12 }}>
                  <span style={{
                      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
                      background: u.role === 'admin' ? '#1e3a5f' : '#1e2c40',
                      color: u.role === 'admin' ? '#7dd3fc' : '#94a3b8',
                  }}>
                    {u.role.toUpperCase()}
                  </span>
                            </td>
                            <td style={{ padding: 12 }}>{u.project_count}</td>
                            <td style={{ padding: 12 }}>{u.workflow_count}</td>
                            <td style={{ padding: 12 }}>
                  <span style={{ color: u.active ? '#34d399' : '#f87171', fontSize: 12, fontWeight: 500 }}>
                    {u.active ? '● Active' : '● Disabled'}
                  </span>
                            </td>
                            <td style={{ padding: 12 }}>
                                {u.id !== user.id ? (
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={() => toggleUser(u.id)} style={{ fontSize: 12, padding: '4px 10px' }}>
                                            {u.active ? 'Disable' : 'Enable'}
                                        </button>
                                        <button
                                            onClick={() => deleteUser(u.id)}
                                            style={{ fontSize: 12, padding: '4px 10px', borderColor: '#7f1d1d', color: '#fca5a5' }}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                ) : (
                                    <span style={{ fontSize: 12, color: '#475569' }}>— (you)</span>
                                )}
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}