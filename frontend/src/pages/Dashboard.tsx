import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import { CardSkeleton } from '../components/SkeletonLoader';

interface CareRecipient { id: number; name: string; date_of_birth: string | null; conditions: string[]; }
interface Medication { id: number; name: string; dosage: string; frequency: string; taken_today: number; needs_refill: boolean; refill_date: string; }
interface Appointment { id: number; title: string; datetime: string; provider: string | null; location: string | null; }
interface JournalEntry { id: number; mood: string | null; created_at: string; }

async function apiFetch<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json() as Promise<T>;
}

const MOOD_EMOJI: Record<string, string> = { great: '😊', good: '🙂', okay: '😐', hard: '😔', rough: '😢' };

export default function Dashboard() {
  const { user } = useAuth();
  const [recipients, setRecipients] = useState<CareRecipient[]>([]);
  const [selected, setSelected] = useState<CareRecipient | null>(null);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [taking, setTaking] = useState<number | null>(null);

  useEffect(() => {
    analytics.featureUsed('dashboard');
    apiFetch<CareRecipient[]>('/api/care-recipients').then(data => {
      setRecipients(data);
      if (data.length > 0) setSelected(data[0]);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selected) return;
    Promise.all([
      apiFetch<Medication[]>(`/api/medications?recipientId=${selected.id}`),
      apiFetch<Appointment[]>(`/api/appointments?recipientId=${selected.id}`),
      apiFetch<JournalEntry[]>(`/api/journal?recipientId=${selected.id}&limit=7`),
    ]).then(([m, a, j]) => { setMeds(m); setAppts(a.slice(0, 3)); setJournal(j.slice(0, 7)); }).catch(() => {});
  }, [selected]);

  const takeMed = async (id: number) => {
    setTaking(id);
    try {
      const res = await fetch(`/api/medications/${id}/take`, { method: 'POST', credentials: 'include' });
      const data = await res.json() as { taken: boolean };
      setMeds(prev => prev.map(m => m.id === id ? { ...m, taken_today: data.taken ? 1 : 0 } : m));
    } catch { /* ignore */ }
    setTaking(null);
  };

  const today = new Date();
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const name = user?.email?.split('@')[0] ?? 'there';

  return (
    <>
      <Helmet>
        <title>Dashboard | Ready2Care</title>
      </Helmet>

      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>
            {greeting}, {name}.
          </h1>
          <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
            {today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">{[1,2,3].map(i => <CardSkeleton key={i} />)}</div>
        ) : recipients.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center shadow-card">
            <div className="text-4xl mb-3">♡</div>
            <h2 className="text-xl font-semibold mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Add your first care recipient</h2>
            <p className="text-sm mb-5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Start by adding the person you're caring for to see their medications, appointments, and more in one place.</p>
            <Link to="/care-plan" className="inline-block px-6 py-3 rounded-xl text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>
              Add care recipient
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Recipient selector */}
            {recipients.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {recipients.map(r => (
                  <button key={r.id} onClick={() => setSelected(r)} className="px-4 py-2 rounded-full text-sm font-medium transition-all" style={{ background: selected?.id === r.id ? '#5C3D5E' : 'white', color: selected?.id === r.id ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
                    {r.name}
                  </button>
                ))}
              </div>
            )}

            {/* Today's Care Summary */}
            {selected && (
              <div className="bg-white rounded-xl p-5 shadow-card card-stagger" style={{ borderLeft: '3px solid #E8A0B0', animationDelay: '0ms' }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Today's Care Summary</p>
                <h2 className="text-2xl font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>{selected.name}</h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  {selected.conditions.map(c => (
                    <span key={c} className="px-2.5 py-1 rounded-full text-xs font-medium" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{c}</span>
                  ))}
                  {selected.date_of_birth && (
                    <span className="px-2.5 py-1 rounded-full text-xs" style={{ background: '#FAF5F7', color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      Age {Math.floor((Date.now() - new Date(selected.date_of_birth).getTime()) / (365.25 * 86400000))}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Today's Medications */}
            <div className="bg-white rounded-xl p-5 shadow-card card-stagger" style={{ animationDelay: '80ms' }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', fontSize: '18px' }}>Today's Medications</h3>
                <Link to="/care-plan" className="text-xs font-medium" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>Manage →</Link>
              </div>
              {meds.length === 0 ? (
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No medications added yet.</p>
              ) : (
                <div className="space-y-2">
                  {meds.map(med => (
                    <div key={med.id} className={`flex items-center justify-between p-3 rounded-lg transition-all ${med.taken_today ? 'opacity-60' : ''}`} style={{ background: '#FAF5F7' }}>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${med.taken_today ? 'line-through' : ''}`} style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{med.name}</p>
                        <p className="text-xs mt-0.5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{med.dosage} — {med.frequency}</p>
                        {med.needs_refill && <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: 'rgba(232,160,176,0.3)', color: '#5C3D5E' }}>⚠ Refill soon</span>}
                      </div>
                      <button
                        onClick={() => takeMed(med.id)}
                        disabled={taking === med.id}
                        className={`ml-3 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${med.taken_today ? 'check-pop' : 'border-2'}`}
                        style={{
                          background: med.taken_today ? '#E8A0B0' : 'transparent',
                          borderColor: med.taken_today ? 'transparent' : '#C4A8C6',
                          color: med.taken_today ? '#5C3D5E' : '#C4A8C6',
                        }}
                        aria-label={med.taken_today ? 'Mark as not taken' : 'Mark as taken'}
                      >
                        {taking === med.id ? (
                          <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <span className="text-xs font-bold">{med.taken_today ? '✓' : ''}</span>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Appointments */}
            <div className="bg-white rounded-xl p-5 shadow-card card-stagger" style={{ animationDelay: '160ms' }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', fontSize: '18px' }}>Upcoming Appointments</h3>
                <Link to="/care-plan" className="text-xs font-medium" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>Manage →</Link>
              </div>
              {appts.length === 0 ? (
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No upcoming appointments.</p>
              ) : (
                <div className="space-y-3">
                  {appts.map((appt, i) => {
                    const dt = new Date(appt.datetime);
                    const isToday = dt.toDateString() === today.toDateString();
                    const isTomorrow = dt.toDateString() === new Date(today.getTime() + 86400000).toDateString();
                    const label = isToday ? 'Today' : isTomorrow ? 'Tomorrow' : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    return (
                      <div key={appt.id} className="flex items-start gap-3 card-stagger" style={{ animationDelay: `${i * 50}ms` }}>
                        <div className="flex-shrink-0 w-12 text-center">
                          <p className="text-xs font-bold uppercase" style={{ color: isToday ? '#E8A0B0' : '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{label}</p>
                          <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>
                        </div>
                        <div className="flex-1 p-3 rounded-lg" style={{ background: '#FAF5F7' }}>
                          <p className="text-sm font-medium" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{appt.title}</p>
                          {appt.provider && <p className="text-xs mt-0.5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{appt.provider}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mood trend + quick actions */}
            <div className="grid grid-cols-2 gap-4 card-stagger" style={{ animationDelay: '240ms' }}>
              <div className="bg-white rounded-xl p-5 shadow-card">
                <h3 className="text-sm font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Recent Moods</h3>
                <div className="flex gap-1">
                  {journal.slice(0, 7).reverse().map(j => (
                    <span key={j.id} className="text-lg" title={j.mood ?? ''}>{MOOD_EMOJI[j.mood ?? ''] ?? '·'}</span>
                  ))}
                  {journal.length === 0 && <span className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No entries yet</span>}
                </div>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-card space-y-2">
                <h3 className="text-sm font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Quick Actions</h3>
                <Link to="/care-plan" className="block text-xs font-medium py-1.5 px-3 rounded-lg transition-all hover:opacity-80" style={{ background: 'rgba(92,61,94,0.08)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>+ Log medication</Link>
                <Link to="/care-plan" className="block text-xs font-medium py-1.5 px-3 rounded-lg transition-all hover:opacity-80" style={{ background: 'rgba(92,61,94,0.08)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>+ Add appointment</Link>
                <Link to="/support" className="block text-xs font-medium py-1.5 px-3 rounded-lg transition-all hover:opacity-80" style={{ background: 'rgba(107,142,127,0.1)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>Check in on yourself →</Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
