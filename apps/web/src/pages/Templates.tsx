import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type TemplateSummary = {
    id: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    requiresConnection: boolean;
    nodes: number;
    edges: number;
};

type Project = { id: string; name: string };
type Connection = { id: string; name: string; database_name: string };

export default function Templates() {
    const { authFetch } = useAuth();
    const navigate = useNavigate();
    const [templates, setTemplates] = useState<TemplateSummary[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [connections, setConnections] = useState<Connection[]>([]);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        const [tRes, pRes, cRes] = await Promise.all([
            authFetch('/api/templates'),
            authFetch('/api/projects'),
            authFetch('/api/connections'),
        ]);
        if (tRes.ok) setTemplates((await tRes.json()).templates ?? []);
        if (pRes.ok) setProjects((await pRes.json()).projects ?? []);
        if (cRes.ok) setConnections((await cRes.json()).connections ?? []);
    }, [authFetch]);

    useEffect(() => {
        load();
    }, [load]);

    async function applyTemplate(t: TemplateSummary) {
        setError('');
        setBusyId(t.id);

        let connectionId: string | undefined;
        if (t.requiresConnection) {
            if (!connections.length) {
                setBusyId(null);
                setError(
                    'This template needs a PostgreSQL connection. Add one on the Connections page first, then come back.'
                );
                return;
            }
            connectionId = connections[0].id;
        }

        const res = await authFetch(`/api/templates/${t.id}/apply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                // No projectId → will create a new project named after the template
                connectionId,
                workflowName: `${t.name} flow`,
            }),
        });

        setBusyId(null);

        if (!res.ok) {
            const d = await res.json().catch(() => ({}));
            setError(d.error ?? 'Failed to apply template');
            return;
        }

        const data = await res.json();
        navigate(`/designer/${data.workflow.id}`);
    }

    return (
        <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h2 style={{ margin: 0 }}>Templates</h2>
                    <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
                        Start with a working flow — click a template to create a new project with it pre-wired
                    </p>
                </div>
                <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                    ← Dashboard
                </Link>
            </div>

            {error && (
                <div
                    style={{
                        background: '#7f1d1d',
                        border: '1px solid #ef4444',
                        color: '#fecaca',
                        padding: '10px 14px',
                        borderRadius: 8,
                        marginBottom: 20,
                        fontSize: 13,
                    }}
                >
                    {error}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
                {templates.map((t) => (
                    <div
                        key={t.id}
                        style={{
                            background: '#111927',
                            border: '1px solid #1e2c40',
                            borderRadius: 12,
                            padding: 20,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            minHeight: 240,
                        }}
                    >
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                                <span style={{ fontSize: 28 }}>{t.icon}</span>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t.name}</div>
                                    <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 0.6 }}>
                                        {t.category.toUpperCase()}
                                    </div>
                                </div>
                            </div>
                            <p style={{ color: '#94a3b8', fontSize: 13, lineHeight: 1.55, marginTop: 8 }}>
                                {t.description}
                            </p>
                            <div style={{ display: 'flex', gap: 12, marginTop: 12, fontSize: 12, color: '#64748b' }}>
                                <span>{t.nodes} nodes</span>
                                <span>{t.edges} connections</span>
                                {t.requiresConnection && (
                                    <span style={{ color: '#fbbf24' }}>● needs DB connection</span>
                                )}
                            </div>
                        </div>

                        <div style={{ marginTop: 16 }}>
                            <button
                                className="primary"
                                disabled={busyId === t.id}
                                onClick={() => applyTemplate(t)}
                                style={{ width: '100%' }}
                            >
                                {busyId === t.id ? 'Creating flow...' : 'Use template →'}
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}