import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Designer from './pages/Designer';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Admin from './pages/Admin';
import Connections from './pages/Connections';
import Templates from './pages/Templates';
import ProjectDetail from './pages/ProjectDetail';
import ProjectDocs from './pages/ProjectDocs';
import { useAuth } from './auth/AuthContext';

function RequireAuth({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    if (loading) {
        return <div style={{ padding: 32, color: '#94a3b8', textAlign: 'center' }}>Loading...</div>;
    }
    if (!user) return <Navigate to="/login" replace />;
    return <>{children}</>;
}

export default function App() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    function handleLogout() {
        logout();
        navigate('/');
    }

    return (
        <div>
            <header
                style={{
                    padding: '10px 24px',
                    background: '#0d1420',
                    borderBottom: '1px solid #1e2a3d',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                    <Link
                        to="/"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'inherit' }}
                    >
                        <img src="/logo.svg" alt="APIFlow Studio" style={{ width: 28, height: 28, borderRadius: 6 }} />
                        <strong style={{ letterSpacing: 0.5, fontSize: 16 }}>APIFlow Studio</strong>
                    </Link>
                    {user && (
                        <>
                            <Link to="/dashboard" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>
                                Dashboard
                            </Link>
                            <Link to="/templates" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>
                                Templates
                            </Link>
                            <Link to="/connections" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>
                                Connections
                            </Link>
                        </>
                    )}
                    {user?.role === 'admin' && (
                        <Link to="/admin" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 14 }}>
                            Admin
                        </Link>
                    )}
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    {user ? (
                        <>
              <span style={{ fontSize: 13, color: '#94a3b8' }}>
                {user.displayName}
                  {user.role === 'admin' && (
                      <span
                          style={{
                              marginLeft: 6,
                              padding: '1px 6px',
                              borderRadius: 3,
                              fontSize: 10,
                              background: '#1e3a5f',
                              color: '#7dd3fc',
                          }}
                      >
                    ADMIN
                  </span>
                  )}
              </span>
                            <button onClick={handleLogout} style={{ fontSize: 12, padding: '4px 10px' }}>
                                Sign out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: 13 }}>
                                Sign in
                            </Link>
                            <Link
                                to="/register"
                                style={{
                                    background: '#06b6d4',
                                    color: '#06121e',
                                    textDecoration: 'none',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    padding: '6px 14px',
                                    borderRadius: 6,
                                }}
                            >
                                Get Started
                            </Link>
                        </>
                    )}
                </div>
            </header>

            <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
                <Route path="/templates" element={<RequireAuth><Templates /></RequireAuth>} />
                <Route path="/connections" element={<RequireAuth><Connections /></RequireAuth>} />
                <Route path="/designer/:workflowId" element={<RequireAuth><Designer /></RequireAuth>} />
                <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
                <Route path="/projects/:projectId" element={<RequireAuth><ProjectDetail /></RequireAuth>} />
                <Route path="/projects/:projectId/docs" element={<RequireAuth><ProjectDocs /></RequireAuth>} />
            </Routes>
        </div>
    );
}