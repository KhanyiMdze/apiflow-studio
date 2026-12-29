import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import ReactFlow, {
    Background,
    Controls,
    MiniMap,
    addEdge,
    useNodesState,
    useEdgesState,
    type Connection,
    type Node,
    type ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import NodePalette from '../components/NodePalette';
import PropertiesPanel from '../components/PropertiesPanel';
import FlowNode from '../nodes/FlowNode';
import { getNodeDef } from '../nodes/nodeDefinitions';
import { useAuth } from '../auth/AuthContext';

const nodeTypes = { flowNode: FlowNode };

type TestResult = {
    status: number;
    durationMs?: number;
    body: unknown;
    trace?: string[];
    errors?: Array<{ message: string; nodeId?: string }>;
    error?: string;
    message?: string;
};

export default function Designer() {
    const { workflowId } = useParams();
    const navigate = useNavigate();
    const { authFetch } = useAuth();

    const wrapperRef = useRef<HTMLDivElement>(null);
    const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

    const [status, setStatus] = useState<string>('');
    const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' | 'err' } | null>(null);
    const [testResult, setTestResult] = useState<TestResult | null>(null);
    const [publishedBadge, setPublishedBadge] = useState<string>('');
    const [loading, setLoading] = useState(true);

    // Test Console inputs
    const [testBody, setTestBody] = useState<string>('{}');
    const [testQuery, setTestQuery] = useState<string>('{}');

    // Load workflow from Postgres (authenticated)
    useEffect(() => {
        if (!workflowId) return;
        authFetch(`/api/workflows/${workflowId}`)
            .then(async (r) => {
                if (r.status === 401) {
                    navigate('/login');
                    return null;
                }
                return r.json();
            })
            .then((wf) => {
                if (!wf) return;
                const def = wf.definition ?? { nodes: [], edges: [] };
                setNodes(def.nodes ?? []);
                setEdges(def.edges ?? []);
            })
            .finally(() => setLoading(false));
    }, [workflowId, setNodes, setEdges, authFetch, navigate]);

    const onConnect = useCallback(
        (params: Connection) => {
            if (!params.source || !params.target) return;
            setEdges((eds) =>
                addEdge(
                    {
                        source: params.source,
                        target: params.target,
                        sourceHandle: params.sourceHandle ?? null,
                        targetHandle: params.targetHandle ?? null,
                        animated: true,
                        style: { stroke: '#22d3ee', strokeWidth: 2 },
                    } as Connection,
                    eds
                )
            );
        },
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

    function showBanner(text: string, tone: 'ok' | 'warn' | 'err' = 'ok') {
        setBanner({ text, tone });
        setTimeout(() => setBanner(null), 4000);
    }

    async function saveWorkflow(): Promise<boolean> {
        if (!workflowId) return false;
        setStatus('Saving...');
        const res = await authFetch(`/api/workflows/${workflowId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ definition: { nodes, edges } }),
        });
        if (res.status === 401) {
            navigate('/login');
            return false;
        }
        if (res.ok) {
            setStatus('Saved ✓');
            setTimeout(() => setStatus(''), 2500);
            return true;
        }
        setStatus('Save failed');
        return false;
    }

    async function validateWorkflow() {
        if (!workflowId) return;
        const saved = await saveWorkflow();
        if (!saved) return;

        const res = await authFetch(`/api/workflows/${workflowId}/validate`, { method: 'POST' });
        if (res.status === 401) {
            navigate('/login');
            return;
        }
        const data = (await res.json()) as {
            valid?: boolean;
            errors?: Array<{ message: string; nodeId?: string }>;
        };
        if (data.valid) {
            showBanner('Workflow is valid ✓', 'ok');
        } else {
            const first = data.errors?.[0]?.message ?? 'Validation failed';
            showBanner(`Invalid: ${first}`, 'err');
        }
    }

    async function testRun() {
        if (!workflowId) return;
        const saved = await saveWorkflow();
        if (!saved) return;

        showBanner('Running workflow...', 'warn');

        let parsedBody: unknown = {};
        let parsedQuery: Record<string, unknown> = {};
        try {
            parsedBody = JSON.parse(testBody || '{}');
        } catch {
            showBanner('Request Body is not valid JSON', 'err');
            return;
        }
        try {
            parsedQuery = JSON.parse(testQuery || '{}');
        } catch {
            showBanner('Query Params is not valid JSON', 'err');
            return;
        }

        const res = await authFetch(`/api/workflows/${workflowId}/test`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ params: parsedQuery, body: parsedBody }),
        });
        if (res.status === 401) {
            navigate('/login');
            return;
        }
        const data = (await res.json()) as TestResult;

        if (res.status === 400 && data.errors?.length) {
            showBanner(`Invalid: ${data.errors[0].message}`, 'err');
            return;
        }

        setTestResult(data);
        showBanner(`Finished with HTTP ${data.status}`, data.status < 400 ? 'ok' : 'err');
    }

    async function publishWorkflow() {
        if (!workflowId) return;
        const saved = await saveWorkflow();
        if (!saved) return;

        const res = await authFetch(`/api/workflows/${workflowId}/publish`, { method: 'POST' });
        if (res.status === 401) {
            navigate('/login');
            return;
        }
        const data = (await res.json()) as {
            published?: boolean;
            method?: string;
            path?: string;
            errors?: Array<{ message: string }>;
            error?: string;
        };

        if (data.published && data.method && data.path) {
            const livePath = `/api/runtime/${data.method.toLowerCase()}${
                data.path.startsWith('/') ? '' : '/'
            }${data.path}`;
            setPublishedBadge(livePath);
            showBanner(`Published ✓ ${data.method} ${data.path}`, 'ok');
        } else {
            showBanner(data.errors?.[0]?.message ?? data.error ?? 'Publish failed', 'err');
        }
    }

    const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

    return (
        <div style={{ display: 'flex', height: 'calc(100vh - 53px)' }}>
            <NodePalette />

            <div ref={wrapperRef} style={{ flex: 1, position: 'relative', background: '#0b111b' }}>
                {/* Top bar */}
                <div
                    style={{
                        position: 'absolute',
                        top: 14,
                        left: 16,
                        right: 16,
                        zIndex: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        pointerEvents: 'none',
                    }}
                >
                    <div
                        style={{
                            background: '#111927',
                            border: '1px solid #1e2c40',
                            padding: '6px 12px',
                            borderRadius: 8,
                            fontSize: 12,
                            color: '#94a3b8',
                            pointerEvents: 'auto',
                            display: 'flex',
                            gap: 12,
                            alignItems: 'center',
                        }}
                    >
                        <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none' }}>
                            ← Dashboard
                        </Link>
                        <span>|</span>
                        <span>
              Workflow: <code style={{ color: '#22d3ee' }}>{workflowId?.slice(0, 8)}</code>
            </span>
                        {loading && <span style={{ color: '#64748b' }}>loading...</span>}
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', pointerEvents: 'auto' }}>
                        {status && <span style={{ fontSize: 12, color: '#2dd4bf' }}>{status}</span>}
                        <button onClick={validateWorkflow}>Validate</button>
                        <button onClick={testRun}>Test Run</button>
                        <button onClick={publishWorkflow}>Publish</button>
                        <button className="primary" onClick={saveWorkflow}>
                            Save Flow
                        </button>
                    </div>
                </div>

                {/* Banner notification */}
                {banner && (
                    <div
                        style={{
                            position: 'absolute',
                            top: 62,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            zIndex: 20,
                            background:
                                banner.tone === 'ok'
                                    ? '#064e3b'
                                    : banner.tone === 'warn'
                                        ? '#713f12'
                                        : '#7f1d1d',
                            border: `1px solid ${
                                banner.tone === 'ok' ? '#10b981' : banner.tone === 'warn' ? '#eab308' : '#ef4444'
                            }`,
                            color:
                                banner.tone === 'ok'
                                    ? '#a7f3d0'
                                    : banner.tone === 'warn'
                                        ? '#fde68a'
                                        : '#fecaca',
                            padding: '8px 16px',
                            borderRadius: 8,
                            fontSize: 13,
                            fontWeight: 500,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                        }}
                    >
                        {banner.text}
                    </div>
                )}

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

                {/* Published badge */}
                {publishedBadge && !testResult && (
                    <div
                        style={{
                            position: 'absolute',
                            bottom: 170,
                            left: 16,
                            zIndex: 12,
                            background: '#064e3b',
                            border: '1px solid #10b981',
                            padding: '8px 14px',
                            borderRadius: 8,
                            fontSize: 12,
                            color: '#a7f3d0',
                            display: 'flex',
                            gap: 8,
                            alignItems: 'center',
                        }}
                    >
            <span
                style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#10b981',
                    boxShadow: '0 0 8px #10b981',
                }}
            />
                        Live Endpoint: <code style={{ fontFamily: 'monospace' }}>{publishedBadge}</code>
                    </div>
                )}

                {/* Test Result Panel — sits above the input console */}
                {testResult && (
                    <div
                        style={{
                            position: 'absolute',
                            bottom: 170,
                            left: 16,
                            right: 16,
                            zIndex: 15,
                            background: '#0d1420',
                            border: '1px solid #1e2a3d',
                            borderRadius: 10,
                            padding: 14,
                            color: '#e2e8f0',
                            maxHeight: 260,
                            overflow: 'auto',
                            fontFamily: 'monospace',
                            fontSize: 12,
                            boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: 10,
                            }}
                        >
                            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                                <span style={{ color: '#22d3ee', fontWeight: 600 }}>Test Result</span>
                                <span
                                    style={{
                                        padding: '2px 8px',
                                        borderRadius: 4,
                                        background: testResult.status < 400 ? '#064e3b' : '#7f1d1d',
                                        color: testResult.status < 400 ? '#a7f3d0' : '#fecaca',
                                    }}
                                >
                  HTTP {testResult.status}
                </span>
                                {testResult.durationMs !== undefined && (
                                    <span style={{ color: '#94a3b8' }}>{testResult.durationMs}ms</span>
                                )}
                            </div>
                            <button
                                onClick={() => setTestResult(null)}
                                style={{ padding: '2px 10px', fontSize: 11 }}
                            >
                                ✕
                            </button>
                        </div>

                        {testResult.trace && testResult.trace.length > 0 && (
                            <div style={{ marginBottom: 8, color: '#64748b', fontSize: 11 }}>
                                Trace: {testResult.trace.join(' → ')}
                            </div>
                        )}

                        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#cbd5e1' }}>
              {JSON.stringify(testResult.body, null, 2)}
            </pre>
                    </div>
                )}

                {/* Test Console Inputs — always visible at the bottom */}
                <div
                    style={{
                        position: 'absolute',
                        bottom: 16,
                        left: 16,
                        right: 16,
                        zIndex: 11,
                        background: '#0d1420',
                        border: '1px solid #1e2a3d',
                        borderRadius: 10,
                        padding: 12,
                        color: '#e2e8f0',
                        display: 'flex',
                        gap: 12,
                        fontFamily: 'monospace',
                        fontSize: 12,
                        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                    }}
                >
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', color: '#94a3b8', marginBottom: 4, fontSize: 11 }}>
                            Request Body (JSON — for POST/PUT/DELETE)
                        </label>
                        <textarea
                            rows={3}
                            value={testBody}
                            onChange={(e) => setTestBody(e.target.value)}
                            placeholder='{"name":"Webcam HD","category":"Accessories","price":59.99,"stock":20}'
                            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12 }}
                        />
                    </div>
                    <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', color: '#94a3b8', marginBottom: 4, fontSize: 11 }}>
                            Query Params (JSON)
                        </label>
                        <textarea
                            rows={3}
                            value={testQuery}
                            onChange={(e) => setTestQuery(e.target.value)}
                            placeholder='{}'
                            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12 }}
                        />
                    </div>
                </div>
            </div>

            <PropertiesPanel
                selectedNode={selectedNode}
                onChangeConfig={onChangeConfig}
                onDelete={onDeleteNode}
            />
        </div>
    );
}