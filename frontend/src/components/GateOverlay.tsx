import { useEffect, useState } from 'react';
import { analytics } from '../lib/analytics';

interface GateOverlayProps {
  featureName: string;
  benefits?: string[];
}

const DEFAULT_BENEFITS = [
  'Unlimited care recipients, medications & appointments',
  'Full access to meal planning, legal tools & payment navigation',
  'Unlimited resource library & local provider searches',
];

export default function GateOverlay({ featureName, benefits = DEFAULT_BENEFITS }: GateOverlayProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setTimeout(() => setVisible(true), 50); }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center md:justify-center"
      style={{ backdropFilter: 'blur(4px)', background: 'rgba(92,61,94,0.3)' }}
    >
      <div
        className={`w-full max-h-[70vh] md:max-w-md md:rounded-2xl rounded-t-2xl overflow-y-auto shadow-2xl transition-transform duration-300 ${visible ? 'translate-y-0' : 'translate-y-full'} gate-slide`}
        style={{ background: 'linear-gradient(160deg, #FAF5F7 0%, #F5EAF0 100%)' }}
      >
        <div className="p-6 md:p-8">
          <div className="w-10 h-1 rounded-full mx-auto mb-6 md:hidden" style={{ background: '#C4A8C6' }} />
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>
            Premium Feature
          </p>
          <h2
            className="text-2xl font-semibold mb-2"
            style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E', letterSpacing: '-0.02em' }}
          >
            Unlock {featureName}
          </h2>
          <p className="text-sm mb-5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Everything you need for $9.99/mo — cancel any time.
          </p>
          <ul className="space-y-3 mb-6">
            {benefits.map((b, i) => (
              <li key={i} className="flex items-start gap-3 text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <span className="flex-shrink-0 mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: '#E8A0B0', color: '#2D1F2E' }}>✓</span>
                {b}
              </li>
            ))}
          </ul>
          <button
            data-locus-checkout="9fba6f43-ba39-4781-a6c6-17a4122405a7"
            data-new-tab="true"
            onClick={() => analytics.upgradeClicked(featureName)}
            className="w-full py-3 rounded-xl font-semibold text-sm transition-all hover:opacity-90 active:scale-98 btn-pulse"
            style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            Subscribe — $9.99/mo
          </button>
          <p className="text-xs text-center mt-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
            Secure checkout via Stripe. Cancel any time.
          </p>
        </div>
      </div>
    </div>
  );
}
