import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../context/AuthContext';
import { analytics } from '../lib/analytics';
import GateOverlay from '../components/GateOverlay';

const STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];

const WAIVERS: Record<string, {name:string;desc:string;eligibility:string}[]> = {
  'California': [
    { name: 'HCBS Nursing Facility Level of Care Waiver', desc: 'Provides home and community-based services as an alternative to nursing facility care.', eligibility: 'Must require nursing facility level of care; Medi-Cal eligible; 65+ or physically disabled adult.' },
    { name: 'Community-Based Adult Services (CBAS)', desc: 'Adult day health care for individuals needing acute/rehabilitative health services to live in the community.', eligibility: 'Must need health services equivalent to skilled nursing; Medi-Cal eligible.' },
  ],
  'New York': [
    { name: 'Traumatic Brain Injury (TBI) Waiver', desc: 'Support services for adults with TBI to live at home or in community settings.', eligibility: 'Age 18+; TBI diagnosis; Medicaid eligible; not requiring hospital or nursing facility.' },
    { name: 'NHTD Waiver', desc: 'Nursing Home Transition and Diversion — helps people living in nursing homes transition to community.', eligibility: 'Age 18+; Medicaid eligible; nursing facility level of care required.' },
  ],
  'Texas': [
    { name: 'STAR+PLUS Home and Community Based Services', desc: 'Long-term services and supports for adults with disabilities or chronic conditions.', eligibility: 'Medicaid eligible; need nursing facility level of care; live in service area.' },
    { name: 'Community Living Assistance and Support Services (CLASS)', desc: 'Supports people with intellectual disabilities to live more independently.', eligibility: 'Age 3+; related condition or intellectual disability; Medicaid eligible.' },
  ],
};

const DEFAULT_WAIVERS = [
  { name: 'HCBS Elderly Waiver', desc: 'Provides in-home personal care, adult day health, and respite services for older adults who would otherwise need nursing home care.', eligibility: 'Age 65+; Medicaid eligible; nursing facility level of care required.' },
  { name: 'HCBS Aged & Disabled Waiver', desc: 'Extends home and community-based services to physically disabled adults of all ages.', eligibility: 'Age 18–64 with physical disability, OR 65+; Medicaid eligible.' },
];

const VET_PROGRAMS = [
  { name: 'VA Aid & Attendance Pension', eligibility: 'Need help with daily activities, housebound, or in nursing home. Income and asset limits apply. Served 90+ days active duty with at least 1 day wartime.', benefit: 'Up to $2,229/mo for veteran + spouse (2024 rate)', link: 'https://www.va.gov/pension/aid-attendance-housebound/' },
  { name: 'Program of Comprehensive Assistance for Family Caregivers (PCAFC)', eligibility: 'Post-9/11 veterans with serious injury/illness. Expanded to all eras in 2022.', benefit: 'Monthly stipend, CHAMPVA health insurance, mental health services, respite care', link: 'https://www.caregiver.va.gov/' },
  { name: 'VA Caregiver Support Program', eligibility: 'Family caregivers of eligible veterans at any VA medical center.', benefit: 'Education, peer support, financial planning, respite care coordination', link: 'https://www.caregiver.va.gov/' },
  { name: 'Veterans Directed Care (VDC)', eligibility: 'Veterans enrolled in VA care who need personal care or services.', benefit: 'Flexible budget to self-direct care — hire family members in some states', link: 'https://www.va.gov/GERIATRICS/pages/Veterans_Directed_Care.asp' },
];

const TAX_INFO = [
  { label: 'Medical Expense Deduction', desc: 'You can deduct qualified medical expenses exceeding 7.5% of adjusted gross income. This can include a portion of care costs.' },
  { label: 'Dependent Care Credit', desc: 'If the care recipient qualifies as your dependent, a tax credit of up to 35% of up to $3,000 in care expenses may apply.' },
  { label: 'Head of Household Filing Status', desc: 'Providing more than 50% of support for a qualifying dependent in your home may qualify you for this lower tax rate.' },
  { label: 'Household Employer Tax', desc: 'If you pay a caregiver directly (like a home health aide) more than $2,700/year, you may owe household employer taxes — but also qualify for credits.' },
];

