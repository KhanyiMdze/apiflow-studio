import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type Project = {
    id: string;
    name: string;
    description: string | null;
    created_at: string;
    updated_at: string;
    workflow_count: number;
};

export default function Dashboard() {
    const { user, authFetch } = useAuth();
    const [projects, setProjects] = useState<Project[]>([]);
    const [name, setName] = useState('');
    const navigate = useNavigate();

    const load = useCallback(async () => {
        const res = await authFetch('/api/projects');
        if (res.ok) {
            const data = await res.json();
            setProjects(data.projects ?? []);
        }
    }, [authFetch]);

    async function createProject() {
        if (!name.trim()) return;
        const res = await authFetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim() }),
        });
        if (res.ok) {
            setName('');
            await load();
        }
    }

    async function createWorkflow(projectId: string, e: React.MouseEvent) {
        e.stopPropagation();
        const res = await authFetch('/api/workflows', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ project_id: projectId, name: 'Untitled flow' }),
        });
        if (res.ok) {
            const wf = await res.json();
            navigate(`/designer/${wf.id}`);
        }
    }

    async function deleteProject(projectId: string, e: React.MouseEvent) {
        e.stopPropagation();
        if (!confirm('Delete this project and all its workflows?')) return;
        const res = await authFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
        if (res.ok) await load();
    }

    useEffect(() => {
        load();
    }, [load]);

    return (
        <div style={{ padding: 32, maxWidth: 1000, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h2 style={{ fontWeight: 600, margin: 0 }}>Projects</h2>
                    <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
                        Open a project to view its workflows and live endpoints
                    </p>
                </div>
                {user?.role === 'admin' && (
                    <Link
                        to="/admin"
                        style={{
                            color: '#22d3ee',
                            textDecoration: 'none',
                            fontSize: 13,
                            border: '1px solid #1e2c40',
                            padding: '6px 12px',
                            borderRadius: 6,
                        }}
                    >
                        ⚙ Admin Console
                    </Link>
                )}
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 28 }}>
                <input
                    placeholder="New project name..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && createProject()}
                />
                <button className="primary" onClick={createProject} style={{ whiteSpace: 'nowrap' }}>
                    + Create Project
                </button>
                <Link
                    to="/templates"
                    style={{
                        padding: '8px 14px',
                        border: '1px solid #26354a',
                        borderRadius: 6,
                        background: '#131c2b',
                        color: '#e2e8f0',
                        textDecoration: 'none',
                        fontSize: 13,
                        whiteSpace: 'nowrap',
                    }}
                >
                    Templates
                </Link>
            </div>

            {projects.length === 0 && (
                <div
                    style={{
                        background: '#111927',
                        border: '1px dashed #1e2c40',
                        borderRadius: 12,
                        padding: 32,
                        textAlign: 'center',
                        color: '#64748b',
                    }}
                >
                    <div style={{ fontSize: 40, marginBottom: 12 }}>🚀</div>
                    <h3 style={{ margin: '0 0 8px', color: '#e2e8f0' }}>Create your first API in 60 seconds</h3>
                    <p
                        style={{
                            fontSize: 13,
                            marginBottom: 20,
                            maxWidth: 460,
                            marginLeft: 'auto',
                            marginRight: 'auto',
                        }}
                    >
                        Pick a ready-made template (Weather API, Product Catalog, or Weather Decision) and it drops a
                        working flow into a new project — publish it immediately.
                    </p>
                    <Link
                        to="/templates"
                        style={{
                            display: 'inline-block',
                            padding: '10px 22px',
                            background: '#06b6d4',
                            color: '#06121e',
                            fontWeight: 600,
                            borderRadius: 8,
                            textDecoration: 'none',
                            border: '1px solid #22d3ee',
                        }}
                    >
                        Browse Templates →
                    </Link>
                    <div style={{ marginTop: 14, fontSize: 12, color: '#475569' }}>
                        or create a blank project above
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                {projects.map((p) => (
                    <div
                        key={p.id}
                        onClick={() => navigate(`/projects/${p.id}`)}
                        style={{
                            background: '#111927',
                            border: '1px solid #1e2c40',
                            borderRadius: 10,
                            padding: 18,
                            cursor: 'pointer',
                            transition: 'border-color 0.15s',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            minHeight: 140,
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#22d3ee')}
                        onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#1e2c40')}
                    >
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <strong style={{ fontSize: 15 }}>{p.name}</strong>
                                <button
                                    onClick={(e) => deleteProject(p.id, e)}
                                    style={{
                                        fontSize: 11,
                                        padding: '2px 8px',
                                        borderColor: '#7f1d1d',
                                        color: '#fca5a5',
                                    }}
                                >
                                    Delete
                                </button>
                            </div>
                            {p.description && (
                                <div style={{ color: '#64748b', fontSize: 12.5, marginTop: 4 }}>{p.description}</div>
                            )}
                        </div>

                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 12 }}>
                                <span style={{ color: '#22d3ee', fontWeight: 600 }}>{p.workflow_count}</span>
                                <span style={{ color: '#64748b' }}>
                  workflow{p.workflow_count === 1 ? '' : 's'}
                </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                <span style={{ fontSize: 11, color: '#475569', fontFamily: 'monospace' }}>
                  {p.id.slice(0, 8)}
                </span>
                                <button
                                    onClick={(e) => createWorkflow(p.id, e)}
                                    style={{ fontSize: 12, padding: '4px 10px' }}
                                >
                                    + New flow
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}