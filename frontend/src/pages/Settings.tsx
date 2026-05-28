import { useState, FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { user, refreshUser } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [email, setEmail] = useState(user?.email || '');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileMsg('');
    try {
      const res = await fetch('/api/settings/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email }) });
      if (!res.ok) { const err = await res.json() as { error: string }; setProfileMsg(err.error); } else { await refreshUser(); setProfileMsg('Profile updated successfully.'); }
    } catch { setProfileMsg('Failed to save. Try again.'); }
    setSaving(false);
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setPwdMsg('');
    try {
      const res = await fetch('/api/settings/password', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ current_password: currentPwd, new_password: newPwd }) });
      if (!res.ok) { const err = await res.json() as { error: string }; setPwdMsg(err.error); } else { setPwdMsg('Password changed successfully.'); setCurrentPwd(''); setNewPwd(''); }
    } catch { setPwdMsg('Failed to change password. Try again.'); }
    setSaving(false);
  };

  return (
    <>
      <Helmet><title>Settings | Ready2Care</title></Helmet>
      <div className="max-w-xl mx-auto space-y-6">
        <h1 className="text-3xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Settings</h1>

        {/* Account */}
        <div className="bg-white rounded-xl p-6 shadow-card">
          <h2 className="text-lg font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Account Information</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Email address</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }} />
            </div>
            {profileMsg && <p className="text-xs" style={{ color: profileMsg.includes('success') ? '#6B8E7F' : '#E8A0B0', fontFamily: 'Inter, system-ui, sans-serif' }}>{profileMsg}</p>}
            <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>Save changes</button>
          </form>
        </div>

        {/* Password */}
        <div className="bg-white rounded-xl p-6 shadow-card">
          <h2 className="text-lg font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Change Password</h2>
          <form onSubmit={savePassword} className="space-y-3">
            <input type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} placeholder="Current password" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }} />
            <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="New password (min 8 chars)" minLength={8} className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }} />
            {pwdMsg && <p className="text-xs" style={{ color: pwdMsg.includes('success') ? '#6B8E7F' : '#E8A0B0', fontFamily: 'Inter, system-ui, sans-serif' }}>{pwdMsg}</p>}
            <button type="submit" disabled={saving || !currentPwd || !newPwd} className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>Change password</button>
          </form>
        </div>

        {/* Subscription */}
        <div className="bg-white rounded-xl p-6 shadow-card">
          <h2 className="text-lg font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Subscription</h2>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: isPremium ? '#E8A0B0' : '#EDE0E8' }}>
              <span style={{ color: isPremium ? '#5C3D5E' : '#8B6E8D' }}>{isPremium ? '✦' : '○'}</span>
            </div>
            <div>
              <p className="font-medium text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{isPremium ? 'Premium Plan' : 'Free Plan'}</p>
              <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{isPremium ? '$9.99/month · All features unlocked' : 'Upgrade to unlock all features'}</p>
            </div>
          </div>
          {!isPremium ? (
            <button
              data-locus-checkout="9fba6f43-ba39-4781-a6c6-17a4122405a7"
              data-new-tab="true"
              className="w-full py-3 rounded-xl text-sm font-semibold btn-pulse"
              style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
            >
              Upgrade to Premium — $9.99/mo
            </button>
          ) : (
            <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>To manage your billing or cancel, contact support or manage via Stripe customer portal.</p>
          )}
        </div>

        {/* HIPAA / Privacy */}
        <div className="bg-white rounded-xl p-6 shadow-card">
          <h2 className="text-lg font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Privacy &amp; Data Handling</h2>
          <div className="space-y-3 text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif', lineHeight: 1.6 }}>
            <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'rgba(107,142,127,0.08)' }}>
              <span style={{ color: '#6B8E7F' }}>🔒</span>
              <p><strong>Encryption at rest:</strong> Journal entries are encrypted using AES-256 before storage. Only you can read them.</p>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'rgba(107,142,127,0.08)' }}>
              <span style={{ color: '#6B8E7F' }}>⏱</span>
              <p><strong>Session timeout:</strong> Sessions expire after 30 minutes of inactivity for your security.</p>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'rgba(107,142,127,0.08)' }}>
              <span style={{ color: '#6B8E7F' }}>🚫</span>
              <p><strong>No PHI in logs:</strong> We never log or share personal health information. Audit logs record only action types, not content.</p>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'rgba(107,142,127,0.08)' }}>
              <span style={{ color: '#6B8E7F' }}>📊</span>
              <p><strong>Analytics:</strong> We use PostHog to track feature usage (not health content) to improve the product. No health data is included.</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
