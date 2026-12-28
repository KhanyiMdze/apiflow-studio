import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type Connection = {
    id: string;
    name: string;
    host: string;
    port: number;
    database_name: string;
    username: string;
    created_at: string;
};

export default function Connections() {
    const { authFetch } = useAuth();
    const [items, setItems] = useState<Connection[]>([]);
    const [form, setForm] = useState({
        name: '',
        host: 'localhost',
        port: 5432,
        database_name: '',
        username: '',
        password: '',
    });
    const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        const res = await authFetch('/api/connections');
        if (res.ok) {
            const d = await res.json();
            setItems(d.connections ?? []);
        }
    }, [authFetch]);

    useEffect(() => {
        load();
    }, [load]);

    async function create(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const res = await authFetch('/api/connections', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...form, port: Number(form.port) }),
        });
        const data = await res.json();
        setBusy(false);
        if (!res.ok) {
            setMsg({ text: data.message ?? data.error ?? 'Create failed', tone: 'err' });
            return;
        }
        setMsg({ text: 'Connection created ✓', tone: 'ok' });
        setForm({
            name: '',
            host: 'localhost',
            port: 5432,
            database_name: '',
            username: '',
            password: '',
        });
        await load();
    }

    async function test(id: string) {
        const res = await authFetch(`/api/connections/${id}/test`, { method: 'POST' });
        const d = await res.json().catch(() => ({}));
        if (res.ok) setMsg({ text: 'Connection OK ✓', tone: 'ok' });
        else setMsg({ text: d.message ?? 'Test failed', tone: 'err' });
    }

    async function remove(id: string) {
        if (!confirm('Delete this connection?')) return;
        const res = await authFetch(`/api/connections/${id}`, { method: 'DELETE' });
        if (res.ok) await load();
    }

    return (
        <div style={{ padding: 32, maxWidth: 900, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2 style={{ margin: 0 }}>Connections</h2>
                <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                    ← Dashboard
                </Link>
            </div>
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 24 }}>
                Manage external PostgreSQL databases that your workflows can query.
            </p>

            {msg && (
                <div
                    style={{
                        background: msg.tone === 'ok' ? '#064e3b' : '#7f1d1d',
                        color: msg.tone === 'ok' ? '#a7f3d0' : '#fecaca',
                        border: `1px solid ${msg.tone === 'ok' ? '#10b981' : '#ef4444'}`,
                        padding: '8px 14px',
                        borderRadius: 6,
                        marginBottom: 16,
                        fontSize: 13,
                    }}
                >
                    {msg.text}
                </div>
            )}

            <form
                onSubmit={create}
                style={{
                    background: '#111927',
                    border: '1px solid #1e2c40',
                    borderRadius: 10,
                    padding: 20,
                    marginBottom: 28,
                }}
            >
                <div style={{ fontSize: 12, color: '#64748b', letterSpacing: 1, marginBottom: 12 }}>
                    ADD NEW CONNECTION
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Name
                        </label>
                        <input
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="Acme Store DB"
                            required
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Host
                        </label>
                        <input
                            value={form.host}
                            onChange={(e) => setForm({ ...form, host: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Port
                        </label>
                        <input
                            type="number"
                            value={form.port}
                            onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
                            required
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Database
                        </label>
                        <input
                            value={form.database_name}
                            onChange={(e) => setForm({ ...form, database_name: e.target.value })}
                            placeholder="acme_store_db"
                            required
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Username
                        </label>
                        <input
                            value={form.username}
                            onChange={(e) => setForm({ ...form, username: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                            Password
                        </label>
                        <input
                            type="password"
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            required
                        />
                    </div>
                </div>
                <div style={{ marginTop: 16 }}>
                    <button type="submit" className="primary" disabled={busy}>
                        {busy ? 'Testing & saving...' : 'Test & Save Connection'}
                    </button>
                </div>
            </form>

            <div style={{ display: 'grid', gap: 10 }}>
                {items.map((c) => (
                    <div
                        key={c.id}
                        style={{
                            background: '#111927',
                            border: '1px solid #1e2c40',
                            padding: 16,
                            borderRadius: 8,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <div>
                            <strong>{c.name}</strong>
                            <div style={{ color: '#64748b', fontSize: 12, fontFamily: 'monospace', marginTop: 4 }}>
                                {c.username}@{c.host}:{c.port}/{c.database_name}
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => test(c.id)} style={{ fontSize: 12 }}>
                                Test
                            </button>
                            <button
                                onClick={() => remove(c.id)}
                                style={{ fontSize: 12, borderColor: '#7f1d1d', color: '#fca5a5' }}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}