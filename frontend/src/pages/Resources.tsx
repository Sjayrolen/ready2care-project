import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import GateOverlay from '../components/GateOverlay';

interface Article { id: string; category: string; title: string; excerpt: string; readTime: string; isPremium: boolean; content?: string; remaining?: number | null; }

const CATEGORIES = ['All', 'Dementia Care', 'Diabetes Management', 'Mobility & Physical Care', 'Developmental Disabilities', 'Mental Health', 'Legal & Financial', 'Veterans Care', 'End-of-Life Planning'];

export default function Resources() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [articles, setArticles] = useState<Article[]>([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedContent, setExpandedContent] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingArticle, setLoadingArticle] = useState<string | null>(null);
  const [weeklyRemaining, setWeeklyRemaining] = useState<number | null>(null);
  const [showGate, setShowGate] = useState(false);

  useEffect(() => {
    analytics.featureUsed('resources');
    fetch('/api/resources', { credentials: 'include' }).then(r => r.json()).then((data: Article[]) => {
      setArticles(data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const toggleArticle = async (article: Article) => {
    if (expandedId === article.id) { setExpandedId(null); return; }
    if (expandedContent[article.id]) { setExpandedId(article.id); return; }

    setLoadingArticle(article.id);
    try {
      const res = await fetch(`/api/resources/${article.id}`, { credentials: 'include' });
      if (res.status === 403) {
        setShowGate(true);
        setLoadingArticle(null);
        return;
      }
      const data = await res.json() as Article;
      setExpandedContent(prev => ({ ...prev, [article.id]: data.content ?? '' }));
      setExpandedId(article.id);
      if (!isPremium) setWeeklyRemaining(data.remaining ?? null);
    } catch { /* ignore */ }
    setLoadingArticle(null);
  };

  const filtered = activeCategory === 'All' ? articles : articles.filter(a => a.category === activeCategory);

  return (
    <>
      <Helmet><title>Resource Library | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto relative">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Resource Library</h1>
          {!isPremium && weeklyRemaining !== null && (
            <p className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {weeklyRemaining} free reads left this week
            </p>
          )}
        </div>

        {/* Category pills */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6" style={{ scrollbarWidth: 'none' }}>
          {CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)} className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all" style={{ background: activeCategory === cat ? '#6B8E7F' : 'white', color: activeCategory === cat ? 'white' : '#6B8E7F', border: '1.5px solid #6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1,2,3,4].map(i => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse">
                <div className="skeleton h-4 w-24 rounded mb-3" />
                <div className="skeleton h-6 w-4/5 rounded mb-2" />
                <div className="skeleton h-4 w-full rounded mb-1" />
                <div className="skeleton h-4 w-3/5 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map(article => (
              <article key={article.id} className="bg-white rounded-xl shadow-card overflow-hidden transition-shadow hover:shadow-card-hover group cursor-pointer" onClick={() => toggleArticle(article)}>
                <div className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>
                      {article.category}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{article.readTime}</span>
                      {loadingArticle === article.id ? (
                        <span className="w-4 h-4 border border-primary border-t-transparent rounded-full animate-spin" style={{ borderColor: '#5C3D5E', borderTopColor: 'transparent' }} />
                      ) : (
                        <span className="text-sm transition-transform" style={{ color: '#C4A8C6', transform: expandedId === article.id ? 'rotate(180deg)' : 'rotate(0deg)', display: 'inline-block' }}>▼</span>
                      )}
                    </div>
                  </div>
                  <h3 className="text-lg font-semibold resource-card-title" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>
                    {article.title}
                  </h3>
                  <p className="text-sm mt-1.5 line-clamp-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{article.excerpt}</p>
                </div>

                {expandedId === article.id && expandedContent[article.id] && (
                  <div className="px-5 pb-6 border-t" style={{ borderColor: '#EDE0E8' }} onClick={e => e.stopPropagation()}>
                    <div className="pt-4 prose prose-sm max-w-none" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif', lineHeight: 1.7 }}>
                      {expandedContent[article.id].split('\n').map((para, i) => {
                        if (para.startsWith('**') && para.endsWith('**')) {
                          return <p key={i} className="font-semibold mt-4 mb-1" style={{ color: '#5C3D5E' }}>{para.replace(/\*\*/g, '')}</p>;
                        }
                        if (para.startsWith('*') && para.endsWith('*')) {
                          return <p key={i} className="font-medium italic mt-2 mb-0.5" style={{ color: '#5C3D5E' }}>{para.replace(/\*/g, '')}</p>;
                        }
                        if (para.startsWith('- ')) {
                          return <p key={i} className="ml-4" style={{ color: '#2D1F2E' }}>• {para.slice(2)}</p>;
                        }
                        if (!para.trim()) return <br key={i} />;
                        return <p key={i} className="mb-2" style={{ color: '#2D1F2E' }}>{para}</p>;
                      })}
                    </div>
                  </div>
                )}
              </article>
            ))}
            {filtered.length === 0 && <p className="text-sm py-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>No articles in this category yet.</p>}
          </div>
        )}

        {showGate && <GateOverlay featureName="unlimited Resource Library access" />}
      </div>
    </>
  );
}
