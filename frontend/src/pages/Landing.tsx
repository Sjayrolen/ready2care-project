import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  return (
    <>
      <Helmet>
        <title>Ready2Care — The whole-life caregiver companion</title>
        <meta name="description" content="The whole-life companion for anyone caring for someone they love, from the first overwhelmed day to every step after." />
      </Helmet>
      <div style={{ background: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif', color: '#2D1F2E' }}>
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 md:px-12 border-b" style={{ borderColor: '#EDE0E8', background: '#FAF5F7' }}>
          <span className="font-semibold text-lg" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E', letterSpacing: '-0.02em' }}>Ready2Care</span>
          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-medium transition-colors hover:opacity-80" style={{ color: '#5C3D5E' }}>Sign in</Link>
            <Link
              to="/signup"
              className="px-4 py-2 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: '#5C3D5E', color: '#FAF5F7' }}
            >
              Get started free
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="relative px-6 py-20 md:py-32 md:px-12 text-center overflow-hidden" style={{ background: 'radial-gradient(ellipse at 60% 0%, rgba(232,160,176,0.25) 0%, #FAF5F7 70%)' }}>
          <p className="text-sm font-semibold uppercase tracking-wider mb-4" style={{ color: '#6B8E7F', letterSpacing: '0.08em' }}>
            For family caregivers
          </p>
          <h1
            className="text-5xl md:text-7xl font-semibold mx-auto mb-8 leading-tight max-w-3xl"
            style={{ fontFamily: 'Fraunces, Georgia, serif', letterSpacing: '-0.02em', opacity: 0, animation: 'fadeSlideUp 600ms ease 0ms forwards' }}
          >
            <span style={{ color: '#2D1F2E', display: 'block' }}>You didn't sign up for this.</span>
            <span style={{ color: '#5C3D5E', display: 'block', opacity: 0, animation: 'fadeSlideUp 600ms ease 300ms forwards' }}>We did.</span>
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10" style={{ color: '#5C3D5E', lineHeight: 1.7 }}>
            The whole-life companion for anyone caring for someone they love, from the first overwhelmed day to every step after.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link
              to="/signup"
              className="px-8 py-4 rounded-xl text-base font-semibold transition-all hover:opacity-90 btn-pulse"
              style={{ background: '#5C3D5E', color: '#FAF5F7' }}
            >
              Start for free — no credit card needed
            </Link>
            <Link
              to="/login"
              className="px-8 py-4 rounded-xl text-base font-medium transition-all hover:bg-white/50"
              style={{ color: '#5C3D5E', border: '1.5px solid #C4A8C6' }}
            >
              Sign in to your account
            </Link>
          </div>
          <p className="text-xs mt-5" style={{ color: '#8B6E8D' }}>Free plan includes medication tracking, appointments &amp; community support</p>
        </section>

        {/* Features */}
        <section className="px-6 py-20 md:px-12" style={{ background: '#ffffff' }}>
          <p className="text-xs font-semibold uppercase tracking-wider text-center mb-3" style={{ color: '#6B8E7F', letterSpacing: '0.08em' }}>Everything in one place</p>
          <h2 className="text-3xl md:text-4xl font-semibold text-center mb-12" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>
            A complete toolkit for whole-life caregiving
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {[
              { icon: '♡', title: 'Care Planning', desc: 'Medication tracking with refill alerts, appointment scheduling, daily routines, and encrypted health journaling.' },
              { icon: '📖', title: 'Resource Library', desc: 'Guides for dementia, diabetes, mobility, developmental disabilities, veterans care, and legal planning.' },
              { icon: '$', title: 'Payment Navigation', desc: 'Find Medicaid waivers, veterans benefits, caregiver compensation programs, and tax deductions.' },
              { icon: '🍽', title: 'Meal Planning', desc: '15+ medical condition filters, weekly meal grids, grocery lists, and recipe cards tailored to your loved one.' },
              { icon: '📍', title: 'Local Resources', desc: 'Find home health, adult day care, respite services, and medical equipment providers near you.' },
              { icon: '🤝', title: 'Emotional Support', desc: 'Peer forum by category, therapist directory, self-care tracker, and always-visible crisis line access.' },
            ].map((f, i) => (
              <div key={i} className="p-6 rounded-xl border" style={{ borderColor: '#EDE0E8', background: '#FAF5F7' }}>
                <div className="text-2xl mb-3">{f.icon}</div>
                <h3 className="font-semibold text-lg mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E', letterSpacing: '-0.02em' }}>{f.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: '#5C3D5E' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section className="px-6 py-20 md:px-12" style={{ background: '#FAF5F7' }}>
          <h2 className="text-3xl font-semibold text-center mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Simple, honest pricing</h2>
          <p className="text-center mb-12" style={{ color: '#8B6E8D' }}>Start free. Upgrade when you're ready for everything.</p>
          <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Free */}
            <div className="p-8 rounded-2xl bg-white border" style={{ borderColor: '#EDE0E8' }}>
              <h3 className="text-xl font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Free</h3>
              <p className="text-3xl font-bold mb-6" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>$0<span className="text-base font-normal text-muted">/forever</span></p>
              <ul className="space-y-2 mb-8">
                {['1 care recipient', '5 medications + 5 appointments', '3 resource articles/week', '3 local searches/month', 'Community forum', 'Crisis line access'].map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm" style={{ color: '#2D1F2E' }}>
                    <span style={{ color: '#6B8E7F' }}>✓</span> {f}
                  </li>
                ))}
              </ul>
              <Link to="/signup" className="block w-full py-3 text-center rounded-xl text-sm font-semibold border transition-all hover:bg-primary hover:text-white" style={{ borderColor: '#5C3D5E', color: '#5C3D5E' }}>
                Get started free
              </Link>
            </div>
            {/* Premium */}
            <div className="p-8 rounded-2xl relative overflow-hidden" style={{ background: '#5C3D5E' }}>
              <div className="absolute top-4 right-4 text-xs font-bold uppercase tracking-wide px-2 py-1 rounded" style={{ background: '#E8A0B0', color: '#2D1F2E' }}>Most popular</div>
              <h3 className="text-xl font-semibold mb-1 text-white" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Premium</h3>
              <p className="text-3xl font-bold mb-6 text-white" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>$9.99<span className="text-base font-normal opacity-70">/mo</span></p>
              <ul className="space-y-2 mb-8">
                {['Everything in Free', 'Unlimited care recipients', 'Unlimited medications & appointments', 'Full resource library', 'Meal planning + recipe cards', 'Payment navigation tools', 'Legal tools & guides', 'Unlimited local searches'].map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-white">
                    <span style={{ color: '#E8A0B0' }}>✓</span> {f}
                  </li>
                ))}
              </ul>
              <button
                data-locus-checkout="9fba6f43-ba39-4781-a6c6-17a4122405a7"
                data-new-tab="true"
                className="w-full py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90 btn-pulse"
                style={{ background: '#E8A0B0', color: '#2D1F2E' }}
              >
                Subscribe — $9.99/mo
              </button>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="px-6 py-10 md:px-12 text-center border-t" style={{ borderColor: '#EDE0E8' }}>
          <p className="font-semibold mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Ready2Care</p>
          <p className="text-sm max-w-lg mx-auto" style={{ color: '#8B6E8D' }}>The whole-life companion for anyone caring for someone they love, from the first overwhelmed day to every step after.</p>
          <p className="text-xs mt-4" style={{ color: '#C4A8C6' }}>© {new Date().getFullYear()} Ready2Care. All rights reserved.</p>
        </footer>
      </div>
    </>
  );
}
