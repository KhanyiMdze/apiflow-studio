import { Routes, Route, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Designer from './pages/Designer';

export default function App() {
    return (
        <div>
            <header style={{
                padding: '12px 24px',
                background: '#0d1420',
                borderBottom: '1px solid #1e2a3d',
                display: 'flex',
                gap: 24,
                alignItems: 'center'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{
              width: 10, height: 10, borderRadius: '50%',
              background: '#22d3ee', boxShadow: '0 0 10px #22d3ee'
          }} />
                    <strong style={{ letterSpacing: 0.5 }}>APIFlow Studio</strong>
                </div>
                <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>Dashboard</Link>
            </header>
            <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/designer/:workflowId" element={<Designer />} />
            </Routes>
        </div>
    );
}