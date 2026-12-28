import { NODE_DEFINITIONS } from '../nodes/nodeDefinitions';

export default function NodePalette() {
    function onDragStart(e: React.DragEvent, nodeType: string) {
        e.dataTransfer.setData('application/apiflow-node', nodeType);
        e.dataTransfer.effectAllowed = 'move';
    }

    const categories = ['API / HTTP', 'Database', 'Data', 'Logic'] as const;

    return (
        <aside style={{
            width: 240,
            background: '#0d1420',
            borderRight: '1px solid #1e2a3d',
            padding: 16,
            overflowY: 'auto',
        }}>
            <div style={{ fontSize: 11, letterSpacing: 1.2, color: '#64748b', marginBottom: 10 }}>
                NODE PALETTE
            </div>
            {categories.map((cat) => {
                const items = NODE_DEFINITIONS.filter((n) => n.category === cat);
                if (!items.length) return null;
                return (
                    <div key={cat} style={{ marginBottom: 18 }}>
                        <div style={{ fontSize: 11, color: '#475569', marginBottom: 6, fontWeight: 600 }}>
                            {cat.toUpperCase()}
                        </div>
                        {items.map((n) => (
                            <div
                                key={n.type}
                                draggable
                                onDragStart={(e) => onDragStart(e, n.type)}
                                style={{
                                    background: '#111927',
                                    border: '1px solid #1e2c40',
                                    borderRadius: 8,
                                    padding: '8px 10px',
                                    marginBottom: 8,
                                    cursor: 'grab',
                                    transition: 'border-color 0.15s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.borderColor = n.accent)}
                                onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#1e2c40')}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{
                      width: 8, height: 8, borderRadius: '50%',
                      background: n.accent, boxShadow: `0 0 6px ${n.accent}`
                  }} />
                                    <strong style={{ fontSize: 12.5 }}>{n.label}</strong>
                                </div>
                                <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                                    {n.description}
                                </div>
                            </div>
                        ))}
                    </div>
                );
            })}
        </aside>
    );
}