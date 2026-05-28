import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';

interface User { id: number; email: string; role: string; subscription_status: string; created_at: string; last_login: string | null; }
interface AuditEntry { id: number; user_id: number | null; user_email: string | null; action: string; resource: string | null; ip_address: string | null; created_at: string; }
interface Stats { total_users: number; premium_users: number; dau: number; }

export default function Admin() {
  const [tab, setTab] = useState<'stats' | 'users' | 'audit'>('stats');
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    if (tab === 'users' && users.length === 0) loadUsers();
    if (tab === 'audit' && audit.length === 0) loadAudit();
  }, [tab]);

  const loadStats = async () => {
    const res = await fetch('/api/admin/stats', { credentials: 'include' });
    const d = await res.json() as Stats;
    setStats(d);
  };
  const loadUsers = async () => {
    setLoading(true);
    const res = await fetch('/api/admin/users', { credentials: 'include' });
    setUsers(await res.json() as User[]);
    setLoading(false);
  };
  const loadAudit = async () => {
    setLoading(true);
    const res = await fetch('/api/admin/audit-log', { credentials: 'include' });
    setAudit(await res.json() as AuditEntry[]);
    setLoading(false);
  };
  const toggleSubscription = async (userId: number, currentStatus: string) => {
    const newStatus = currentStatus === 'premium' ? 'free' : 'premium';
    await fetch(`/api/admin/users/${userId}/subscription`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ status: newStatus }) });
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, subscription_status: newStatus } : u));
  };

  return (
    <>
      <Helmet><title>Admin | Care Compliance</title></Helmet>
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Admin Dashboard</h1>

        <div className="flex gap-1 border-b mb-6" style={{ borderColor: '#EDE0E8' }}>
          {(['stats', 'users', 'audit'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className="px-4 py-2.5 text-sm font-medium capitalize border-b-2 transition-all" style={{ color: tab === t ? '#5C3D5E' : '#8B6E8D', borderBottomColor: tab === t ? '#5C3D5E' : 'transparent', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {t === 'audit' ? 'Audit Log' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'stats' && stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Total Users', value: stats.total_users },
              { label: 'Premium Users', value: stats.premium_users },
              { label: 'DAU (last 24h)', value: stats.dau },
            ].map((s, i) => (
              <div key={i} className="bg-white rounded-xl p-6 shadow-card text-center">
                <p className="text-4xl font-bold mb-1" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', fontVariantNumeric: 'tabular-nums' }}>{s.value}</p>
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'users' && (
          <div>
            {loading ? <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Loading…</p> : (
              <div className="bg-white rounded-xl shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #EDE0E8', background: '#FAF5F7' }}>
                        {['Email', 'Role', 'Plan', 'Joined', 'Last Login', ''].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: '#5C3D5E', letterSpacing: '0.08em' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u, i) => (
                        <tr key={u.id} style={{ borderBottom: i < users.length - 1 ? '1px solid #EDE0E8' : 'none' }}>
                          <td className="px-4 py-3" style={{ color: '#2D1F2E' }}>{u.email}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded text-xs" style={{ background: u.role === 'admin' ? 'rgba(92,61,94,0.15)' : '#FAF5F7', color: u.role === 'admin' ? '#5C3D5E' : '#8B6E8D' }}>{u.role}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded text-xs font-medium" style={{ background: u.subscription_status === 'premium' ? 'rgba(232,160,176,0.3)' : '#FAF5F7', color: u.subscription_status === 'premium' ? '#5C3D5E' : '#8B6E8D' }}>{u.subscription_status}</span>
                          </td>
                          <td className="px-4 py-3 text-xs" style={{ color: '#8B6E8D' }}>{new Date(u.created_at).toLocaleDateString()}</td>
                          <td className="px-4 py-3 text-xs" style={{ color: '#8B6E8D' }}>{u.last_login ? new Date(u.last_login).toLocaleDateString() : '—'}</td>
                          <td className="px-4 py-3">
                            <button onClick={() => toggleSubscription(u.id, u.subscription_status)} className="text-xs px-3 py-1.5 rounded-lg font-medium transition-all hover:opacity-80" style={{ background: u.subscription_status === 'premium' ? 'rgba(196,168,198,0.2)' : 'rgba(232,160,176,0.2)', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                              {u.subscription_status === 'premium' ? 'Downgrade' : 'Upgrade'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'audit' && (
          <div>
            {loading ? <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Loading…</p> : (
              <div className="bg-white rounded-xl shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #EDE0E8', background: '#FAF5F7' }}>
                        {['Time', 'User', 'Action', 'Resource', 'IP'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: '#5C3D5E', letterSpacing: '0.08em' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {audit.map((a, i) => (
                        <tr key={a.id} style={{ borderBottom: i < audit.length - 1 ? '1px solid #EDE0E8' : 'none' }}>
                          <td className="px-4 py-2.5 text-xs whitespace-nowrap" style={{ color: '#8B6E8D' }}>{new Date(a.created_at).toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-xs" style={{ color: '#2D1F2E' }}>{a.user_email ?? `User ${a.user_id}`}</td>
                          <td className="px-4 py-2.5 text-xs font-mono" style={{ color: '#5C3D5E' }}>{a.action}</td>
                          <td className="px-4 py-2.5 text-xs" style={{ color: '#8B6E8D' }}>{a.resource ?? '—'}</td>
                          <td className="px-4 py-2.5 text-xs" style={{ color: '#8B6E8D' }}>{a.ip_address ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
