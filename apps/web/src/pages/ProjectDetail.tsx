import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type Project = {
    id: string;
    name: string;
    description: string | null;
    created_at: string;
    updated_at: string;
};

type Workflow = {
    id: string;
    name: string;
    updated_at: string;
    node_count: number;
    edge_count: number;
};

type Deployment = {
    id: string;
    method: string;
    path: string;
    enabled: boolean;
    created_at: string;
    workflow_name: string;
};

export default function ProjectDetail() {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const { authFetch } = useAuth();

    const [project, setProject] = useState<Project | null>(null);
    const [workflows, setWorkflows] = useState<Workflow[]>([]);
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    const [loading, setLoading] = useState(true);
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [endpointFilter, setEndpointFilter] = useState('');
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!projectId) return;
        const res = await authFetch(`/api/projects/${projectId}`);
        if (!res.ok) {
            navigate('/dashboard');
            return;
        }
        const data = await res.json();
        setProject(data.project);
        setWorkflows(data.workflows ?? []);
        setDeployments(data.deployments ?? []);
        setLoading(false);
    }, [projectId, authFetch, navigate]);

    useEffect(() => {
        load();
    }, [load]);

    async function createWorkflow() {
        if (!projectId) return;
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

    async function deleteWorkflow(id: string) {
        if (!confirm('Delete this workflow? This cannot be undone.')) return;
        const res = await authFetch(`/api/workflows/${id}`, { method: 'DELETE' });
        if (res.ok) await load();
    }

    async function saveRename(id: string) {
        const name = renameValue.trim();
        if (!name) return;
        const res = await authFetch(`/api/workflows/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        if (res.ok) {
            setRenamingId(null);
            await load();
        }
    }

    async function toggleDeployment(id: string) {
        const res = await authFetch(`/api/deployments/${id}/toggle`, { method: 'PATCH' });
        if (res.ok) await load();
    }

    async function deleteDeployment(id: string) {
        if (!confirm('Unpublish this endpoint? The workflow stays, only the live endpoint is removed.')) return;
        const res = await authFetch(`/api/deployments/${id}`, { method: 'DELETE' });
        if (res.ok) await load();
    }

    function copyUrl(d: Deployment) {
        const url = `${window.location.origin}/api/runtime/${d.method.toLowerCase()}${
            d.path.startsWith('/') ? '' : '/'
        }${d.path}`;
        navigator.clipboard.writeText(url);
        setCopiedId(d.id);
        setTimeout(() => setCopiedId(null), 1500);
    }

    if (loading || !project) {
        return <div style={{ padding: 32, color: '#94a3b8', textAlign: 'center' }}>Loading project...</div>;
    }

    const filteredDeployments = deployments.filter((d) => {
        const q = endpointFilter.trim().toLowerCase();
        if (!q) return true;
        return (
            d.method.toLowerCase().includes(q) ||
            d.path.toLowerCase().includes(q) ||
            d.workflow_name.toLowerCase().includes(q)
        );
    });

    return (
        <div style={{ padding: 32, maxWidth: 1000, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                    ← Projects
                </Link>
                <Link to="/connections" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                    Connections →
                </Link>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, marginTop: 12 }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: 24 }}>{project.name}</h2>
                    <p style={{ color: '#64748b', fontSize: 13, marginTop: 6 }}>
                        {project.description ?? 'No description'}
                    </p>
                </div>
                <button className="primary" onClick={createWorkflow}>
                    + New Workflow
                </button>
            </div>

            {/* Workflows */}
            <div style={{ marginBottom: 32 }}>
                <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 1.2, marginBottom: 12 }}>
                    WORKFLOWS ({workflows.length})
                </div>

                {workflows.length === 0 ? (
                    <div
                        style={{
                            background: '#111927',
                            border: '1px dashed #1e2c40',
                            borderRadius: 10,
                            padding: 32,
                            textAlign: 'center',
                            color: '#64748b',
                        }}
                    >
                        No workflows yet. Click "+ New Workflow" above to design your first API.
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: 10 }}>
                        {workflows.map((wf) => (
                            <div
                                key={wf.id}
                                style={{
                                    background: '#111927',
                                    border: '1px solid #1e2c40',
                                    borderRadius: 10,
                                    padding: 16,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}
                            >
                                <div style={{ flex: 1 }}>
                                    {renamingId === wf.id ? (
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                            <input
                                                value={renameValue}
                                                onChange={(e) => setRenameValue(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && saveRename(wf.id)}
                                                style={{ maxWidth: 280 }}
                                            />
                                            <button onClick={() => saveRename(wf.id)}>Save</button>
                                            <button onClick={() => setRenamingId(null)}>Cancel</button>
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: wf.node_count > 0 ? '#22d3ee' : '#475569',
                                boxShadow: wf.node_count > 0 ? '0 0 6px #22d3ee' : 'none',
                            }}
                        />
                                                <strong style={{ fontSize: 14 }}>{wf.name}</strong>
                                                <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                          {wf.id.slice(0, 8)}
                        </span>
                                            </div>
                                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, marginLeft: 18 }}>
                                                {wf.node_count} nodes · {wf.edge_count} connections
                                            </div>
                                        </>
                                    )}
                                </div>

                                {renamingId !== wf.id && (
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={() => navigate(`/designer/${wf.id}`)}>Open Designer</button>
                                        <button
                                            onClick={() => {
                                                setRenamingId(wf.id);
                                                setRenameValue(wf.name);
                                            }}
                                            style={{ fontSize: 12 }}
                                        >
                                            Rename
                                        </button>
                                        <button
                                            onClick={() => deleteWorkflow(wf.id)}
                                            style={{ fontSize: 12, borderColor: '#7f1d1d', color: '#fca5a5' }}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* API Documentation panel */}
            <div
                style={{
                    background: '#111927',
                    border: '1px solid #1e2c40',
                    borderRadius: 10,
                    padding: 16,
                    marginBottom: 28,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                }}
            >
                <div>
                    <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 1.2, marginBottom: 4 }}>
                        API DOCUMENTATION
                    </div>
                    <div style={{ fontSize: 13, color: '#e2e8f0' }}>
                        OpenAPI 3.0 spec for all enabled endpoints in this project
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                        className="primary"
                        onClick={() => navigate(`/projects/${projectId}/docs`)}
                    >
                        Open API Docs ↗
                    </button>
                    <a
                        href={`/api/projects/${projectId}/openapi.json`}
                        download
                        style={{
                            padding: '8px 14px',
                            borderRadius: 6,
                            background: '#131c2b',
                            border: '1px solid #26354a',
                            color: '#e2e8f0',
                            textDecoration: 'none',
                            fontSize: 13,
                        }}
                    >
                        Download JSON
                    </a>
                    <a
                        href={`/api/projects/${projectId}/openapi.yaml`}
                        download
                        style={{
                            padding: '8px 14px',
                            borderRadius: 6,
                            background: '#131c2b',
                            border: '1px solid #26354a',
                            color: '#e2e8f0',
                            textDecoration: 'none',
                            fontSize: 13,
                        }}
                    >
                        Download YAML
                    </a>
                    <button
                        onClick={() => {
                            navigator.clipboard.writeText(
                                `${window.location.origin}/api/projects/${projectId}/openapi.json`
                            );
                            alert('OpenAPI URL copied to clipboard');
                        }}
                        style={{ fontSize: 13 }}
                    >
                        Copy OpenAPI URL
                    </button>
                </div>
            </div>

            {/* Live Endpoints */}
            <div>
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 12,
                    }}
                >
                    <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 1.2 }}>
                        LIVE ENDPOINTS ({filteredDeployments.length}/{deployments.length})
                    </div>
                    {deployments.length > 0 && (
                        <input
                            placeholder="Filter by method, path, flow..."
                            value={endpointFilter}
                            onChange={(e) => setEndpointFilter(e.target.value)}
                            style={{ maxWidth: 260, fontSize: 12, padding: '6px 10px' }}
                        />
                    )}
                </div>

                {deployments.length === 0 ? (
                    <div
                        style={{
                            background: '#111927',
                            border: '1px dashed #1e2c40',
                            borderRadius: 10,
                            padding: 24,
                            textAlign: 'center',
                            color: '#64748b',
                            fontSize: 13,
                        }}
                    >
                        No published endpoints yet. Open a workflow and click "Publish" in the Designer.
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                        {filteredDeployments.map((d) => {
                            const urlPath = `/api/runtime/${d.method.toLowerCase()}${
                                d.path.startsWith('/') ? '' : '/'
                            }${d.path}`;
                            return (
                                <div
                                    key={d.id}
                                    style={{
                                        background: '#111927',
                                        border: '1px solid #1e2c40',
                                        borderRadius: 10,
                                        padding: '12px 16px',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 12,
                                        fontFamily: 'monospace',
                                        fontSize: 12,
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 280 }}>
                    <span
                        style={{
                            padding: '2px 8px',
                            borderRadius: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            background:
                                d.method === 'GET'
                                    ? '#0e7490'
                                    : d.method === 'POST'
                                        ? '#166534'
                                        : d.method === 'PUT'
                                            ? '#a16207'
                                            : d.method === 'DELETE'
                                                ? '#7f1d1d'
                                                : '#3b0764',
                            color: '#fff',
                        }}
                    >
                      {d.method}
                    </span>
                                        <a
                                            href={urlPath}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={{ color: '#22d3ee', textDecoration: 'underline' }}
                                            title="Open endpoint in new tab (GET only)"
                                        >
                                            {urlPath}
                                        </a>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ color: d.enabled ? '#34d399' : '#f87171', fontSize: 11 }}>
                      {d.enabled ? '● Enabled' : '● Disabled'}
                    </span>
                                        <button onClick={() => copyUrl(d)} style={{ fontSize: 11, padding: '3px 8px' }}>
                                            {copiedId === d.id ? 'Copied ✓' : 'Copy URL'}
                                        </button>
                                        <button onClick={() => toggleDeployment(d.id)} style={{ fontSize: 11, padding: '3px 8px' }}>
                                            {d.enabled ? 'Disable' : 'Enable'}
                                        </button>
                                        <button
                                            onClick={() => deleteDeployment(d.id)}
                                            style={{ fontSize: 11, padding: '3px 8px', borderColor: '#7f1d1d', color: '#fca5a5' }}
                                        >
                                            Unpublish
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}