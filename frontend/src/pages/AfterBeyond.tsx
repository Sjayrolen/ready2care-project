import { useEffect, useState, FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GateOverlay from '../components/GateOverlay';
import { analytics } from '../lib/analytics';

interface CareRecipient {
  id: number;
  name: string;
  date_of_birth: string | null;
  conditions: string[];
  created_at: string;
}

const ESTATE_STEPS = [
  {
    id: 'ss',
    title: 'Notify Social Security',
    desc: 'Call 1-800-772-1213 within a few days. If your person was receiving benefits, any payment for the month of passing must be returned. If you receive a payment you cannot keep, contact SSA immediately.',
  },
  {
    id: 'debt',
    title: 'Gather financial accounts and debts',
    desc: 'Make a list of all bank accounts, investment accounts, credit cards, loans, and recurring subscriptions. You do not need to do anything with them yet — just know what exists.',
  },
  {
    id: 'death-cert',
    title: 'Obtain certified copies of the death certificate',
    desc: 'You will need multiple copies — typically 8–12. Banks, insurance companies, government agencies, and courts all require original certified copies. Order through your local vital records office or funeral home.',
  },
  {
    id: 'will',
    title: 'Locate the will and any trust documents',
    desc: 'If there is a will, it may need to go through probate — a court process to validate it and authorize the executor. Many assets with named beneficiaries (life insurance, retirement accounts) pass outside probate.',
  },
  {
    id: 'probate',
    title: 'Understand whether probate is required',
    desc: 'Probate is required for assets held only in the name of the person who passed, without a beneficiary designation or joint owner. Small estates often qualify for simplified procedures. Consult an estate attorney in your state.',
  },
  {
    id: 'executor',
    title: 'Understand executor duties',
    desc: 'If you are the executor, your responsibilities include filing the will with the probate court, notifying creditors, paying valid debts, filing a final tax return, and distributing assets per the will or state law.',
  },
  {
    id: 'accounts',
    title: 'Close or transfer accounts',
    desc: 'Contact each financial institution with a certified death certificate. Some accounts transfer automatically to named beneficiaries; others require probate paperwork. Give yourself time — this process takes months, not days.',
  },
  {
    id: 'medical-bills',
    title: 'Handle medical bills',
    desc: 'Medical bills do not automatically become your personal responsibility. The estate pays them from estate assets. If your person had Medicaid, the state may seek reimbursement from the estate. Do not pay bills out of your own pocket without consulting an attorney.',
  },
  {
    id: 'taxes',
    title: 'File the final tax return',
    desc: 'A final federal income tax return (Form 1040) is due for the year of passing, by April 15 of the following year. If the estate earns income while being administered, a separate estate income tax return (Form 1041) may also be required.',
  },
];

const GRIEF_RESOURCES = [
  {
    name: 'GriefShare',
    url: 'https://www.griefshare.org',
    desc: 'A network of grief support groups that meet in person and online, specifically for people who have experienced the loss of a loved one. Free to find a group near you.',
    tag: 'Support Groups',
  },
  {
    name: "What's Your Grief",
    url: 'https://whatsyourgrief.com',
    desc: 'Evidence-based grief education and community. Free articles, courses, and a warm online community for people who want to understand their grief better.',
    tag: 'Education & Community',
  },
  {
    name: 'The Dinner Party',
    url: 'https://www.thedinnerparty.org',
    desc: 'A community for people in their 20s–40s who have experienced significant loss. Small peer groups ("tables") that meet regularly over food. Particularly helpful for caregivers who feel isolated in their grief.',
    tag: 'Peer Community',
  },
  {
    name: 'Option B',
    url: 'https://optionb.org',
    desc: "Sheryl Sandberg's platform for building resilience after loss and adversity. Stories, community, and practical tools for moving forward without erasing what you've been through.",
    tag: 'Resilience & Growth',
  },
];

const SELF_CARE_PROMPTS = [
  "It's okay if today is harder than yesterday. Grief doesn't move in a straight line.",
  "You don't have to be okay. You don't have to explain yourself. You just have to be here.",
  "Rest is not a reward — it's part of how you survive this.",
  "One moment at a time. You've already made it through every hard day you've faced.",
  "Something that helped others: writing down one good memory a day. Not to replace the loss — just to keep it close.",
];

function Section({
  id,
  title,
  children,
  className = '',
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`space-y-5 ${className}`}>
      <h2
        className="text-2xl font-semibold"
        style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', fontSize: 24 }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function SoftCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl p-5 ${className}`}
      style={{ background: 'white', boxShadow: '0 2px 12px rgba(92,61,94,0.07)' }}
    >
      {children}
    </div>
  );
}

