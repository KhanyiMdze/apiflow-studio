import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Landing() {
    const { user } = useAuth();

    return (
        <div style={{ background: '#090e17', color: '#e2e8f0', minHeight: 'calc(100vh - 53px)' }}>
            {/* Hero */}
            <section style={{
                padding: '88px 24px 72px',
                textAlign: 'center',
                background: 'radial-gradient(ellipse at top, rgba(34,211,238,0.16), transparent 62%)',
            }}>
                <div style={{ maxWidth: 820, margin: '0 auto' }}>
                    <div style={{
                        display: 'inline-block', padding: '5px 14px', borderRadius: 20,
                        background: '#111927', border: '1px solid #1e2c40',
                        fontSize: 12, color: '#22d3ee', marginBottom: 24, letterSpacing: 0.5,
                    }}>
                        Visual API &amp; Workflow Studio · Powered by Node.js
                    </div>
                    <h1 style={{
                        fontSize: 56, fontWeight: 800, lineHeight: 1.08, margin: '0 0 24px',
                        background: 'linear-gradient(135deg, #ffffff 15%, #22d3ee 100%)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                    }}>
                        Design. Connect.<br />Execute. Manage.
                    </h1>
                    <p style={{ fontSize: 18, color: '#94a3b8', marginBottom: 40, lineHeight: 1.65 }}>
                        Assemble APIs from reusable nodes on a visual canvas. Connect PostgreSQL, transform data,
                        and publish live HTTP endpoints — without writing boilerplate.
                    </p>
                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                        {user ? (
                            <Link to="/dashboard" style={{
                                padding: '12px 28px', borderRadius: 8, background: '#06b6d4', color: '#06121e',
                                fontWeight: 600, textDecoration: 'none', border: '1px solid #22d3ee',
                            }}>
                                Go to Dashboard →
                            </Link>
                        ) : (
                            <>
                                <Link to="/register" style={{
                                    padding: '12px 28px', borderRadius: 8, background: '#06b6d4', color: '#06121e',
                                    fontWeight: 600, textDecoration: 'none', border: '1px solid #22d3ee',
                                }}>
                                    Get Started Free
                                </Link>
                                <Link to="/login" style={{
                                    padding: '12px 28px', borderRadius: 8, border: '1px solid #26354a',
                                    color: '#e2e8f0', textDecoration: 'none', background: '#131c2b',
                                }}>
                                    Sign In
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </section>

            {/* Product preview mockup */}
            <section style={{ padding: '20px 24px 64px', maxWidth: 1040, margin: '0 auto' }}>
                <div style={{
                    background: '#0d1420', border: '1px solid #1e2c40', borderRadius: 14,
                    padding: 20, boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
                }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444' }} />
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#eab308' }} />
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#22c55e' }} />
                    </div>
                    <div style={{
                        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14,
                        alignItems: 'center', padding: '24px 12px',
                        backgroundImage: 'radial-gradient(#223047 1px, transparent 1px)',
                        backgroundSize: '20px 20px',
                    }}>
                        {[
                            { label: 'HTTP Input', sub: 'POST /api/employees', color: '#22d3ee' },
                            { label: 'PostgreSQL', sub: 'SELECT * FROM employees', color: '#38bdf8' },
                            { label: 'Transform', sub: '{"data": "{{rows}}"}', color: '#a78bfa' },
                            { label: 'HTTP Response', sub: '200 JSON', color: '#2dd4bf' },
                        ].map((n, i) => (
                            <div key={n.label} style={{ position: 'relative' }}>
                                <div style={{
                                    background: '#111927', border: `1.5px solid ${n.color}55`,
                                    borderRadius: 10, padding: 14,
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: n.color, boxShadow: `0 0 8px ${n.color}` }} />
                                        <strong style={{ fontSize: 13 }}>{n.label}</strong>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>{n.sub}</div>
                                </div>
                                {i < 3 && (
                                    <div style={{
                                        position: 'absolute', right: -14, top: '50%', color: '#22d3ee',
                                        fontSize: 16, transform: 'translateY(-50%)',
                                    }}>→</div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section style={{ padding: '48px 24px 64px', maxWidth: 1100, margin: '0 auto' }}>
                <h2 style={{ textAlign: 'center', fontSize: 32, marginBottom: 10 }}>How it works</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: 44 }}>
                    Four steps from idea to live API
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                    {[
                        { n: '01', title: 'Drag Nodes', desc: 'Pick HTTP Input, PostgreSQL, Transform, Response from the palette.' },
                        { n: '02', title: 'Connect Flow', desc: 'Wire handles together on the visual canvas with live validation.' },
                        { n: '03', title: 'Test Run', desc: 'Execute your flow and inspect status, trace, and JSON response.' },
                        { n: '04', title: 'Publish', desc: 'Expose your workflow as a live HTTP endpoint instantly.' },
                    ].map((s) => (
                        <div key={s.n} style={{
                            background: '#111927', border: '1px solid #1e2c40', borderRadius: 12, padding: 20,
                        }}>
                            <div style={{ fontSize: 28, fontWeight: 700, color: '#22d3ee', marginBottom: 8 }}>{s.n}</div>
                            <h3 style={{ fontSize: 16, margin: '0 0 8px' }}>{s.title}</h3>
                            <p style={{ fontSize: 13, color: '#94a3b8', margin: 0, lineHeight: 1.55 }}>{s.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Features */}
            <section style={{ padding: '48px 24px 72px', maxWidth: 1100, margin: '0 auto' }}>
                <h2 style={{ textAlign: 'center', fontSize: 32, marginBottom: 44 }}>Built for API developers</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                    {[
                        { icon: '🎨', title: 'Visual Designer', desc: 'React Flow powered canvas with custom dark node cards, zoom, pan and minimap.' },
                        { icon: '🗄️', title: 'PostgreSQL Native', desc: 'Parameterised SQL queries with real execution against your database.' },
                        { icon: '⚡', title: 'Instant Runtime', desc: 'Validate graphs, run workflows, and publish endpoints in seconds.' },
                        { icon: '🔐', title: 'User Accounts', desc: 'Per-user projects and workflows with JWT authentication.' },
                        { icon: '📊', title: 'Execution Logs', desc: 'Every test run and live call is traced, timed, and stored.' },
                        { icon: '👤', title: 'Admin Console', desc: 'Manage users, toggle accounts, and view platform stats.' },
                    ].map((f) => (
                        <div key={f.title} style={{
                            background: '#111927', border: '1px solid #1e2c40', borderRadius: 12, padding: 24,
                        }}>
                            <div style={{ fontSize: 28, marginBottom: 10 }}>{f.icon}</div>
                            <h3 style={{ fontSize: 16, margin: '0 0 8px' }}>{f.title}</h3>
                            <p style={{ fontSize: 13, color: '#94a3b8', margin: 0, lineHeight: 1.55 }}>{f.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* CTA */}
            <section style={{ padding: '64px 24px 88px', textAlign: 'center' }}>
                <h2 style={{ fontSize: 32, marginBottom: 14 }}>Ready to build your first API?</h2>
                <p style={{ color: '#64748b', marginBottom: 30 }}>Start free, no credit card required.</p>
                <Link to="/register" style={{
                    padding: '14px 34px', borderRadius: 8, background: '#06b6d4', color: '#06121e',
                    fontWeight: 600, textDecoration: 'none', border: '1px solid #22d3ee', fontSize: 16,
                }}>
                    Create Account
                </Link>
            </section>

            <footer style={{
                padding: 24, textAlign: 'center', color: '#475569', fontSize: 12,
                borderTop: '1px solid #1e2a3d',
            }}>
                APIFlow Studio — Visual API Development Platform · Node.js · React · PostgreSQL
            </footer>
        </div>
    );
}