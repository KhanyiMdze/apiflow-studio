import { Routes, Route, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Designer from './pages/Designer';

export default function App() {
    return (
        <div>
            <header style={{
                padding: '10px 24px',
                background: '#0d1420',
                borderBottom: '1px solid #1e2a3d',
                display: 'flex',
                gap: 24,
                alignItems: 'center'
            }}>
                <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'inherit' }}>
                    <img src="/logo.svg" alt="APIFlow Studio" style={{ width: 28, height: 28, borderRadius: 6 }} />
                    <strong style={{ letterSpacing: 0.5, fontSize: 16 }}>APIFlow Studio</strong>
                </Link>
                <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>Dashboard</Link>
            </header>
            <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/designer/:workflowId" element={<Designer />} />
            </Routes>
        </div>
    );
}