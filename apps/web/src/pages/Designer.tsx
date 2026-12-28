import { useParams, Link } from 'react-router-dom';
import ReactFlow, { Background, Controls } from 'reactflow';
import 'reactflow/dist/style.css';

export default function Designer() {
    const { workflowId } = useParams();
    return (
        <div style={{ height: 'calc(100vh - 52px)', position: 'relative', background: '#0b111b' }}>
            <ReactFlow nodes={[]} edges={[]} fitView>
                <Background color="#223047" gap={20} size={1.5} />
                <Controls />
            </ReactFlow>
            <div style={{
                position: 'absolute', top: 16, left: 16, zIndex: 10,
                background: '#111927', border: '1px solid #1e2c40',
                padding: '8px 14px', borderRadius: 8, fontSize: 13, color: '#94a3b8'
            }}>
                Workflow ID: <span style={{ color: '#22d3ee', fontFamily: 'monospace' }}>{workflowId}</span>
                {' · '}
                <Link to="/" style={{ color: '#94a3b8' }}>← Dashboard</Link>
            </div>
        </div>
    );
}