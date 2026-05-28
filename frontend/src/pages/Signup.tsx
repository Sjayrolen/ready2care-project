import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agreed) { setError('Please agree to the privacy notice to continue.'); return; }
    setError('');
    setLoading(true);
    try {
      await signup(email, password);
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
        <title>Create Account | Ready2Care</title>
      </Helmet>
      <div className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: '#FAF5F7' }}>
        <div className="w-full max-w-sm">
          <Link to="/" className="block text-center mb-8">
            <span className="text-2xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E', letterSpacing: '-0.02em' }}>Ready2Care</span>
          </Link>
          <div className="bg-white rounded-2xl p-8 shadow-card">
            <h1 className="text-2xl font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Create your account</h1>
            <p className="text-sm mb-6" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Free to start — no credit card needed</p>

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
                  className="w-full px-4 py-3 rounded-lg border text-sm outline-none transition-all"
                  style={{ borderColor: '#C4A8C6', background: '#FAF5F7', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>
                  Password <span className="normal-case font-normal" style={{ color: '#8B6E8D' }}>(min 8 characters)</span>
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border text-sm outline-none transition-all"
                  style={{ borderColor: '#C4A8C6', background: '#FAF5F7', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}
                  placeholder="Create a password"
                />
              </div>

              {/* HIPAA privacy notice */}
              <div className="p-3 rounded-lg text-xs" style={{ background: 'rgba(107,142,127,0.1)', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <p className="font-semibold mb-1" style={{ color: '#6B8E7F' }}>Privacy &amp; Data Notice</p>
                <p>Your health information is encrypted at rest using AES-256. Sessions expire after 30 minutes of inactivity. We never sell or share your personal health data. Journal entries are encrypted individually and only readable by you.</p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={e => setAgreed(e.target.checked)}
                  className="mt-0.5 rounded"
                  style={{ accentColor: '#5C3D5E' }}
                />
                <span className="text-xs" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  I understand how my data is handled and agree to the privacy notice above.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                {loading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {loading ? 'Creating account…' : 'Create free account'}
              </button>
            </form>

            <p className="text-sm text-center mt-5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold" style={{ color: '#5C3D5E' }}>Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