export default function Payments() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';
  const [activeSection, setActiveSection] = useState<'medicaid' | 'veterans' | 'compensation' | 'taxes'>('medicaid');
  const [selectedState, setSelectedState] = useState('');
  const [vetAnswers, setVetAnswers] = useState<Record<number, boolean>>({});
  const [hoursPerWeek, setHoursPerWeek] = useState('');
  const [annualExpenses, setAnnualExpenses] = useState('');
  const [taxResult, setTaxResult] = useState<string | null>(null);

  if (!isPremium) {
    return (
      <>
        <Helmet><title>Payment Navigation | Ready2Care</title></Helmet>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Payment Navigation</h1>
          <div className="bg-white rounded-xl p-8 shadow-card text-center relative overflow-hidden" style={{ filter: 'blur(1px)', pointerEvents: 'none', userSelect: 'none' }}>
            <p className="text-sm" style={{ color: '#8B6E8D' }}>Medicaid waiver finder, veterans benefits, tax calculators and more…</p>
          </div>
          <GateOverlay featureName="Payment Navigation" benefits={['Medicaid waiver finder by state','Veterans benefits eligibility quiz','Caregiver compensation programs','Step-by-step application guides']} />
        </div>
      </>
    );
  }

  analytics.featureUsed('payments');

  const waivers = selectedState ? (WAIVERS[selectedState] ?? DEFAULT_WAIVERS) : null;
  const vetQuestions = [
    'Is your veteran enrolled in VA healthcare?',
    'Does your veteran need help with 2+ daily activities (bathing, dressing, eating)?',
    'Was your veteran in the military after September 11, 2001?',
    'Does your veteran have an injury, disability, or illness connected to service?',
    'Do you provide at least 10 hours of caregiving per week?',
  ];
  const vetScore = Object.values(vetAnswers).filter(Boolean).length;

  const calcTax = () => {
    const hrs = Number(hoursPerWeek);
    const exp = Number(annualExpenses);
    if (!hrs || !exp) { setTaxResult('Please enter hours per week and annual expenses.'); return; }
    const annualValue = hrs * 52 * 13.75; // ~median caregiver value
    const deductible = Math.max(0, exp - 0.075 * 50000);
    setTaxResult(`Estimated caregiver value: $${annualValue.toLocaleString()}/yr. Potential medical deduction: up to $${Math.round(deductible).toLocaleString()} (varies by AGI). Consider consulting a tax professional for your specific situation.`);
  };

  const sections = [
    { key: 'medicaid', label: 'Medicaid Waivers' },
    { key: 'veterans', label: 'Veterans Benefits' },
    { key: 'compensation', label: 'Caregiver Pay' },
    { key: 'taxes', label: 'Tax Deductions' },
  ] as const;

  return (
    <>
      <Helmet><title>Payment Navigation | Ready2Care</title></Helmet>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-semibold mb-6" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}>Payment Navigation</h1>

        <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
          {sections.map(s => (
            <button key={s.key} onClick={() => setActiveSection(s.key)} className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-all" style={{ background: activeSection === s.key ? '#5C3D5E' : 'white', color: activeSection === s.key ? '#FAF5F7' : '#5C3D5E', border: '1.5px solid #C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {s.label}
            </button>
          ))}
        </div>

        {activeSection === 'medicaid' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Medicaid Waiver Finder</h2>
              <p className="text-sm mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Select your state to see available Home &amp; Community Based Services (HCBS) waivers.</p>
              <select value={selectedState} onChange={e => setSelectedState(e.target.value)} className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: '#FAF5F7', color: '#2D1F2E' }}>
                <option value="">Select a state…</option>
                {STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {waivers && waivers.map((w, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card card-stagger" style={{ animationDelay: `${i * 80}ms` }}>
                <h3 className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>{w.name}</h3>
                <p className="text-sm mb-2" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{w.desc}</p>
                <div className="p-3 rounded-lg" style={{ background: 'rgba(107,142,127,0.08)' }}>
                  <p className="text-xs font-semibold mb-1" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>Eligibility</p>
                  <p className="text-xs" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{w.eligibility}</p>
                </div>
              </div>
            ))}
            {selectedState && (!WAIVERS[selectedState]) && (
              <p className="text-sm p-4 rounded-xl bg-white shadow-card" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                Showing common HCBS waiver types. Contact your state Medicaid agency for {selectedState}-specific programs: search "{selectedState} Medicaid HCBS waiver".
              </p>
            )}
          </div>
        )}

        {activeSection === 'veterans' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <h2 className="text-xl font-semibold mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Veterans Benefits Checker</h2>
              <p className="text-sm mb-5" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Answer 5 quick questions to see which programs your veteran may qualify for.</p>
              <div className="space-y-4">
                {vetQuestions.map((q, i) => (
                  <div key={i} className="flex items-start justify-between gap-4 p-3 rounded-lg" style={{ background: '#FAF5F7' }}>
                    <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{q}</p>
                    <div className="flex gap-2 flex-shrink-0">
                      <button onClick={() => setVetAnswers(p => ({ ...p, [i]: true }))} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: vetAnswers[i] === true ? '#5C3D5E' : 'white', color: vetAnswers[i] === true ? '#FAF5F7' : '#5C3D5E', border: '1px solid #C4A8C6' }}>Yes</button>
                      <button onClick={() => setVetAnswers(p => ({ ...p, [i]: false }))} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: vetAnswers[i] === false ? '#5C3D5E' : 'white', color: vetAnswers[i] === false ? '#FAF5F7' : '#5C3D5E', border: '1px solid #C4A8C6' }}>No</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {Object.keys(vetAnswers).length === 5 && (
              <div className="bg-white rounded-xl p-5 shadow-card fade-in">
                <h3 className="font-semibold mb-3" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Results: {vetScore} of 5 indicators matched</h3>
                <div className="space-y-3">
                  {VET_PROGRAMS.filter((_, i) => {
                    if (i === 0) return vetAnswers[1] && vetAnswers[0];
                    if (i === 1) return vetAnswers[2] && vetAnswers[4];
                    if (i === 2) return vetAnswers[0];
                    return true;
                  }).map((p, i) => (
                    <div key={i} className="p-4 rounded-xl" style={{ background: '#FAF5F7' }}>
                      <p className="text-sm font-semibold mb-1" style={{ color: '#5C3D5E', fontFamily: 'Fraunces, Georgia, serif' }}>{p.name}</p>
                      <p className="text-xs mb-1" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}><strong>Benefit:</strong> {p.benefit}</p>
                      <p className="text-xs mb-2" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>{p.eligibility}</p>
                      <a href={p.link} target="_blank" rel="noopener noreferrer" className="text-xs font-medium" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}>Learn more →</a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeSection === 'compensation' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <h2 className="text-xl font-semibold mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Caregiver Compensation Programs</h2>
              <p className="text-sm mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Many family caregivers are eligible to be paid for their work. Here are the main pathways.</p>
            </div>
            {[
              { title: 'Medicaid Self-Directed Care', desc: 'Many state Medicaid programs allow participants to hire family members as paid caregivers under "self-directed" or "consumer-directed" programs.', steps: ['Contact your state Medicaid agency', 'Apply for a self-directed care waiver', 'Complete required training (typically 8-16 hours)', 'Be hired as a paid personal care attendant'] },
              { title: 'Veterans Programs (VA)', desc: 'The PCAFC program provides stipends to caregivers of eligible veterans. VDC programs in some states allow veterans to pay family members directly.', steps: ['Visit caregiver.va.gov', 'Apply for PCAFC if veteran served post-9/11', 'Ask about Veterans Directed Care in your state'] },
              { title: 'Long-Term Care Insurance', desc: 'Some LTC insurance policies allow the benefit to be used to pay family members. Review the policy language carefully.', steps: ['Review existing LTC policy for "family caregiver" provisions', 'Contact the insurance company directly', 'Document care hours and activities carefully'] },
              { title: 'State-Funded Caregiver Support', desc: 'Several states have direct caregiver compensation programs not tied to Medicaid.', steps: ['Search "[your state] caregiver compensation program"', 'Contact your Area Agency on Aging (eldercare.acl.gov)', 'Ask specifically about LTSS caregiver support funds'] },
            ].map((item, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card">
                <h3 className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>{item.title}</h3>
                <p className="text-sm mb-3" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{item.desc}</p>
                <div className="space-y-1">
                  {item.steps.map((step, j) => (
                    <div key={j} className="flex items-start gap-2 text-xs" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>
                      <span className="flex-shrink-0 w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold mt-0.5" style={{ background: 'rgba(107,142,127,0.15)', color: '#6B8E7F' }}>{j+1}</span>
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeSection === 'taxes' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-5 shadow-card">
              <h2 className="text-xl font-semibold mb-2" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>Tax Deduction Calculator</h2>
              <p className="text-sm mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>Get an estimate of potential tax benefits. Always consult a CPA for your specific situation.</p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Hours of caregiving per week</label>
                  <input type="number" value={hoursPerWeek} onChange={e => setHoursPerWeek(e.target.value)} placeholder="e.g. 20" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.08em' }}>Annual out-of-pocket care expenses ($)</label>
                  <input type="number" value={annualExpenses} onChange={e => setAnnualExpenses(e.target.value)} placeholder="e.g. 8000" className="w-full px-4 py-3 rounded-lg border text-sm" style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif' }} />
                </div>
                <button onClick={calcTax} className="w-full py-3 rounded-xl text-sm font-semibold" style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}>Calculate estimate</button>
              </div>
              {taxResult && <div className="mt-4 p-4 rounded-xl text-sm" style={{ background: 'rgba(107,142,127,0.1)', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{taxResult}</div>}
            </div>
            {TAX_INFO.map((t, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-card">
                <h3 className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}>{t.label}</h3>
                <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>{t.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
