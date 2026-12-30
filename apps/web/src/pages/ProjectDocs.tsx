import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

type Project = { id: string; name: string };

export default function ProjectDocs() {
    const { projectId } = useParams();
    const { authFetch } = useAuth();
    const [project, setProject] = useState<Project | null>(null);

    useEffect(() => {
        if (!projectId) return;
        authFetch(`/api/projects/${projectId}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (d?.project) setProject(d.project);
            });
    }, [projectId, authFetch]);

    const docsJsonUrl = projectId ? `/api/projects/${projectId}/openapi.json` : '';
    const docsYamlUrl = projectId ? `/api/projects/${projectId}/openapi.yaml` : '';
    const swaggerHtmlUrl = projectId ? `/api/projects/${projectId}/docs` : '';

    return (
        <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                    flexWrap: 'wrap',
                    gap: 12,
                }}
            >
                <div>
                    <Link
                        to={projectId ? `/projects/${projectId}` : '/dashboard'}
                        style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}
                    >
                        ← Back to project
                    </Link>
                    <h2 style={{ margin: '4px 0 0' }}>{project?.name ?? 'Project'} — API Docs</h2>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a
                        href={swaggerHtmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                            padding: '8px 14px',
                            borderRadius: 6,
                            background: '#06b6d4',
                            border: '1px solid #22d3ee',
                            color: '#06121e',
                            textDecoration: 'none',
                            fontSize: 13,
                            fontWeight: 600,
                        }}
                    >
                        Open in new tab ↗
                    </a>
                    <a
                        href={docsJsonUrl}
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
                        Download openapi.json
                    </a>
                    <a
                        href={docsYamlUrl}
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
                        Download openapi.yaml
                    </a>
                </div>
            </div>

            {/* Swagger UI renders inside this iframe via /api/projects/:id/docs */}
            <iframe
                title="Swagger UI"
                src={swaggerHtmlUrl}
                style={{
                    width: '100%',
                    height: 'calc(100vh - 200px)',
                    border: '1px solid #1e2c40',
                    borderRadius: 10,
                    background: '#0d1420',
                }}
            />
        </div>
    );
}