import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      analytics.login(email);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Sign In | Ready2Care</title>
      </Helmet>
      <div className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: '#FAF5F7' }}>
        <div className="w-full max-w-sm">
          <Link to="/" className="block text-center mb-8">
            <span className="text-2xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E', letterSpacing: '-0.02em' }}>Ready2Care</span>
          </Link>
          <div className="bg-white rounded-2xl p-8 shadow-card">
            <h1 className="text-2xl font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Welcome back</h1>
            <p className="text-sm mb-6" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Sign in to your care dashboard</p>

            {error && (
              <div className="mb-4 p-3 rounded-lg text-sm" style={{ background: 'rgba(232,160,176,0.2)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>
                  Email address
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border text-sm outline-none focus:ring-2 transition-all"
                  style={{ borderColor: '#C4A8C6', background: '#FAF5F7', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>
                  Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border text-sm outline-none focus:ring-2 transition-all"
                  style={{ borderColor: '#C4A8C6', background: '#FAF5F7', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}
                  placeholder="Your password"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                {loading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>

            <p className="text-sm text-center mt-5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              New here?{' '}
              <Link to="/signup" className="font-semibold" style={{ color: '#5C3D5E' }}>Create an account</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
