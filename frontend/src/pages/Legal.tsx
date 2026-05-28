import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import GateOverlay from '../components/GateOverlay';
import { analytics } from '../lib/analytics';

const POA_STEPS = [
  { step: '1', title: 'Determine the right type', desc: 'Choose between Durable Power of Attorney (finances/legal), Healthcare Power of Attorney (medical decisions), or both. Most caregivers need both.' },
  { step: '2', title: 'Act while they can sign', desc: 'The person must have legal capacity to sign. Don\'t wait until a crisis — if cognitive decline is present, act now.' },
  { step: '3', title: 'Get state-specific forms', desc: 'Each state has its own requirements. Your state bar association website has forms. Many can be completed without an attorney.' },
  { step: '4', title: 'Execute properly', desc: 'Most states require notarization and/or witnesses. Follow instructions exactly — an improperly executed document has no legal force.' },
  { step: '5', title: 'Distribute copies', desc: 'Give copies to banks, healthcare providers, and anyone who may need to honor it. Keep the original safe.' },
];

const MEDICARE_MEDICAID = [
  { label: 'What it covers', medicare: 'Hospital stays, skilled nursing (short-term), doctor visits, prescription drugs (Part D), preventive care', medicaid: 'Long-term care, nursing home, home health, personal care, some dental/vision — varies by state' },
  { label: 'Who qualifies', medicare: 'Age 65+, or under 65 with certain disabilities', medicaid: 'Low-income individuals; asset and income limits vary by state' },
  { label: 'Cost', medicare: 'Premiums + deductibles + co-pays. Part A is often free if worked 10+ years.', medicaid: 'Generally free or very low cost for enrollees' },
  { label: 'Application', medicare: 'Social Security Administration (ssa.gov)', medicaid: 'Your state Medicaid agency or healthcare.gov' },
];

const VET_LEGAL = [
  { title: 'VA Caregiver Support Program', desc: 'Legal protections for eligible caregivers including stipends, healthcare, and mental health services. Apply at caregiver.va.gov.' },
  { title: 'Aid & Attendance Pension', desc: 'Pension benefit for veterans who need help with daily activities. Non-service connected. Many families don\'t know they qualify.' },
  { title: 'CHAMPVA', desc: 'Health insurance for spouses and children of veterans with service-connected disabilities. Covers a broad range of services.' },
  { title: 'Survivor Benefit Plan (SBP)', desc: 'Retirement income protection for surviving spouses. Elected at retirement or time of disability rating.' },
];

const CAREGIVER_RIGHTS = [
  { state: 'California', rights: 'CARE Act: hospitals must notify a designated caregiver before discharge and provide training on care tasks.' },
  { state: 'New York', rights: 'CARE Act + Family Health Care Decisions Act: broad surrogate decision-making rights for caregivers.' },
  { state: 'Texas', rights: 'Medical Power of Attorney statute provides clear legal authority. No CARE Act yet.' },
  { state: 'Florida', rights: 'Proxy Designee: can be designated to receive hospital information. Health Care Surrogate Act.' },
  { state: 'Federal (all states)', rights: 'FMLA: up to 12 weeks unpaid, job-protected leave to care for an immediate family member. Applies to employers with 50+ employees.' },
];

export default function Legal() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';

  if (!isPremium) {
    return (
      <>
        <Helmet><title>Legal Tools | Care Compliance</title></Helmet>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Legal Tools</h1>
          <div className="bg-white rounded-xl p-8 shadow-card text-center relative" style={{ filter: 'blur(1px)', pointerEvents: 'none', userSelect: 'none' }}>
            <p className="text-sm" style={{ color: '#8B6E8D' }}>POA guidance, Medicare vs Medicaid, caregiver rights by state, veterans legal benefits…</p>
          </div>
          <GateOverlay featureName="Legal Tools" benefits={['Step-by-step POA and advance directive guidance','Medicare vs Medicaid side-by-side comparison','Caregiver legal rights by state','Veterans legal benefits (VA, CHAMPVA, SBP)']} />
        </div>
      </>
    );
  }

  analytics.featureUsed('legal');

  return (
    <>
      <Helmet><title>Legal Tools | Care Compliance</title></Helmet>
      <div className="max-w-3xl mx-auto space-y-8">
        <h1 className="text-3xl font-semibold" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Legal Tools</h1>

        <p className="text-sm p-4 rounded-xl" style={{ background: 'rgba(107,142,127,0.1)', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
          <strong style={{ color: '#6B8E7F' }}>Note:</strong> This information is educational, not legal advice. For your specific situation, consult an elder law or estate planning attorney. Many legal aid organizations offer free or low-cost consultations for qualifying families.
        </p>

        {/* POA */}
        <section>
          <h2 className="text-2xl font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Power of Attorney — Step by Step</h2>
          <div className="space-y-3">
            {POA_STEPS.map(s => (
              <div key={s.step} className="bg-white rounded-xl p-5 shadow-card flex items-start gap-4">
                <span className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm" style={{ background: '#E8A0B0', color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>{s.step}</span>
                <div>
                  <p className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{s.title}</p>
                  <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Medicare vs Medicaid */}
        <section>
          <h2 className="text-2xl font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Medicare vs Medicaid</h2>
          <div className="bg-white rounded-xl shadow-card overflow-hidden">
            <div className="grid grid-cols-3 bg-primary text-white text-xs font-semibold" style={{ background: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>
              <div className="p-3 border-r border-white/20">Feature</div>
              <div className="p-3 border-r border-white/20">Medicare</div>
              <div className="p-3">Medicaid</div>
            </div>
            {MEDICARE_MEDICAID.map((row, i) => (
              <div key={i} className={`grid grid-cols-3 ${i < MEDICARE_MEDICAID.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#EDE0E8' }}>
                <div className="p-3 text-xs font-semibold border-r" style={{ color: '#5C3D5E', borderColor: '#EDE0E8', background: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>{row.label}</div>
                <div className="p-3 text-xs border-r" style={{ color: '#2D1F2E', borderColor: '#EDE0E8', fontFamily: 'Inter, system-ui, sans-serif' }}>{row.medicare}</div>
                <div className="p-3 text-xs" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{row.medicaid}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Caregiver rights */}
        <section>
          <h2 className="text-2xl font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Caregiver Legal Rights</h2>
          <div className="space-y-3">
            {CAREGIVER_RIGHTS.map(r => (
              <div key={r.state} className="bg-white rounded-xl p-5 shadow-card">
                <p className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{r.state}</p>
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{r.rights}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Veterans */}
        <section>
          <h2 className="text-2xl font-semibold mb-4" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>Veterans Legal Benefits</h2>
          <div className="space-y-3">
            {VET_LEGAL.map((v, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card">
                <p className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{v.title}</p>
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{v.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
