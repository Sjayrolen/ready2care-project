import { useEffect, useState, FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import { PageSkeleton } from '../components/SkeletonLoader';

type Tab = 'meds' | 'appointments' | 'journal' | 'contacts';
interface CareRecipient { id: number; name: string; date_of_birth: string | null; conditions: string[]; }
interface Medication { id: number; name: string; dosage: string; frequency: string; refill_date: string | null; notes: string | null; taken_today: number; needs_refill: boolean; }
interface Appointment { id: number; title: string; datetime: string; provider: string | null; location: string | null; notes: string | null; }
interface JournalEntry { id: number; mood: string | null; created_at: string; }
interface EmergencyContact { id: number; name: string; relationship: string | null; phone: string | null; is_primary: number; }

const MOODS = [
  { key: 'great', emoji: '😊', label: 'Great' },
  { key: 'good', emoji: '🙂', label: 'Good' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'hard', emoji: '😔', label: 'Hard' },
  { key: 'rough', emoji: '😢', label: 'Rough' },
];

async function apiFetch<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Request failed');
  return res.json() as Promise<T>;
}
async function apiPost<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) });
  if (!res.ok) { const err = await res.json() as { error: string }; throw new Error(err.error || 'Request failed'); }
  return res.json() as Promise<T>;
}
async function apiDelete(url: string) {
  return fetch(url, { method: 'DELETE', credentials: 'include' });
}

