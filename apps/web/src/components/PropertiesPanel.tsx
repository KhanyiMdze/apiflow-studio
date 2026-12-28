import { useEffect, useState } from 'react';
import type { Node } from 'reactflow';
import { getNodeDef } from '../nodes/nodeDefinitions';
import { useAuth } from '../auth/AuthContext';

type Props = {
    selectedNode: Node | null;
    onChangeConfig: (nodeId: string, key: string, value: string) => void;
    onDelete: (nodeId: string) => void;
};

type ConnOption = { id: string; name: string; database_name: string };

export default function PropertiesPanel({ selectedNode, onChangeConfig, onDelete }: Props) {
    const { authFetch } = useAuth();
    const [connections, setConnections] = useState<ConnOption[]>([]);

    useEffect(() => {
        if (!selectedNode) return;
        const def = getNodeDef(selectedNode.data.nodeType);
        if (!def?.fields.some((f) => f.type === 'connectionSelect')) return;
        authFetch('/api/connections')
            .then((r) => r.json())
            .then((d) => setConnections(d.connections ?? []))
            .catch(() => {});
    }, [selectedNode, authFetch]);

    if (!selectedNode) {
        return (
            <aside
                style={{
                    width: 280,
                    background: '#0d1420',
                    borderLeft: '1px solid #1e2a3d',
                    padding: 16,
                    color: '#64748b',
                    fontSize: 13,
                }}
            >
                Select a node to configure its properties.
            </aside>
        );
    }

    const def = getNodeDef(selectedNode.data.nodeType);
    const config = selectedNode.data.config ?? {};

    return (
        <aside
            style={{
                width: 300,
                background: '#0d1420',
                borderLeft: '1px solid #1e2a3d',
                padding: 16,
                overflowY: 'auto',
                color: '#e2e8f0',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                }}
            >
                <div>
                    <div style={{ fontSize: 11, color: '#64748b', letterSpacing: 1 }}>PROPERTIES</div>
                    <strong style={{ fontSize: 15 }}>{def?.label ?? selectedNode.data.nodeType}</strong>
                </div>
                <button
                    onClick={() => onDelete(selectedNode.id)}
                    style={{ borderColor: '#7f1d1d', color: '#fca5a5', fontSize: 11, padding: '4px 8px' }}
                >
                    Delete
                </button>
            </div>

            {def?.fields.map((f) => (
                <div key={f.key} style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                        {f.label}
                    </label>
                    {f.type === 'connectionSelect' ? (
                        <select
                            value={config[f.key] ?? ''}
                            onChange={(e) => onChangeConfig(selectedNode.id, f.key, e.target.value)}
                        >
                            <option value="">— Select a connection —</option>
                            {connections.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} ({c.database_name})
                                </option>
                            ))}
                        </select>
                    ) : f.type === 'textarea' ? (
                        <textarea
                            rows={4}
                            value={config[f.key] ?? f.defaultValue}
                            placeholder={f.placeholder}
                            onChange={(e) => onChangeConfig(selectedNode.id, f.key, e.target.value)}
                            style={{ fontFamily: 'monospace', fontSize: 12 }}
                        />
                    ) : f.type === 'select' ? (
                        <select
                            value={config[f.key] ?? f.defaultValue}
                            onChange={(e) => onChangeConfig(selectedNode.id, f.key, e.target.value)}
                        >
                            {f.options?.map((opt) => (
                                <option key={opt} value={opt}>
                                    {opt}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <input
                            type={f.type}
                            value={config[f.key] ?? f.defaultValue}
                            placeholder={f.placeholder}
                            onChange={(e) => onChangeConfig(selectedNode.id, f.key, e.target.value)}
                        />
                    )}
                </div>
            ))}
        </aside>
    );
}