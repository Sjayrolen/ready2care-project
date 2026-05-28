import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import GateOverlay from '../components/GateOverlay';

interface Recipe { id: string; condition: string; conditionLabel: string; name: string; prepTime: string; servings: number; tags: string[]; ingredients: string[]; instructions: string[]; }

const CONDITIONS = [
  { key: '', label: 'All Conditions' },
  { key: 'diabetes', label: 'Diabetes' },
  { key: 'heart', label: 'Heart Disease' },
  { key: 'dysphagia', label: 'Dysphagia / Swallowing' },
  { key: 'renal', label: 'Renal Diet' },
  { key: 'dementia', label: 'Dementia' },
];

export default function Meals() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [condition, setCondition] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const loadRecipes = async (cond: string) => {
    if (!isPremium) return;
    setLoading(true);
    analytics.featureUsed('meals');
    const url = cond ? `/api/recipes?condition=${cond}` : '/api/recipes';
    const res = await fetch(url, { credentials: 'include' });
    const data = await res.json() as Recipe[];
    setRecipes(data);
    setLoading(false);
  };

  useEffect(() => { if (isPremium) loadRecipes(condition); }, [isPremium, condition]);

  if (!isPremium) {
    return (
      <>
        <Helmet><title>Meal Planning | Care Compliance</title></Helmet>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Meal Planning</h1>
          <div className="bg-white rounded-xl p-8 shadow-card text-center relative overflow-hidden" style={{ filter: 'blur(1px)', pointerEvents: 'none', userSelect: 'none' }}>
            <p className="text-sm" style={{ color: '#8B6E8D' }}>Medical condition filters, recipe cards, weekly meal plans, grocery lists…</p>
          </div>
          <GateOverlay featureName="Meal Planning" benefits={['15+ recipes filtered by medical condition','Weekly meal plan grid & grocery list','Dietary restriction filters (gluten-free, pureed, low-sodium…)','Chef-designed recipes for dementia, diabetes, dysphagia & more']} />
        </div>
      </>
    );
  }

  return (
    <>
      <Helmet><title>Meal Planning | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Meal Planning</h1>

        {/* Condition filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6" style={{ scrollbarWidth: 'none' }}>
          {CONDITIONS.map(c => (
            <button key={c.key} onClick={() => setCondition(c.key)} className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all" style={{ background: condition === c.key ? '#5C3D5E' : 'white', color: condition === c.key ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {c.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse"><div className="skeleton h-5 w-3/4 mb-3" /><div className="skeleton h-4 w-full mb-2" /><div className="skeleton h-4 w-1/2" /></div>)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map(recipe => (
              <div key={recipe.id} className="bg-white rounded-xl shadow-card overflow-hidden cursor-pointer hover:shadow-card-hover transition-shadow" onClick={() => setExpanded(expanded === recipe.id ? null : recipe.id)}>
                <div className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>{recipe.conditionLabel}</span>
                    <span className="text-xs" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{recipe.prepTime} · {recipe.servings} servings</span>
                  </div>
                  <h3 className="font-semibold text-lg mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>{recipe.name}</h3>
                  <div className="flex flex-wrap gap-1">
                    {recipe.tags.map(t => <span key={t} className="text-xs px-2 py-0.5 rounded" style={{ background: '#FAF5F7', color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{t}</span>)}
                  </div>
                </div>

                {expanded === recipe.id && (
                  <div className="border-t px-5 pb-5 pt-4" style={{ borderColor: '#EDE0E8' }} onClick={e => e.stopPropagation()}>
                    <div className="mb-4">
                      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Ingredients</p>
                      <ul className="space-y-1">
                        {recipe.ingredients.map((ing, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                            <span style={{ color: '#E8A0B0' }}>•</span> {ing}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Instructions</p>
                      <ol className="space-y-2">
                        {recipe.instructions.map((step, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                            <span className="flex-shrink-0 w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold mt-0.5" style={{ background: '#E8A0B0', color: '#5C3D5E' }}>{i+1}</span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