export default function CarePlan() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [tab, setTab] = useState<Tab>('meds');
  const [recipients, setRecipients] = useState<CareRecipient[]>([]);
  const [selected, setSelected] = useState<CareRecipient | null>(null);
  const [loading, setLoading] = useState(true);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [appts, setAppts] = useState<Appointment[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [taking, setTaking] = useState<number | null>(null);
  const [error, setError] = useState('');

  // Add recipient form
  const [showAddRecipient, setShowAddRecipient] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newConditions, setNewConditions] = useState('');

  // Add medication form
  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medFreq, setMedFreq] = useState('');
  const [medRefill, setMedRefill] = useState('');

  // Add appointment form
  const [showAddAppt, setShowAddAppt] = useState(false);
  const [apptTitle, setApptTitle] = useState('');
  const [apptDatetime, setApptDatetime] = useState('');
  const [apptProvider, setApptProvider] = useState('');
  const [apptLocation, setApptLocation] = useState('');

  // Journal form
  const [journalText, setJournalText] = useState('');
  const [journalMood, setJournalMood] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);

  // Contact form
  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactPrimary, setContactPrimary] = useState(false);

  useEffect(() => {
    analytics.featureUsed('care_plan');
    apiFetch<CareRecipient[]>('/api/care-recipients').then(data => {
      setRecipients(data);
      if (data.length > 0) setSelected(data[0]);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selected) return;
    loadTabData(tab);
  }, [selected, tab]);

  const loadTabData = (t: Tab) => {
    if (!selected) return;
    if (t === 'meds') apiFetch<Medication[]>(`/api/medications?recipientId=${selected.id}`).then(setMeds).catch(() => {});
    if (t === 'appointments') apiFetch<Appointment[]>(`/api/appointments?recipientId=${selected.id}`).then(setAppts).catch(() => {});
    if (t === 'journal') apiFetch<JournalEntry[]>(`/api/journal?recipientId=${selected.id}`).then(setJournal).catch(() => {});
    if (t === 'contacts') apiFetch<EmergencyContact[]>(`/api/emergency-contacts?recipientId=${selected.id}`).then(setContacts).catch(() => {});
  };

  const takeMed = async (id: number) => {
    setTaking(id);
    try {
      const res = await fetch(`/api/medications/${id}/take`, { method: 'POST', credentials: 'include' });
      const data = await res.json() as { taken: boolean };
      setMeds(prev => prev.map(m => m.id === id ? { ...m, taken_today: data.taken ? 1 : 0 } : m));
    } catch { /* ignore */ }
    setTaking(null);
  };

  const addRecipient = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const r = await apiPost<CareRecipient>('/api/care-recipients', { name: newName, date_of_birth: newDob || undefined, conditions: newConditions.split(',').map(s => s.trim()).filter(Boolean) });
      setRecipients(prev => [...prev, r]);
      setSelected(r);
      setShowAddRecipient(false);
      setNewName(''); setNewDob(''); setNewConditions('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to add recipient'); }
  };

  const addMed = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError('');
    try {
      const m = await apiPost<Medication>('/api/medications', { care_recipient_id: selected.id, name: medName, dosage: medDosage, frequency: medFreq, refill_date: medRefill || undefined });
      setMeds(prev => [...prev, m]);
      setShowAddMed(false);
      setMedName(''); setMedDosage(''); setMedFreq(''); setMedRefill('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to add medication'); }
  };

  const deleteMed = async (id: number) => {
    await apiDelete(`/api/medications/${id}`);
    setMeds(prev => prev.filter(m => m.id !== id));
  };

  const addAppt = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError('');
    try {
      const a = await apiPost<Appointment>('/api/appointments', { care_recipient_id: selected.id, title: apptTitle, datetime: apptDatetime, provider: apptProvider, location: apptLocation });
      setAppts(prev => [...prev, a].sort((x, y) => new Date(x.datetime).getTime() - new Date(y.datetime).getTime()));
      setShowAddAppt(false);
      setApptTitle(''); setApptDatetime(''); setApptProvider(''); setApptLocation('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to add appointment'); }
  };

  const deleteAppt = async (id: number) => {
    await apiDelete(`/api/appointments/${id}`);
    setAppts(prev => prev.filter(a => a.id !== id));
  };

  const saveJournal = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !journalMood) return;
    setSavingJournal(true);
    try {
      await apiPost('/api/journal', { care_recipient_id: selected.id, entry_text: journalText, mood: journalMood });
      await apiFetch<JournalEntry[]>(`/api/journal?recipientId=${selected.id}`).then(setJournal);
      setJournalText(''); setJournalMood('');
    } catch { /* ignore */ }
    setSavingJournal(false);
  };

  const addContact = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const c = await apiPost<EmergencyContact>('/api/emergency-contacts', { care_recipient_id: selected.id, name: contactName, relationship: contactRel, phone: contactPhone, is_primary: contactPrimary });
      setContacts(prev => [...prev, c].sort((a, b) => b.is_primary - a.is_primary));
      setShowAddContact(false);
      setContactName(''); setContactRel(''); setContactPhone(''); setContactPrimary(false);
    } catch { /* ignore */ }
  };

  const deleteContact = async (id: number) => {
    await apiDelete(`/api/emergency-contacts/${id}`);
    setContacts(prev => prev.filter(c => c.id !== id));
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'meds', label: 'Medications' },
    { key: 'appointments', label: 'Appointments' },
    { key: 'journal', label: 'Journal' },
    { key: 'contacts', label: 'Emergency Contacts' },
  ];

  return (
    <>
      <Helmet><title>Care Plan | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Care Planning</h1>

        {error && <div className="mb-4 p-3 rounded-lg text-sm" style={{ background: 'rgba(232,160,176,0.2)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>{error}</div>}

        {loading ? <PageSkeleton /> : (
          <>
            {/* Recipient selector */}
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {recipients.map(r => (
                <button key={r.id} onClick={() => setSelected(r)} className="px-4 py-2 rounded-full text-sm font-medium transition-all" style={{ background: selected?.id === r.id ? '#5C3D5E' : 'white', color: selected?.id === r.id ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  {r.name}
                </button>
              ))}
              {(isPremium || recipients.length === 0) && (
                <button onClick={() => setShowAddRecipient(true)} className="px-4 py-2 rounded-full text-sm font-medium border-dashed transition-all hover:bg-primary/5" style={{ border: '1.5px dashed #C4A8C6', color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  + Add recipient
                </button>
              )}
            </div>

            {/* Add recipient modal */}
            {showAddRecipient && (
              <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: 'rgba(92,61,94,0.3)', backdropFilter: 'blur(4px)' }}>
                <form onSubmit={addRecipient} className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4">
                  <h3 className="text-xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Add Care Recipient</h3>
                  <input required value={newName} onChange={e => setNewName(e.target.value)} placeholder="Full name" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                  <input type="date" value={newDob} onChange={e => setNewDob(e.target.value)} className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                  <input value={newConditions} onChange={e => setNewConditions(e.target.value)} placeholder="Conditions (comma-separated)" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setShowAddRecipient(false)} className="flex-1 py-3 rounded-xl text-sm border" style={{ borderColor: '#C4A8C6', color: '#8B6E8D' }}>Cancel</button>
                    <button type="submit" className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>Add</button>
                  </div>
                </form>
              </div>
            )}

            {!selected ? (
              <div className="bg-white rounded-xl p-8 text-center shadow-card">
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Add a care recipient to get started.</p>
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className="flex gap-1 border-b mb-6 overflow-x-auto" style={{ borderColor: '#EDE0E8' }}>
                  {tabs.map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-all ${tab === t.key ? 'border-primary' : 'border-transparent'}`} style={{ color: tab === t.key ? '#5C3D5E' : '#8B6E8D', borderBottomColor: tab === t.key ? '#5C3D5E' : 'transparent', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* MEDICATIONS TAB */}
                {tab === 'meds' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{meds.length} medication{meds.length !== 1 ? 's' : ''}</p>
                      <button onClick={() => setShowAddMed(!showAddMed)} className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>+ Add</button>
                    </div>

                    {showAddMed && (
                      <form onSubmit={addMed} className="bg-white rounded-xl p-5 shadow-card space-y-3 mb-4">
                        <h4 className="font-semibold text-sm" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Add Medication</h4>
                        <input required value={medName} onChange={e => setMedName(e.target.value)} placeholder="Medication name" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <div className="grid grid-cols-2 gap-3">
                          <input value={medDosage} onChange={e => setMedDosage(e.target.value)} placeholder="Dosage (e.g. 500mg)" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                          <input value={medFreq} onChange={e => setMedFreq(e.target.value)} placeholder="Frequency" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        </div>
                        <input type="date" value={medRefill} onChange={e => setMedRefill(e.target.value)} placeholder="Refill date" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setShowAddMed(false)} className="flex-1 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', color: '#8B6E8D' }}>Cancel</button>
                          <button type="submit" className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>Save</button>
                        </div>
                      </form>
                    )}

                    {meds.length === 0 ? <p className="text-sm py-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No medications added yet.</p> : (
                      <div className="bg-white rounded-xl shadow-card overflow-hidden">
                        {meds.map((med, i) => (
                          <div key={med.id} className={`flex items-center justify-between p-4 ${i < meds.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#EDE0E8' }}>
                            <div className="flex items-center gap-3">
                              <button onClick={() => takeMed(med.id)} disabled={taking === med.id} className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all border-2 ${med.taken_today ? 'border-accent' : 'border-muted'}`} style={{ background: med.taken_today ? '#E8A0B0' : 'transparent', borderColor: med.taken_today ? '#E8A0B0' : '#C4A8C6', color: med.taken_today ? '#5C3D5E' : '#C4A8C6' }}>
                                {med.taken_today ? '✓' : ''}
                              </button>
                              <div>
                                <p className={`text-sm font-medium ${med.taken_today ? 'line-through opacity-60' : ''}`} style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{med.name}</p>
                                <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{med.dosage} — {med.frequency}</p>
                                {med.needs_refill && <span className="text-xs" style={{ color: '#E8A0B0' }}>⚠ Refill within 7 days</span>}
                              </div>
                            </div>
                            <button onClick={() => deleteMed(med.id)} className="text-xs ml-3 opacity-40 hover:opacity-100 transition-opacity" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>✕</button>
                          </div>
                        ))}
                      </div>
                    )}
                    {!isPremium && meds.length >= 5 && <p className="text-xs text-center py-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Free plan limit reached. <button onClick={() => setTab('meds')} className="underline" style={{ color: '#5C3D5E' }}>Upgrade</button> for unlimited.</p>}
                  </div>
                )}

                {/* APPOINTMENTS TAB */}
                {tab === 'appointments' && (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{appts.length} appointment{appts.length !== 1 ? 's' : ''}</p>
                      <button onClick={() => setShowAddAppt(!showAddAppt)} className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>+ Add</button>
                    </div>

                    {showAddAppt && (
                      <form onSubmit={addAppt} className="bg-white rounded-xl p-5 shadow-card space-y-3 mb-4">
                        <h4 className="font-semibold text-sm" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Add Appointment</h4>
                        <input required value={apptTitle} onChange={e => setApptTitle(e.target.value)} placeholder="Appointment title" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <input required type="datetime-local" value={apptDatetime} onChange={e => setApptDatetime(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <input value={apptProvider} onChange={e => setApptProvider(e.target.value)} placeholder="Provider / doctor" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <input value={apptLocation} onChange={e => setApptLocation(e.target.value)} placeholder="Location" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setShowAddAppt(false)} className="flex-1 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', color: '#8B6E8D' }}>Cancel</button>
                          <button type="submit" className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>Save</button>
                        </div>
                      </form>
                    )}

                    {appts.length === 0 ? <p className="text-sm py-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No appointments scheduled.</p> : (
                      <div className="bg-white rounded-xl shadow-card overflow-hidden">
                        {appts.map((appt, i) => {
                          const dt = new Date(appt.datetime);
                          return (
                            <div key={appt.id} className={`flex items-start justify-between p-4 ${i < appts.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#EDE0E8' }}>
                              <div>
                                <p className="text-sm font-medium" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{appt.title}</p>
                                <p className="text-xs mt-0.5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>
                                {appt.provider && <p className="text-xs" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{appt.provider}{appt.location ? ` · ${appt.location}` : ''}</p>}
                              </div>
                              <button onClick={() => deleteAppt(appt.id)} className="text-xs ml-3 opacity-40 hover:opacity-100 transition-opacity" style={{ color: '#5C3D5E' }}>✕</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* JOURNAL TAB */}
                {tab === 'journal' && (
                  <div>
                    <form onSubmit={saveJournal} className="bg-white rounded-xl p-5 shadow-card mb-5 space-y-4">
                      <h4 className="font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Add Journal Entry</h4>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>How is today?</p>
                        <div className="flex gap-3">
                          {MOODS.map(m => (
                            <button key={m.key} type="button" onClick={() => setJournalMood(m.key)} className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${journalMood === m.key ? 'scale-110' : 'opacity-60 hover:opacity-100'}`} style={{ background: journalMood === m.key ? 'rgba(232,160,176,0.2)' : 'transparent' }}>
                              <span className="text-2xl">{m.emoji}</span>
                              <span className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{m.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea value={journalText} onChange={e => setJournalText(e.target.value)} placeholder="What's on your mind? (encrypted, only you can read this)" rows={3} className="w-full px-3 py-2.5 rounded-lg border text-sm resize-none" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                      <button type="submit" disabled={!journalMood || savingJournal} className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 flex items-center gap-2" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
                        {savingJournal && <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />}
                        Save entry
                      </button>
                    </form>
                    <div className="space-y-3">
                      {journal.map(e => (
                        <div key={e.id} className="bg-white rounded-xl p-4 shadow-card flex items-center gap-4">
                          <span className="text-2xl">{MOODS.find(m => m.key === e.mood)?.emoji ?? '·'}</span>
                          <div>
                            <p className="text-xs font-medium" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{MOODS.find(m => m.key === e.mood)?.label ?? e.mood}</p>
                            <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{new Date(e.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                          </div>
                          <span className="ml-auto text-xs" style={{ color: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>🔒 encrypted</span>
                        </div>
                      ))}
                      {journal.length === 0 && <p className="text-sm py-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No journal entries yet.</p>}
                    </div>
                  </div>
                )}

                {/* EMERGENCY CONTACTS TAB */}
                {tab === 'contacts' && (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{contacts.length} contact{contacts.length !== 1 ? 's' : ''}</p>
                      <button onClick={() => setShowAddContact(!showAddContact)} className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>+ Add</button>
                    </div>

                    {showAddContact && (
                      <form onSubmit={addContact} className="bg-white rounded-xl p-5 shadow-card space-y-3 mb-4">
                        <h4 className="font-semibold text-sm" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Add Emergency Contact</h4>
                        <input required value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Full name" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <input value={contactRel} onChange={e => setContactRel(e.target.value)} placeholder="Relationship" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <input type="tel" value={contactPhone} onChange={e => setContactPhone(e.target.value)} placeholder="Phone number" className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6' }} />
                        <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                          <input type="checkbox" checked={contactPrimary} onChange={e => setContactPrimary(e.target.checked)} style={{ accentColor: '#5C3D5E' }} />
                          Set as primary contact
                        </label>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setShowAddContact(false)} className="flex-1 py-2 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', color: '#8B6E8D' }}>Cancel</button>
                          <button type="submit" className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>Save</button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-3">
                      {contacts.map(c => (
                        <div key={c.id} className={`bg-white rounded-xl p-4 shadow-card flex items-center justify-between`} style={{ borderLeft: c.is_primary ? '3px solid #E8A0B0' : '3px solid transparent' }}>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{c.name}</p>
                              {c.is_primary === 1 && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: 'rgba(232,160,176,0.3)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>Primary</span>}
                            </div>
                            {c.relationship && <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{c.relationship}</p>}
                          </div>
                          <div className="flex items-center gap-3">
                            {c.phone && <a href={`tel:${c.phone}`} className="text-sm font-medium px-3 py-1.5 rounded-lg" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{c.phone}</a>}
                            <button onClick={() => deleteContact(c.id)} className="text-xs opacity-40 hover:opacity-100" style={{ color: '#5C3D5E' }}>✕</button>
                          </div>
                        </div>
                      ))}
                      {contacts.length === 0 && <p className="text-sm py-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No emergency contacts added yet.</p>}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
