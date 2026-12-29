import { Handle, Position, type NodeProps } from 'reactflow';
import { getNodeDef } from './nodeDefinitions';

export default function FlowNode({ data, selected }: NodeProps) {
    const def = getNodeDef(data.nodeType);
    const accent = def?.accent ?? '#22d3ee';
    const isIfElse = data.nodeType === 'IF_ELSE';

    return (
        <div
            style={{
                minWidth: 190,
                background: '#111927',
                border: `1.5px solid ${selected ? '#22d3ee' : '#1f2e44'}`,
                boxShadow: selected
                    ? '0 0 0 2px rgba(34,211,238,0.25), 0 8px 24px rgba(0,0,0,0.5)'
                    : '0 4px 14px rgba(0,0,0,0.35)',
                borderRadius: 10,
                padding: '10px 12px',
                color: '#e2e8f0',
                fontSize: 13,
            }}
        >
            {(def?.inputs.length ?? 0) > 0 && (
                <Handle
                    type="target"
                    position={Position.Left}
                    style={{ width: 10, height: 10, background: '#0b111b', border: `2px solid ${accent}` }}
                />
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span
            style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: accent,
                boxShadow: `0 0 8px ${accent}`,
            }}
        />
                <strong style={{ fontSize: 13 }}>{def?.label ?? data.label}</strong>
            </div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{def?.category ?? 'Node'}</div>
            {data.summary && (
                <div
                    style={{
                        marginTop: 6,
                        fontSize: 11,
                        color: '#94a3b8',
                        background: '#0a121f',
                        padding: '3px 6px',
                        borderRadius: 4,
                        fontFamily: 'monospace',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {data.summary}
                </div>
            )}

            {isIfElse ? (
                <>
                    <Handle
                        id="true"
                        type="source"
                        position={Position.Right}
                        style={{
                            width: 10,
                            height: 10,
                            top: '35%',
                            background: '#10b981',
                            border: '2px solid #0b111b',
                        }}
                    />
                    <Handle
                        id="false"
                        type="source"
                        position={Position.Right}
                        style={{
                            width: 10,
                            height: 10,
                            top: '70%',
                            background: '#ef4444',
                            border: '2px solid #0b111b',
                        }}
                    />
                    <div style={{ position: 'absolute', right: -34, top: '28%', fontSize: 10, color: '#10b981' }}>
                        true
                    </div>
                    <div style={{ position: 'absolute', right: -34, top: '64%', fontSize: 10, color: '#ef4444' }}>
                        false
                    </div>
                </>
            ) : (
                (def?.outputs.length ?? 0) > 0 && (
                    <Handle
                        type="source"
                        position={Position.Right}
                        style={{ width: 10, height: 10, background: accent, border: '2px solid #0b111b' }}
                    />
                )
            )}
        </div>
    );
}