// ── Archive modal ─────────────────────────────────────────────────────────────
function ArchiveModal({
  recipient,
  onClose,
  onSuccess,
}: {
  recipient: CareRecipient;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [confirmName, setConfirmName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const matches = confirmName.trim().toLowerCase() === recipient.name.trim().toLowerCase();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/care-recipients/${recipient.id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ confirm_name: confirmName }),
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        setError(d.error || 'Something went wrong. Please try again.');
        setLoading(false);
        return;
      }
      analytics.careRecordArchived();
      onSuccess();
    } catch {
      setError('Could not connect. Please check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(44,28,46,0.45)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
        style={{ background: 'linear-gradient(160deg, #FAF5F7 0%, #F0EAF2 100%)' }}
      >
        <div className="p-7">
          {/* Leaf ornament */}
          <div className="flex justify-center mb-5">
            <span style={{ fontSize: 36, opacity: 0.6 }}>🌿</span>
          </div>
          <h3
            className="text-xl font-semibold text-center mb-2"
            style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
          >
            Archive {recipient.name}'s record
          </h3>
          <p
            className="text-sm text-center mb-6 leading-relaxed"
            style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            This doesn't remove anything. {recipient.name}'s full care record will be preserved
            in read-only form, safely kept. You can return to it whenever you need to.
            <br /><br />
            Take all the time you need before doing this.
          </p>
          <div
            className="rounded-xl p-4 mb-5 text-sm"
            style={{ background: 'rgba(107,142,127,0.10)', color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            <strong style={{ color: '#6B8E7F' }}>A meaningful gesture:</strong> To close this chapter, type{' '}
            <span className="font-semibold" style={{ color: '#5C3D5E' }}>{recipient.name}</span> below.
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              value={confirmName}
              onChange={e => setConfirmName(e.target.value)}
              placeholder={`Type "${recipient.name}" to confirm`}
              className="w-full px-4 py-3 rounded-xl border text-sm"
              style={{
                borderColor: matches && confirmName ? '#6B8E7F' : '#C4A8C6',
                fontFamily: 'Inter, system-ui, sans-serif',
                background: 'white',
              }}
              autoComplete="off"
            />
            {error && (
              <p className="text-xs" style={{ color: '#C0585C', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {error}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl text-sm font-medium transition-all"
                style={{ border: '1.5px solid #C4A8C6', color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif', background: 'white' }}
              >
                Not yet
              </button>
              <button
                type="submit"
                disabled={!matches || loading}
                className="flex-1 py-3 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
                style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                    Archiving…
                  </span>
                ) : (
                  'Archive & Preserve'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Completion screen ─────────────────────────────────────────────────────────
function ArchiveComplete({ name }: { name: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      {/* Soft illustration placeholder */}
      <div
        className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
        style={{ background: 'linear-gradient(135deg, rgba(107,142,127,0.15) 0%, rgba(232,160,176,0.15) 100%)' }}
      >
        <span style={{ fontSize: 40 }}>🌿</span>
      </div>
      <h2
        className="text-2xl font-semibold mb-3"
        style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
      >
        You showed up every day.
      </h2>
      <p
        className="text-lg font-medium mb-4"
        style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}
      >
        That matters.
      </p>
      <p
        className="text-sm max-w-sm leading-relaxed mb-8"
        style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}
      >
        {name}'s care record is safely preserved. It's always here whenever you want to return to it.
        This chapter is closed gently — with care, not erasure.
      </p>
      <Link
        to="/dashboard"
        className="px-8 py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
        style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
      >
        Return to dashboard
      </Link>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AfterBeyond() {
  const { user } = useAuth();
  const isPremium = user?.subscription_status === 'premium';

  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(new Set());
  const [recipients, setRecipients] = useState<CareRecipient[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState<CareRecipient | null>(null);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archivedName, setArchivedName] = useState<string | null>(null);
  const [exportLoading, setExportLoading] = useState(false);
  const [promptIdx] = useState(() => Math.floor(Math.random() * SELF_CARE_PROMPTS.length));

  useEffect(() => {
    analytics.bereavementModuleViewed();
    if (isPremium) {
      setLoadingRecipients(true);
      fetch('/api/care-recipients/active', { credentials: 'include' })
        .then(r => r.json())
        .then((d: CareRecipient[]) => { setRecipients(d); if (d.length === 1) setSelectedRecipient(d[0]); })
        .catch(() => {})
        .finally(() => setLoadingRecipients(false));
    }
  }, [isPremium]);

  const toggleStep = (id: string) => {
    setCheckedSteps(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleExport = async () => {
    setExportLoading(true);
    analytics.estateChecklistDownloaded();
    try {
      const res = await fetch('/api/care-record/export', { credentials: 'include' });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'care-record-export.json';
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch { /* noop */ }
    setExportLoading(false);
  };

  // Show completion screen after archive
  if (archivedName) {
    return (
      <>
        <Helmet><title>After & Beyond | Care Compliance</title></Helmet>
        <div className="max-w-2xl mx-auto">
          <ArchiveComplete name={archivedName} />
        </div>
      </>
    );
  }

  const completedCount = checkedSteps.size;
  const totalSteps = ESTATE_STEPS.length;

  return (
    <>
      <Helmet><title>After & Beyond | Care Compliance</title></Helmet>

      {/* Archive modal */}
      {showArchiveModal && selectedRecipient && (
        <ArchiveModal
          recipient={selectedRecipient}
          onClose={() => setShowArchiveModal(false)}
          onSuccess={() => {
            setShowArchiveModal(false);
            setArchivedName(selectedRecipient.name);
          }}
        />
      )}

      <div
        className="max-w-3xl mx-auto space-y-12"
        style={{ background: 'transparent' }}
      >
        {/* Page header */}
        <div>
          <div className="flex items-center gap-3 mb-3">
            <span style={{ fontSize: 28, opacity: 0.7 }}>🌿</span>
            <h1
              className="text-3xl font-semibold"
              style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E', letterSpacing: '-0.02em' }}
            >
              After & Beyond
            </h1>
          </div>
          <p
            className="text-base leading-relaxed max-w-xl"
            style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            This space is here for the period after caregiving ends — to hold you, help with the practical, and make space for everything you're carrying.
            There's no rush. Work through this at your own pace.
          </p>
        </div>

        {/* ── Section 1: Estate & Practical Steps ─────────────────────── */}
        <Section id="estate" title="Estate & Practical Steps">
          <p
            className="text-sm leading-relaxed"
            style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            These tasks will need attention over the coming weeks and months.
            Nothing is urgent except what you feel ready for. Check them off at your own pace.
          </p>

          {/* Progress bar */}
          {completedCount > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: '#EDE0E8' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${(completedCount / totalSteps) * 100}%`, background: '#6B8E7F' }}
                />
              </div>
              <span className="text-xs flex-shrink-0" style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {completedCount} of {totalSteps}
              </span>
            </div>
          )}

          <div className="space-y-3">
            {ESTATE_STEPS.map(step => {
              const done = checkedSteps.has(step.id);
              return (
                <SoftCard key={step.id} className="flex items-start gap-4 cursor-pointer group" >
                  <button
                    onClick={() => toggleStep(step.id)}
                    className="flex-shrink-0 mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                    style={{
                      borderColor: done ? '#6B8E7F' : '#C4A8C6',
                      background: done ? '#6B8E7F' : 'white',
                    }}
                    aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {done && <span style={{ color: 'white', fontSize: 11, fontWeight: 700 }}>✓</span>}
                  </button>
                  <div className="flex-1" onClick={() => toggleStep(step.id)}>
                    <p
                      className="font-semibold mb-1"
                      style={{
                        fontFamily: 'Fraunces, Georgia, serif',
                        color: done ? '#6B8E7F' : '#2D1F2E',
                        textDecoration: done ? 'line-through' : 'none',
                        opacity: done ? 0.7 : 1,
                      }}
                    >
                      {step.title}
                    </p>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif', opacity: done ? 0.6 : 1 }}
                    >
                      {step.desc}
                    </p>
                  </div>
                </SoftCard>
              );
            })}
          </div>

          {/* Probate & executor callout */}
          <SoftCard>
            <h3
              className="font-semibold mb-2"
              style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
            >
              Probate basics
            </h3>
            <p className="text-sm leading-relaxed mb-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              Probate is the court-supervised process of administering someone's estate. Not everything goes through it — assets with named beneficiaries, jointly-held property,
              and trust assets usually pass directly. The process varies significantly by state, and many smaller estates qualify for simplified or "small estate" procedures.
            </p>
            <p className="text-sm leading-relaxed" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              If you're the named executor, your first step is filing the will with the probate court in the county where your person lived. The court will issue "Letters Testamentary"
              — the document that gives you legal authority to act on behalf of the estate. Many executors work with an estate attorney, especially for the first time.
            </p>
          </SoftCard>

          {/* Legal tools link */}
          <div
            className="rounded-xl p-4 flex items-center gap-3"
            style={{ background: 'rgba(107,142,127,0.08)' }}
          >
            <span style={{ fontSize: 20 }}>⚖</span>
            <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
              Need help with POA follow-through or will execution?{' '}
              <Link
                to="/legal"
                className="font-semibold underline underline-offset-2"
                style={{ color: '#5C3D5E' }}
              >
                Visit Legal Tools →
              </Link>
            </p>
          </div>

          {/* Download checklist */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                analytics.estateChecklistDownloaded();
                // Placeholder: in production, this would generate a PDF
                alert('Estate checklist PDF — coming soon. Your checklist progress is saved in this view.');
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all hover:opacity-90"
              style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
            >
              <span>↓</span> Download estate checklist (PDF)
            </button>
          </div>
        </Section>

        {/* ── Sage divider ────────────────────────────────────────────── */}
        <div className="flex items-center gap-4">
          <div className="flex-1 h-px" style={{ background: 'linear-gradient(to right, transparent, #6B8E7F, transparent)' }} />
          <span style={{ color: '#6B8E7F', fontSize: 18, opacity: 0.5 }}>🌿</span>
          <div className="flex-1 h-px" style={{ background: 'linear-gradient(to right, transparent, #6B8E7F, transparent)' }} />
        </div>

        {/* ── Section 2: Grief Resources ───────────────────────────────── */}
        <Section id="grief" title="Grief Resources">
          {/* Self-care prompt */}
          <div
            className="rounded-2xl p-5"
            style={{ background: 'linear-gradient(135deg, rgba(107,142,127,0.08) 0%, rgba(232,160,176,0.08) 100%)' }}
          >
            <p
              className="text-base italic leading-relaxed"
              style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}
            >
              "{SELF_CARE_PROMPTS[promptIdx]}"
            </p>
          </div>

          {/* Crisis line note */}
          <div
            className="rounded-xl p-4 flex items-center gap-3"
            style={{ background: 'rgba(232,160,176,0.12)' }}
          >
            <span style={{ fontSize: 18 }}>🤝</span>
            <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
              If you're in crisis, you can call or text <strong>988</strong> at any time. It's there for caregivers too — not just the people you care for.
              The 988 chip at the bottom of your screen is always available.
            </p>
          </div>

          {/* Always-free resource card (first one) */}
          <div
            key={GRIEF_RESOURCES[0].name}
            className="rounded-2xl p-5"
            style={{
              background: 'white',
              boxShadow: '0 2px 12px rgba(92,61,94,0.07)',
              borderLeft: '3px solid #6B8E7F',
            }}
          >
            <div className="flex items-start justify-between mb-2">
              <h3
                className="font-semibold"
                style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
              >
                {GRIEF_RESOURCES[0].name}
              </h3>
              <span
                className="text-xs px-2.5 py-1 rounded-full flex-shrink-0 ml-3"
                style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                {GRIEF_RESOURCES[0].tag}
              </span>
            </div>
            <p className="text-sm leading-relaxed mb-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {GRIEF_RESOURCES[0].desc}
            </p>
            <a
              href={GRIEF_RESOURCES[0].url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => analytics.griefResourceClicked(GRIEF_RESOURCES[0].name)}
              className="text-sm font-medium inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
              style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
            >
              Visit {GRIEF_RESOURCES[0].name} ↗
            </a>
          </div>

          {/* Premium gate for remaining resources */}
          {!isPremium ? (
            <div className="relative">
              {/* Blurred preview of remaining cards */}
              <div
                className="space-y-3 pointer-events-none select-none"
                style={{ filter: 'blur(3px)', opacity: 0.4 }}
                aria-hidden="true"
              >
                {GRIEF_RESOURCES.slice(1).map(r => (
                  <div key={r.name} className="rounded-2xl p-5" style={{ background: 'white', boxShadow: '0 2px 12px rgba(92,61,94,0.07)', borderLeft: '3px solid #6B8E7F' }}>
                    <h3 className="font-semibold mb-1" style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}>{r.name}</h3>
                    <p className="text-sm" style={{ color: '#8B6E8D' }}>{r.desc}</p>
                  </div>
                ))}
              </div>
              {/* Warm upgrade nudge */}
              <div
                className="mt-5 rounded-2xl p-6 text-center"
                style={{ background: 'linear-gradient(160deg, #FAF5F7 0%, #F5EAF0 100%)', boxShadow: '0 2px 12px rgba(92,61,94,0.07)' }}
              >
                <p
                  className="text-sm font-semibold mb-2"
                  style={{ color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.06em', textTransform: 'uppercase', fontSize: 11 }}
                >
                  The rest of this section is here when you need it
                </p>
                <p
                  className="text-lg font-semibold mb-2"
                  style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#5C3D5E' }}
                >
                  Unlock with Premium
                </p>
                <p
                  className="text-sm mb-5 leading-relaxed"
                  style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}
                >
                  Full grief resource library, therapist directory, peer support access, and the Archive & Preserve feature — all here when you're ready.
                </p>
                <button
                  data-locus-checkout="9fba6f43-ba39-4781-a6c6-17a4122405a7"
                  data-new-tab="true"
                  onClick={() => analytics.upgradeClicked('after_beyond')}
                  className="px-8 py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
                  style={{ background: '#5C3D5E', color: '#FAF5F7', fontFamily: 'Inter, system-ui, sans-serif' }}
                >
                  Subscribe — $9.99/mo
                </button>
              </div>
            </div>
          ) : (
            <>
              {GRIEF_RESOURCES.slice(1).map(r => (
                <div
                  key={r.name}
                  className="rounded-2xl p-5"
                  style={{
                    background: 'white',
                    boxShadow: '0 2px 12px rgba(92,61,94,0.07)',
                    borderLeft: '3px solid #6B8E7F',
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3
                      className="font-semibold"
                      style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
                    >
                      {r.name}
                    </h3>
                    <span
                      className="text-xs px-2.5 py-1 rounded-full flex-shrink-0 ml-3"
                      style={{ background: 'rgba(107,142,127,0.12)', color: '#6B8E7F', fontFamily: 'Inter, system-ui, sans-serif' }}
                    >
                      {r.tag}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed mb-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                    {r.desc}
                  </p>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => analytics.griefResourceClicked(r.name)}
                    className="text-sm font-medium inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
                    style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
                  >
                    Visit {r.name} ↗
                  </a>
                </div>
              ))}

              {/* Therapist directory link */}
              <div
                className="rounded-xl p-4 flex items-center gap-3"
                style={{ background: 'rgba(92,61,94,0.06)' }}
              >
                <span style={{ fontSize: 18 }}>🤝</span>
                <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  Looking for a therapist who understands what caregiving does to a person?{' '}
                  <Link
                    to="/support"
                    className="font-semibold underline underline-offset-2"
                    style={{ color: '#5C3D5E' }}
                  >
                    Visit Emotional Support for our therapist directory →
                  </Link>
                </p>
              </div>

              {/* Peer support */}
              <SoftCard>
                <h3
                  className="font-semibold mb-2"
                  style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
                >
                  You're not the only one navigating this
                </h3>
                <p className="text-sm leading-relaxed mb-3" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  Others in this community have walked through the same door you're standing at. Some are further along; some are just behind you.
                  The community forum has a space for grief and loss — it's quiet, and it's real.
                </p>
                <Link
                  to="/support"
                  className="text-sm font-medium inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
                  style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
                >
                  Go to Grief & Loss in the forum →
                </Link>
              </SoftCard>
            </>
          )}
        </Section>

        {/* ── Sage divider ────────────────────────────────────────────── */}
        {isPremium && (
          <div className="flex items-center gap-4 mt-4">
            <div className="flex-1 h-px" style={{ background: 'linear-gradient(to right, transparent, #6B8E7F, transparent)' }} />
            <span style={{ color: '#6B8E7F', fontSize: 18, opacity: 0.5 }}>🌿</span>
            <div className="flex-1 h-px" style={{ background: 'linear-gradient(to right, transparent, #6B8E7F, transparent)' }} />
          </div>
        )}

        {/* ── Section 3: Archive Your Care Record ─────────────────────── */}
        {isPremium && (
          <Section id="archive" title="Archive Your Care Record" className="pb-12">
            <div
              className="rounded-2xl p-5"
              style={{ background: 'rgba(107,142,127,0.07)', borderLeft: '3px solid #6B8E7F' }}
            >
              <p
                className="text-sm leading-relaxed"
                style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                <strong style={{ fontFamily: 'Fraunces, Georgia, serif' }}>When you're ready</strong> — and only when you're ready — you can gently close this chapter.
                Your records are preserved, not erased. Everything you logged, every note, every appointment, stays safe.
                This is about creating a meaningful transition, not deleting anything.
              </p>
            </div>

            {/* Export care record */}
            <SoftCard>
              <h3
                className="font-semibold mb-2"
                style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
              >
                Download your full care record
              </h3>
              <p className="text-sm leading-relaxed mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                Export a complete record of all care data — medications, appointments, contacts, journal entry count — in JSON format. Keep it for your own records,
                share it with a healthcare provider, or simply have it as a keepsake of the care you gave.
              </p>
              <button
                onClick={handleExport}
                disabled={exportLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: '#6B8E7F', color: 'white', fontFamily: 'Inter, system-ui, sans-serif' }}
              >
                {exportLoading ? (
                  <>
                    <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                    Preparing export…
                  </>
                ) : (
                  <>↓ Download full care record (JSON)</>
                )}
              </button>
            </SoftCard>

            {/* Archive care profile */}
            <SoftCard>
              <h3
                className="font-semibold mb-2"
                style={{ fontFamily: 'Fraunces, Georgia, serif', color: '#2D1F2E' }}
              >
                Archive a care profile
              </h3>
              <p className="text-sm leading-relaxed mb-4" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                Archiving moves a care profile to a read-only preserved state, removing it from your active dashboard while keeping every record intact.
                This is a deliberate, meaningful gesture — not a delete button.
              </p>

              {loadingRecipients ? (
                <div className="space-y-2">
                  {[1, 2].map(i => (
                    <div key={i} className="h-10 rounded-lg animate-pulse" style={{ background: '#EDE0E8' }} />
                  ))}
                </div>
              ) : recipients.length === 0 ? (
                <p className="text-sm" style={{ color: '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' }}>
                  No active care profiles found. All profiles may already be archived, or none have been created yet.
                </p>
              ) : (
                <>
                  {recipients.length > 1 && (
                    <div className="mb-4">
                      <label
                        className="block text-xs font-semibold uppercase tracking-wide mb-2"
                        style={{ color: '#5C3D5E', fontFamily: 'Inter, system-ui, sans-serif', letterSpacing: '0.07em' }}
                      >
                        Select care profile
                      </label>
                      <select
                        value={selectedRecipient?.id ?? ''}
                        onChange={e => {
                          const r = recipients.find(r => r.id === Number(e.target.value));
                          setSelectedRecipient(r || null);
                        }}
                        className="w-full px-4 py-2.5 rounded-xl border text-sm"
                        style={{ borderColor: '#C4A8C6', fontFamily: 'Inter, system-ui, sans-serif', background: 'white' }}
                      >
                        <option value="">Choose a profile…</option>
                        {recipients.map(r => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedRecipient && (
                    <div
                      className="rounded-xl p-4 mb-4"
                      style={{ background: 'rgba(107,142,127,0.07)' }}
                    >
                      <p className="text-sm" style={{ color: '#2D1F2E', fontFamily: 'Inter, system-ui, sans-serif' }}>
                        <strong style={{ fontFamily: 'Fraunces, Georgia, serif' }}>{selectedRecipient.name}</strong>
                        {selectedRecipient.date_of_birth && (
                          <span style={{ color: '#8B6E8D' }}> · Born {selectedRecipient.date_of_birth}</span>
                        )}
                        <br />
                        <span style={{ color: '#8B6E8D', fontSize: 12 }}>
                          Care record started {new Date(selectedRecipient.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </span>
                      </p>
                    </div>
                  )}

                  <button
                    onClick={() => selectedRecipient && setShowArchiveModal(true)}
                    disabled={!selectedRecipient}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all hover:opacity-90 disabled:opacity-40"
                    style={{ border: '1.5px solid #C4A8C6', color: '#5C3D5E', background: 'white', fontFamily: 'Inter, system-ui, sans-serif' }}
                  >
                    <span>🌿</span>
                    {selectedRecipient
                      ? `Archive & preserve ${selectedRecipient.name}'s record`
                      : 'Select a profile above'}
                  </button>
                </>
              )}
            </SoftCard>

            {/* Closing note */}
            <p
              className="text-sm text-center italic leading-relaxed pt-2"
              style={{ color: '#8B6E8D', fontFamily: 'Fraunces, Georgia, serif' }}
            >
              You don't have to do this today. Or this week. This section will be here whenever you're ready.
            </p>
          </Section>
        )}
      </div>
    </>
  );
}
