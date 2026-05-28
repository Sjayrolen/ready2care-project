import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import GateOverlay from '../components/GateOverlay';

interface Provider { id: string; name: string; category: string; categoryLabel: string; city: string; address: string; phone: string; rating: number; distance: string; description: string; }

const CATEGORIES = [
  { key: '', label: 'All Types' },
  { key: 'home-health', label: 'Home Health' },
  { key: 'adult-day-care', label: 'Adult Day Care' },
  { key: 'respite-care', label: 'Respite Care' },
  { key: 'medical-equipment', label: 'Medical Equipment' },
];

const DEMO_ZIPS: Record<string, string> = {
  '10001': 'New York', '11201': 'New York', '90001': 'Los Angeles', '90025': 'Los Angeles', '60601': 'Chicago', '60614': 'Chicago', '77002': 'Houston', '77027': 'Houston', '85003': 'Phoenix', '85016': 'Phoenix',
};

export default function Local() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [zip, setZip] = useState('');
  const [category, setCategory] = useState('');
  const [results, setResults] = useState<Provider[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showGate, setShowGate] = useState(false);
  const [monthlyRemaining, setMonthlyRemaining] = useState<number | null>(isPremium ? null : 3);

  const search = async () => {
    if (!zip) { setError('Please enter a zip code'); return; }
    setError('');
    setLoading(true);
    analytics.featureUsed('local_finder');
    try {
      const params = new URLSearchParams();
      params.set('zip', zip);
      if (category) params.set('category', category);
      const res = await fetch(`/api/local?${params}`, { credentials: 'include' });
      if (res.status === 403) { setShowGate(true); setLoading(false); return; }
      const data = await res.json() as Provider[];
      setResults(data);
      if (!isPremium) setMonthlyRemaining(prev => prev !== null ? Math.max(0, prev - 1) : null);
    } catch { setError('Search failed. Please try again.'); }
    setLoading(false);
  };

  return (
    <>
      <Helmet><title>Local Resources | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Local Resources</h1>
          {!isPremium && monthlyRemaining !== null && (
            <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{monthlyRemaining} free searches left this month</p>
          )}
        </div>

        <div className="bg-white rounded-xl p-5 shadow-card mb-6">
          <div className="flex flex-col md:flex-row gap-3">
            <input value={zip} onChange={e => setZip(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} placeholder="ZIP code (e.g. 10001, 90001)" className="flex-1 px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }} />
            <select value={category} onChange={e => setCategory(e.target.value)} className="md:w-48 px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }}>
              {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <button onClick={search} disabled={loading} className="px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 disabled:opacity-60" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {loading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              Search
            </button>
          </div>
          {error && <p className="text-xs mt-2" style={{ color: '#E8A0B0', fontFamily: 'Inter, system-ui, sans-serif' }}>{error}</p>}
          <p className="text-xs mt-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Try: {Object.keys(DEMO_ZIPS).slice(0, 5).join(', ')}
          </p>
        </div>

        {results !== null && (
          <div>
            <p className="text-sm mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{results.length} provider{results.length !== 1 ? 's' : ''} found{results[0]?.city ? ` near ${results[0].city}` : ''}</p>
            {results.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center shadow-card">
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No providers found for that zip code. Try a major city zip from our demo set or broaden your search.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {results.map(p => (
                  <div key={p.id} className="bg-white rounded-xl p-5 shadow-card card-stagger">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>{p.name}</h3>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{p.categoryLabel}</span>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', fontVariantNumeric: 'tabular-nums' }}>★ {p.rating}</p>
                        <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{p.distance}</p>
                      </div>
                    </div>
                    <p className="text-sm mb-3" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{p.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      <span>📍 {p.address}</span>
                      {p.phone && <a href={`tel:${p.phone}`} className="font-medium" style={{ color: '#5C3D5E' }}>📞 {p.phone}</a>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {showGate && <GateOverlay featureName="unlimited Local Resource searches" benefits={['Unlimited provider searches per month','Home health, adult day care, respite care & equipment','Real phone numbers and addresses','Filter by service category']} />}
      </div>
    </>
  );
}
