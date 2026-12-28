import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ReactFlow, {
    Background,
    Controls,
    MiniMap,
    addEdge,
    useNodesState,
    useEdgesState,
    type Connection,
    type Edge,
    type Node,
    type ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import NodePalette from '../components/NodePalette';
import PropertiesPanel from '../components/PropertiesPanel';
import FlowNode from '../nodes/FlowNode';
import { getNodeDef } from '../nodes/nodeDefinitions';

const nodeTypes = { flowNode: FlowNode };

export default function Designer() {
    const { workflowId } = useParams();
    const wrapperRef = useRef<HTMLDivElement>(null);
    const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [status, setStatus] = useState<string>('');
    const [loading, setLoading] = useState(true);

    // Load workflow from Postgres
    useEffect(() => {
        if (!workflowId) return;
        fetch(`/api/workflows/${workflowId}`)
            .then((r) => r.json())
            .then((wf) => {
                const def = wf.definition ?? { nodes: [], edges: [] };
                setNodes(def.nodes ?? []);
                setEdges(def.edges ?? []);
            })
            .finally(() => setLoading(false));
    }, [workflowId, setNodes, setEdges]);

    const onConnect = useCallback(
        (params: Connection) =>
            setEdges((eds) =>
                addEdge({ ...params, animated: true, style: { stroke: '#22d3ee', strokeWidth: 2 } }, eds)
            ),
        [setEdges]
    );

    const onDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    }, []);

    const onDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            const type = e.dataTransfer.getData('application/apiflow-node');
            if (!type || !rfInstance) return;
            const def = getNodeDef(type);
            const pos = rfInstance.screenToFlowPosition({ x: e.clientX, y: e.clientY });
            const newNode: Node = {
                id: `${type.toLowerCase()}_${Date.now()}`,
                type: 'flowNode',
                position: pos,
                data: {
                    nodeType: type,
                    label: def?.label ?? type,
                    config: Object.fromEntries(def?.fields.map((f) => [f.key, f.defaultValue]) ?? []),
                },
            };
            setNodes((nds) => [...nds, newNode]);
        },
        [rfInstance, setNodes]
    );

    const onChangeConfig = (nodeId: string, key: string, value: string) => {
        setNodes((nds) =>
            nds.map((n) => {
                if (n.id !== nodeId) return n;
                const newConfig = { ...(n.data.config ?? {}), [key]: value };
                const summary = Object.values(newConfig)[1] ?? Object.values(newConfig)[0] ?? '';
                return { ...n, data: { ...n.data, config: newConfig, summary: String(summary).slice(0, 40) } };
            })
        );
    };

    const onDeleteNode = (nodeId: string) => {
        setNodes((nds) => nds.filter((n) => n.id !== nodeId));
        setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
        setSelectedNodeId(null);
    };

    async function saveWorkflow() {
        if (!workflowId) return;
        setStatus('Saving...');
        const res = await fetch(`/api/workflows/${workflowId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ definition: { nodes, edges } }),
        });
        if (res.ok) {
            setStatus('Saved ✓');
            setTimeout(() => setStatus(''), 2500);
        } else {
            setStatus('Save failed');
        }
    }

    const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 53px)' }}>
            <NodePalette />

            <div ref={wrapperRef} style={{ flex: 1, position: 'relative', background: '#0b111b' }}>
                {/* Top bar */}
                <div style={{
                    position: 'absolute', top: 14, left: 16, right: 16, zIndex: 10,
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    pointerEvents: 'none',
                }}>
                    <div style={{
                        background: '#111927', border: '1px solid #1e2c40',
                        padding: '6px 12px', borderRadius: 8, fontSize: 12, color: '#94a3b8',
                        pointerEvents: 'auto', display: 'flex', gap: 12, alignItems: 'center'
                    }}>
                        <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none' }}>← Dashboard</Link>
                        <span>|</span>
                        <span>Workflow: <code style={{ color: '#22d3ee' }}>{workflowId?.slice(0, 8)}</code></span>
                        {loading && <span style={{ color: '#64748b' }}>loading...</span>}
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', pointerEvents: 'auto' }}>
                        {status && <span style={{ fontSize: 12, color: '#2dd4bf' }}>{status}</span>}
                        <button className="primary" onClick={saveWorkflow}>Save Flow</button>
                    </div>
                </div>

                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    onInit={setRfInstance}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    onSelectionChange={({ nodes: sel }) => setSelectedNodeId(sel[0]?.id ?? null)}
                    fitView
                >
                    <Background color="#223047" gap={20} size={1.5} />
                    <Controls />
                    <MiniMap
                        nodeColor={() => '#22d3ee'}
                        maskColor="rgba(9,14,23,0.8)"
                        style={{ background: '#0d1420', border: '1px solid #1e2a3d' }}
                    />
                </ReactFlow>
            </div>

            <PropertiesPanel
                selectedNode={selectedNode}
                onChangeConfig={onChangeConfig}
                onDelete={onDeleteNode}
            />
        </div>
    );
}