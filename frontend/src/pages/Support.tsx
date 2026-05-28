import { useEffect, useState, FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';

type SupportTab = 'forum' | 'therapists' | 'selfcare';
interface Post { id: number; category: string; title: string; content: string; created_at: string; user_email: string; reply_count: number; }
interface Reply { id: number; content: string; created_at: string; user_email: string; }
interface PostDetail { post: Post; replies: Reply[]; }
interface Checkin { id: number; sleep_hours: number | null; stress_level: number | null; self_care_note: string | null; created_at: string; }

const FORUM_CATS = ['All', 'Caregiver Burnout', 'Grief & Loss', 'Daily Wins', 'Ask the Community'];

const THERAPISTS = [
  { name: 'Dr. Anika Patel, LCSW', specializations: ['Caregiver burnout', 'Dementia family support'], telehealth: true, accepts: 'Most major insurance' },
  { name: 'Marcus Johnson, LPC', specializations: ['Grief and loss', 'Family systems'], telehealth: true, accepts: 'Sliding scale available' },
  { name: 'Sarah Chen, PhD', specializations: ['Developmental disabilities', 'Stress management'], telehealth: false, accepts: 'Private pay, some insurance' },
  { name: 'Ramona Delgado, LMFT', specializations: ['Caregiver guilt', 'Anticipatory grief', 'Couples'], telehealth: true, accepts: 'BCBS, Aetna, United' },
  { name: 'James O\'Brien, LCSW', specializations: ['Veterans caregiving', 'PTSD', 'Family trauma'], telehealth: true, accepts: 'VA referrals accepted' },
];

const CRISIS_RESOURCES = [
  { name: '988 Suicide & Crisis Lifeline', detail: 'Call or text 988 — 24/7. For yourself or someone you\'re worried about.', action: 'Call 988', href: 'tel:988' },
  { name: 'NAMI Helpline', detail: 'National Alliance on Mental Illness: 1-800-950-NAMI (6264), Mon–Fri 10am–10pm ET.', action: 'Call NAMI', href: 'tel:18009506264' },
  { name: 'Caregiver Action Network', detail: 'Peer support and crisis resources for family caregivers: 1-855-227-3640.', action: 'Call CAN', href: 'tel:18552273640' },
];

export default function Support() {
  const { user } = useAuth();
  const [tab, setTab] = useState<SupportTab>('forum');
  const [forumCat, setForumCat] = useState('All');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [openPost, setOpenPost] = useState<PostDetail | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showNewPost, setShowNewPost] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCat, setNewCat] = useState('Caregiver Burnout');
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [sleep, setSleep] = useState('');
  const [stress, setStress] = useState('');
  const [selfCareNote, setSelfCareNote] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);

  useEffect(() => {
    analytics.featureUsed('support');
    loadPosts();
  }, [forumCat]);

  useEffect(() => {
    if (tab === 'selfcare') {
      fetch('/api/self-care?limit=14', { credentials: 'include' }).then(r => r.json()).then((d: Checkin[]) => setCheckins(d)).catch(() => {});
    }
  }, [tab]);

  const loadPosts = async () => {
    setLoadingPosts(true);
    const url = forumCat === 'All' ? '/api/forum/posts' : `/api/forum/posts?category=${encodeURIComponent(forumCat)}`;
    const res = await fetch(url, { credentials: 'include' });
    const data = await res.json() as Post[];
    setPosts(data);
    setLoadingPosts(false);
  };

  const openPostDetail = async (post: Post) => {
    const res = await fetch(`/api/forum/posts/${post.id}`, { credentials: 'include' });
    const data = await res.json() as PostDetail;
    setOpenPost(data);
  };

  const submitReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!openPost || !replyText.trim()) return;
    const res = await fetch(`/api/forum/posts/${openPost.post.id}/replies`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ content: replyText }) });
    const reply = await res.json() as Reply;
    setOpenPost(prev => prev ? { ...prev, replies: [...prev.replies, reply] } : null);
    setReplyText('');
  };

  const submitPost = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/forum/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ category: newCat, title: newTitle, content: newContent }) });
    if (res.ok) { setShowNewPost(false); setNewTitle(''); setNewContent(''); loadPosts(); }
  };

  const saveCheckin = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCheckin(true);
    const res = await fetch('/api/self-care', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ sleep_hours: Number(sleep) || undefined, stress_level: Number(stress) || undefined, self_care_note: selfCareNote || undefined }) });
    const c = await res.json() as Checkin;
    setCheckins(prev => [c, ...prev]);
    setSleep(''); setStress(''); setSelfCareNote('');
    setSavingCheckin(false);
  };

  const tabs: { key: SupportTab; label: string }[] = [
    { key: 'forum', label: 'Community Forum' },
    { key: 'therapists', label: 'Therapists' },
    { key: 'selfcare', label: 'Self-Care Tracker' },
  ];

  return (
    <>
      <Helmet><title>Emotional Support | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Emotional Support</h1>

        {/* Crisis resources always visible at top */}
        <div className="rounded-xl p-4 mb-6" style={{ background: 'linear-gradient(135deg, #FAF5F7 0%, rgba(107,142,127,0.08) 100%)' }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Crisis Resources — always here</p>
          <div className="flex flex-wrap gap-3">
            {CRISIS_RESOURCES.map(r => (
              <a key={r.name} href={r.href} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:opacity-90" style={{ background: '#E8A0B0', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {r.action}
              </a>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b mb-6" style={{ borderColor: '#EDE0E8' }}>
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-all`} style={{ color: tab === t.key ? '#5C3D5E' : '#8B6E8D', borderBottomColor: tab === t.key ? '#5C3D5E' : 'transparent', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* FORUM */}
        {tab === 'forum' && (
          <div>
            {openPost ? (
              <div>
                <button onClick={() => setOpenPost(null)} className="flex items-center gap-2 text-sm mb-4 hover:opacity-80 transition-opacity" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  ← Back to forum
                </button>
                <div className="bg-white rounded-xl p-5 shadow-card mb-4">
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{openPost.post.category}</span>
                  <h2 className="text-xl font-semibold mt-2 mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{openPost.post.title}</h2>
                  <p className="text-xs mb-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{new Date(openPost.post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  <p className="text-sm leading-relaxed" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{openPost.post.content}</p>
                </div>
                {openPost.replies.map(r => (
                  <div key={r.id} className="bg-white rounded-xl p-4 shadow-card mb-3 ml-4">
                    <p className="text-xs mb-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                    <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{r.content}</p>
                  </div>
                ))}
                <form onSubmit={submitReply} className="mt-4 space-y-3">
                  <textarea value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Share your thoughts with this caregiver…" rows={3} className="w-full px-4 py-3 rounded-xl border text-sm resize-none" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: 'white' }} />
                  <button type="submit" disabled={!replyText.trim()} className="px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
                    Post reply
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                    {FORUM_CATS.map(c => (
                      <button key={c} onClick={() => setForumCat(c)} className="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 transition-all" style={{ background: forumCat === c ? '#5C3D5E' : 'white', color: forumCat === c ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
                        {c}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setShowNewPost(!showNewPost)} className="px-4 py-2 rounded-lg text-xs font-semibold flex-shrink-0 ml-3" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>+ Post</button>
                </div>

                {showNewPost && (
                  <form onSubmit={submitPost} className="bg-white rounded-xl p-5 shadow-card mb-4 space-y-3">
                    <select value={newCat} onChange={e => setNewCat(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      {FORUM_CATS.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input required value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Post title…" className="w-full px-3 py-2.5 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                    <textarea required value={newContent} onChange={e => setNewContent(e.target.value)} placeholder="Share what's on your mind…" rows={4} className="w-full px-3 py-2.5 rounded-lg border text-sm resize-none" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setShowNewPost(false)} className="flex-1 py-2.5 rounded-xl border text-sm" style={{ borderColor: '#C4A8C6', color: '#8B6E8D' }}>Cancel</button>
                      <button type="submit" className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7' }}>Post</button>
                    </div>
                  </form>
                )}

                {loadingPosts ? (
                  <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse"><div className="skeleton h-5 w-3/4 mb-2" /><div className="skeleton h-4 w-full" /></div>)}</div>
                ) : (
                  <div className="space-y-3">
                    {posts.map(post => (
                      <div key={post.id} className="bg-white rounded-xl p-5 shadow-card cursor-pointer hover:shadow-card-hover transition-shadow" onClick={() => openPostDetail(post)}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{post.category}</span>
                          <span className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{post.reply_count} replies</span>
                        </div>
                        <h3 className="font-semibold mt-1 mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{post.title}</h3>
                        <p className="text-sm line-clamp-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{post.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* THERAPISTS */}
        {tab === 'therapists' && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Therapists who specialize in supporting family caregivers. Contact directly to verify current availability and insurance.</p>
            {THERAPISTS.map((t, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{t.name}</h3>
                  {t.telehealth && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>Telehealth</span>}
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {t.specializations.map(s => <span key={s} className="text-xs px-2 py-0.5 rounded" style={{ background: '#FAF5F7', color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{s}</span>)}
                </div>
                <p className="text-xs" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{t.accepts}</p>
              </div>
            ))}
          </div>
        )}

        {/* SELF-CARE TRACKER */}
        {tab === 'selfcare' && (
          <div>
            <form onSubmit={saveCheckin} className="bg-white rounded-xl p-5 shadow-card mb-5 space-y-4">
              <h2 className="font-semibold text-lg" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Today's Check-In</h2>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Hours of sleep last night</label>
                <input type="number" min={0} max={24} step={0.5} value={sleep} onChange={e => setSleep(e.target.value)} placeholder="e.g. 7" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Stress level today (1 = calm, 5 = overwhelmed)</label>
                <div className="flex gap-2">
                  {[1,2,3,4,5].map(n => (
                    <button key={n} type="button" onClick={() => setStress(String(n))} className="w-10 h-10 rounded-full text-sm font-semibold transition-all" style={{ background: stress === String(n) ? '#5C3D5E' : 'white', color: stress === String(n) ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>One thing I did for myself today</label>
                <input value={selfCareNote} onChange={e => setSelfCareNote(e.target.value)} placeholder="Even small things count — a walk, a good meal, 10 quiet minutes…" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
              </div>
              <button type="submit" disabled={savingCheckin} className="px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 disabled:opacity-50" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {savingCheckin && <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />}
                Save check-in
              </button>
            </form>

            {checkins.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Recent Check-Ins</h3>
                <div className="space-y-3">
                  {checkins.map(c => (
                    <div key={c.id} className="bg-white rounded-xl p-4 shadow-card flex items-center gap-4">
                      <div className="text-center flex-shrink-0">
                        <p className="text-xs font-bold" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', fontVariantNumeric: 'tabular-nums' }}>{c.stress_level}/5</p>
                        <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>stress</p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}{c.sleep_hours ? ` · ${c.sleep_hours}h sleep` : ''}</p>
                        {c.self_care_note && <p className="text-sm truncate" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>"{c.self_care_note}"</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
