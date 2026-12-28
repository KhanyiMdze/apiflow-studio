import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

type Project = { id: string; name: string; description: string | null };

export default function Dashboard() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [name, setName] = useState('');
    const navigate = useNavigate();

    async function load() {
        const res = await fetch('/api/projects');
        const data = await res.json();
        setProjects(data.projects ?? []);
    }

    async function createProject() {
        if (!name.trim()) return;
        const res = await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        if (res.ok) {
            setName('');
            await load();
        }
    }

    async function createWorkflow(projectId: string) {
        const res = await fetch('/api/workflows', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ project_id: projectId, name: 'Untitled flow' }),
        });
        if (res.ok) {
            const wf = await res.json();
            navigate(`/designer/${wf.id}`);
        }
    }

    useEffect(() => { load(); }, []);

    return (
        <div style={{ padding: 32, maxWidth: 900, margin: '0 auto' }}>
            <h2 style={{ fontWeight: 600 }}>Projects</h2>
            <div style={{ display: 'flex', gap: 10, marginBottom: 28 }}>
                <input
                    placeholder="New project name..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <button className="primary" onClick={createProject} style={{ whiteSpace: 'nowrap' }}>
                    + Create
                </button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
                {projects.map((p) => (
                    <div key={p.id} style={{
                        background: '#111927',
                        border: '1px solid #1e2c40',
                        padding: 16,
                        borderRadius: 8,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div>
                            <strong>{p.name}</strong>
                            {p.description && (
                                <div style={{ color: '#64748b', fontSize: 13, marginTop: 2 }}>{p.description}</div>
                            )}
                        </div>
                        <button onClick={() => createWorkflow(p.id)}>+ New flow</button>
                    </div>
                ))}
            </div>
        </div>
    );
}