// ── Load .env before anything else ────────────────────────────────────────────
import 'dotenv/config';

// ── Crash guards — very first code, before any imports ────────────────────────
process.on('uncaughtException', (err) => { console.error('UNCAUGHT EXCEPTION:', err); });
process.on('unhandledRejection', (reason) => { console.error('UNHANDLED REJECTION:', reason); });

import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import sqliteWasm from 'node-sqlite3-wasm';
import nodemailer from 'nodemailer';

// ── Nodemailer transporter (reads from .env / process.env) ────────────────────
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// ── Email helper ──────────────────────────────────────────────────────────────
async function sendEmail(to: string, subject: string, html: string) {
  try {
    await transporter.sendMail({
      from: `"Ready2Care" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html
    });
    console.log('Email sent to', to);
  } catch (err) {
    console.error('Email send failed:', err);
  }
}

// ── Session type augmentation ─────────────────────────────────────────────────
declare module 'express-session' {
  interface SessionData {
    userId: number;
    userEmail: string;
    role: string;
  }
}

// ── Constants ─────────────────────────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 4100;
const ENCRYPTION_KEY = crypto.scryptSync(
  process.env.ENCRYPTION_KEY || 'dev-ready2care-enc-key',
  'ready2care-fixed-salt-v1', 32
);
const SESSION_SECRET = process.env.SESSION_SECRET || 'ready2care-session-secret-dev';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ── SQLite database init — directory first, then open, never exit on error ────
const dbDir = path.join(__dirname, '../data');
fs.mkdirSync(dbDir, { recursive: true });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any;
const { Database: SQLiteDB } = sqliteWasm;
try {
  db = new SQLiteDB(path.join(dbDir, 'app.db'));
  try { db.exec('PRAGMA journal_mode = WAL'); } catch { /* wasm may skip WAL */ }
  try { db.exec('PRAGMA foreign_keys = ON'); } catch { /* non-fatal */ }
  console.log('SQLite opened:', path.join(dbDir, 'app.db'));
} catch (err) {
  console.error('Failed to open SQLite file, using in-memory fallback:', err);
  db = new SQLiteDB(':memory:');
  try { db.exec('PRAGMA journal_mode = WAL'); } catch { /* wasm may skip WAL */ }
  try { db.exec('PRAGMA foreign_keys = ON'); } catch { /* non-fatal */ }
}

// ── node-sqlite3-wasm compat shim ─────────────────────────────────────────────
// node-sqlite3-wasm stmt methods take a single BindValues arg (array/object).
// The rest of this file uses better-sqlite3's spread-arg style: stmt.run(a, b, c).
// Patch db.prepare() once here so every call site works without modification.
{
  const _origPrep = db.prepare.bind(db) as (sql: string) => any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db.prepare = (sql: string): any => {
    const stmt = _origPrep(sql);
    // Convert spread args → array; pass through if already an array (or empty)
    const a2arr = (...args: unknown[]) =>
      args.length === 0 ? [] :
      (args.length === 1 && Array.isArray(args[0])) ? args[0] as unknown[] :
      args;
    return {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      run:  (...args: unknown[]) => stmt.run(a2arr(...args) as any),
      // null → undefined to match better-sqlite3 behaviour
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      get:  (...args: unknown[]) => stmt.get(a2arr(...args) as any) ?? undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      all:  (...args: unknown[]) => stmt.all(a2arr(...args) as any),
    };
  };
}

// ── Schema ────────────────────────────────────────────────────────────────────
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'CAREGIVER',
      subscription_status TEXT NOT NULL DEFAULT 'FREE',
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login TEXT
    );
    CREATE TABLE IF NOT EXISTS care_recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      date_of_birth TEXT,
      conditions TEXT NOT NULL DEFAULT '[]',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      archived INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT
    );
    CREATE TABLE IF NOT EXISTS medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      care_recipient_id INTEGER NOT NULL REFERENCES care_recipients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      dosage TEXT,
      frequency TEXT,
      start_date TEXT,
      end_date TEXT,
      refill_date TEXT,
      notes TEXT,
      taken_today INTEGER NOT NULL DEFAULT 0,
      taken_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      care_recipient_id INTEGER NOT NULL REFERENCES care_recipients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      scheduled_at TEXT NOT NULL,
      location TEXT,
      provider TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      care_recipient_id INTEGER NOT NULL REFERENCES care_recipients(id) ON DELETE CASCADE,
      content TEXT,
      mood TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      care_recipient_id INTEGER NOT NULL REFERENCES care_recipients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      relationship TEXT,
      phone TEXT,
      email TEXT,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource TEXT,
      resource_id TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS forum_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS forum_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS self_care_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      sleep_hours REAL,
      stress_level INTEGER,
      self_care_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS article_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      article_id TEXT NOT NULL,
      view_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, article_id, view_date)
    );
    CREATE TABLE IF NOT EXISTS local_searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      search_month TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER DEFAULT (unixepoch())
    );
  `);
  console.log('Schema ready');
} catch (err) {
  console.error('Schema init error (non-fatal):', err);
}

// ── Encryption ────────────────────────────────────────────────────────────────
function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  let enc = cipher.update(text, 'utf8', 'hex');
  enc += cipher.final('hex');
  return iv.toString('hex') + ':' + enc;
}
function decrypt(data: string): string {
  try {
    const [ivHex, enc] = data.split(':');
    if (!ivHex || !enc) return '';
    const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, Buffer.from(ivHex, 'hex'));
    let dec = decipher.update(enc, 'hex', 'utf8');
    dec += decipher.final('utf8');
    return dec;
  } catch { return ''; }
}

// ── Audit (fire-and-forget, synchronous but swallows errors) ──────────────────
function audit(userId: number | undefined, action: string, resource: string, ip: string): void {
  try {
    db.prepare('INSERT INTO audit_log (user_id, action, resource, ip_address) VALUES (?, ?, ?, ?)').run(userId ?? null, action, resource, ip);
  } catch { /* never fail requests */ }
}

// ── Row type aliases ──────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// ── sanitizeUser — strip credential fields before any response ────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sanitizeUser(user: any) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password, password_hash, ...safe } = user;
  return safe;
}

// ── Response formatters ───────────────────────────────────────────────────────
function fmtUser(u: Row) {
  return {
    id: u.id,
    email: u.email,
    role: u.role === 'ADMIN' ? 'admin' : 'caregiver',
    subscription_status: u.subscription_status === 'PREMIUM' ? 'premium' : 'free',
  };
}
function parseConditions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') { try { const p = JSON.parse(raw); return Array.isArray(p) ? p : []; } catch { return []; } }
  return [];
}
function fmtRecipient(r: Row) {
  return {
    id: r.id,
    user_id: r.user_id,
    name: r.name,
    date_of_birth: r.date_of_birth ?? null,
    conditions: parseConditions(r.conditions),
    notes: r.notes ?? null,
    created_at: r.created_at,
    archived: r.archived ?? 0,
    archived_at: r.archived_at ?? null,
  };
}
function fmtMed(m: Row) {
  const today = new Date().toISOString().split('T')[0];
  const takenToday = m.taken_date === today && m.taken_today === 1;
  const daysToRefill = m.refill_date ? Math.ceil((new Date(m.refill_date).getTime() - Date.now()) / 86400000) : null;
  return {
    id: m.id,
    care_recipient_id: m.care_recipient_id,
    name: m.name,
    dosage: m.dosage ?? null,
    frequency: m.frequency ?? null,
    refill_date: m.refill_date ?? null,
    notes: m.notes ?? null,
    taken_today: takenToday ? 1 : 0,
    taken_date: m.taken_date ?? null,
    days_to_refill: daysToRefill,
    needs_refill: daysToRefill !== null && daysToRefill <= 7,
  };
}
function fmtAppt(a: Row) {
  return {
    id: a.id,
    care_recipient_id: a.care_recipient_id,
    title: a.title,
    datetime: a.scheduled_at,
    location: a.location ?? null,
    provider: a.provider ?? null,
    notes: a.notes ?? null,
  };
}
function fmtContact(c: Row) {
  return {
    id: c.id,
    care_recipient_id: c.care_recipient_id,
    name: c.name,
    relationship: c.relationship ?? null,
    phone: c.phone ?? null,
    is_primary: c.is_primary ?? 0,
  };
}
function fmtCheckin(c: Row) {
  return {
    id: c.id,
    user_id: c.user_id,
    sleep_hours: c.sleep_hours ?? null,
    stress_level: c.stress_level ?? null,
    self_care_note: c.self_care_note ?? null,
    created_at: c.created_at,
  };
}

// ── Static resource data ──────────────────────────────────────────────────────
const RESOURCES = [
  { id: 'dem-1', category: 'Dementia Care', title: 'Understanding Dementia: Stages & What to Expect', excerpt: 'A compassionate guide to the stages of dementia — helping you know what is coming so nothing catches you off guard.', content: 'Dementia is not one disease but an umbrella term for a set of symptoms affecting memory, thinking, and social abilities severely enough to interfere with daily life.\n\n**The Stages**\n\n*Early stage* — Your loved one may repeat questions, misplace items, or get confused with dates. Independence is largely intact. This is often when diagnosis happens.\n\n*Middle stage* — The longest stage. Memory gaps become significant. Wandering, agitation, and sleep disturbances are common. Full-time care support is often needed during this phase.\n\n*Late stage* — Communication becomes very limited. Your loved one needs help with all activities of daily living. Focus shifts to comfort and dignity.\n\n**What helps**\n\nConsistent routines reduce anxiety. Simple, clear communication — one sentence at a time. Minimize distractions during meals and tasks. Music from their younger years can reach them when words cannot.\n\n**You are not alone** — 11 million Americans provide unpaid care to someone with Alzheimer\'s or another dementia. The Alzheimer\'s Association 24/7 helpline is 1-800-272-3900.', readTime: '8 min', isPremium: false },
  { id: 'dem-2', category: 'Dementia Care', title: 'Managing Behavioral Changes in Dementia', excerpt: 'Practical strategies for navigating agitation, sundowning, wandering, and other behavioral shifts.', content: 'Behavioral changes are among the most challenging aspects of dementia caregiving. Understanding the why behind the behavior is the first step.\n\n**Sundowning** — Increased confusion in late afternoon and evening. Try increasing daytime light exposure, limiting caffeine after noon, and creating a calming evening routine.\n\n**Wandering** — Install door alarms, use door covers that blend with walls, and register with the MedicAlert + Alzheimer\'s Association Safe Return program.\n\n**Agitation** — Often triggered by unmet needs (pain, hunger, loneliness) or environmental overstimulation. Speak calmly, redirect gently, and simplify the environment.\n\n**Repetitive questions** — Respond to the feeling, not just the fact. If they ask repeatedly when lunch is, they may be hungry or anxious. Address the underlying need.', readTime: '6 min', isPremium: false },
  { id: 'dem-3', category: 'Dementia Care', title: 'Safe Home Modifications for Dementia Care', excerpt: 'A room-by-room checklist to make your home safer and less confusing for someone with dementia.', content: 'Creating a safe environment reduces accidents and anxiety. Here is a room-by-room guide.\n\n**Kitchen** — Lock away medications and cleaning products. Remove stove knobs or install automatic shut-off devices. Label cabinets with pictures and words.\n\n**Bathroom** — Add grab bars near toilet and in shower. Use non-slip mats. Set water heater to 120°F to prevent scalding. Consider a raised toilet seat.\n\n**Bedroom** — Ensure a clear path to the bathroom with night lights. Use a bed rail if needed. Keep familiar objects and photos visible for orientation.\n\n**Throughout the home** — Minimize clutter and tripping hazards. Cover mirrors if they cause distress. Use contrasting colors on stairs. Install door alarms.', readTime: '7 min', isPremium: false },
  { id: 'dia-1', category: 'Diabetes Management', title: 'Managing Diabetes in Older Adults', excerpt: 'Blood sugar management looks different at 70+ — learn the unique considerations and how to work with your care team.', content: 'Managing diabetes in older adults requires a different approach than standard guidelines. Hypoglycemia (low blood sugar) is actually more dangerous than slightly elevated levels for many older adults due to fall risk and cognitive effects.\n\n**Key differences in older adult diabetes care**\n- Target A1C may be higher (7.5-8.5%) to reduce hypoglycemia risk\n- Kidney function affects medication choices — metformin may need dose adjustment\n- Polypharmacy interactions are a real concern — review all medications with the doctor\n\n**Daily monitoring**\nWork with the care team to establish a monitoring schedule. Record readings and bring the log to appointments. Watch for signs of low blood sugar: shakiness, confusion, sweating, pale skin.\n\n**Foot care**\nCheck feet daily for cuts, blisters, or sores. Diabetic neuropathy reduces sensation, so injuries may go unnoticed. Annual podiatry visits are important.', readTime: '9 min', isPremium: false },
  { id: 'dia-2', category: 'Diabetes Management', title: 'Meal Planning for Diabetic Care Recipients', excerpt: 'Practical guidance on building meals that support blood sugar stability without making food feel like a punishment.', content: 'Good diabetes nutrition is about balance, not deprivation. The goal is consistent carbohydrate intake at meals to prevent blood sugar spikes.\n\n**The plate method**\nFill half the plate with non-starchy vegetables, a quarter with lean protein, a quarter with whole grains or starchy vegetables.\n\n**Carbohydrates to choose**\nWhole grains, legumes, most vegetables, and low-glycemic fruits. Spread carbohydrate intake evenly through the day rather than concentrating it in one meal.\n\n**Practical tips**\n- Keep meals at regular times to align with medication timing\n- Always have a fast-acting sugar source available for hypoglycemia\n- Stay hydrated — dehydration affects blood sugar\n- Work with a registered dietitian for a personalized meal plan', readTime: '7 min', isPremium: false },
  { id: 'mob-1', category: 'Mobility & Physical Care', title: 'Safe Transferring Techniques to Protect You Both', excerpt: 'Proper body mechanics for helping your loved one move from bed to chair, chair to car, and back again.', content: 'Improper transferring techniques are a leading cause of caregiver back injuries and care recipient falls. Learning proper mechanics protects you both.\n\n**The basics**\n- Never lift alone if the person cannot bear some weight — use a gait belt\n- Keep your back straight and lift with your legs\n- Position yourself close to the person before transferring\n- Move in a smooth, planned motion — no jerking\n\n**Bed to chair**\n1. Raise the bed to a working height\n2. Help person sit up and pause for dizziness\n3. Bring feet to the floor, shoes on\n4. Gait belt around waist\n5. On count of three, assist to standing\n6. Pivot together, lower to chair\n\n**When to get help**\nIf transfers are becoming unsafe, occupational therapists can assess and recommend equipment (Hoyer lift, slide board) and techniques.', readTime: '8 min', isPremium: false },
  { id: 'dev-1', category: 'Developmental Disabilities', title: 'Navigating Adult Services for Developmental Disabilities', excerpt: 'When your child turns 21, the support system changes completely. Here is how to navigate what comes next.', content: 'The "cliff" at age 21 — when school-based services end — is one of the most challenging transitions in disability caregiving. Here is what to know.\n\n**Medicaid waivers**\nHome and Community Based Services (HCBS) waivers fund most adult disability services, including residential support, day programs, and personal care. Waitlists can be years long — apply as early as possible, often years before your loved one turns 21.\n\n**Supported employment**\nThe Vocational Rehabilitation (VR) system provides job training and placement support. Contact your state VR agency. Many adults with developmental disabilities thrive in employment with the right supports.\n\n**Healthcare**\nTransition from pediatric to adult healthcare providers. Bring comprehensive medical history. Consider providers who specialize in adults with developmental disabilities — they exist but require searching.\n\n**Planning for the future**\nSpecial Needs Trusts (SNTs) protect assets while preserving benefit eligibility. ABLE accounts allow tax-advantaged savings. Work with an attorney who specializes in disability planning.', readTime: '10 min', isPremium: false },
  { id: 'mh-1', category: 'Mental Health', title: 'Recognizing and Addressing Caregiver Burnout', excerpt: 'Burnout is not a character flaw — it is a predictable response to sustained, unrelenting demand. Here is how to recognize and address it.', content: 'Caregiver burnout is a state of physical, emotional, and mental exhaustion that can include a change in attitude — from positive and caring to negative and unconcerned. It does not happen overnight, and it does not mean you have failed.\n\n**Signs of burnout**\n- Withdrawing from friends and activities you used to enjoy\n- Feeling hopeless or helpless\n- Neglecting your own physical health\n- Feeling resentment toward your care recipient (and then guilt about that)\n- Getting sick more often than usual\n\n**Recovery starts with honesty**\nAcknowledge you are struggling. Tell your doctor. Tell one trusted person in your life. The shame around caregiver burnout is the thing that keeps people suffering in silence.\n\n**Structural changes that help**\n- Respite care (even 4 hours/week changes everything)\n- Sharing responsibilities — even imperfectly\n- Setting boundaries with other family members\n- Professional support: therapist, caregiver support group', readTime: '8 min', isPremium: false },
  { id: 'lf-1', category: 'Legal & Financial', title: 'The Essential Legal Documents Every Caregiver Needs', excerpt: 'Power of attorney, healthcare proxy, advance directives — what they are, why they matter, and how to get them in place.', content: 'These documents are not about giving up — they are about making sure your loved one\'s wishes are honored and that you have the legal authority to act on their behalf when needed.\n\n**Durable Power of Attorney (DPOA)**\nGives you authority to manage financial and legal matters. "Durable" means it remains in effect even if the person becomes incapacitated. Get this done before cognitive decline makes signing impossible.\n\n**Healthcare Proxy / Healthcare Power of Attorney**\nDesignates someone to make medical decisions when the person cannot. Different from a living will — this designates a person, not just instructions.\n\n**Advance Directive / Living Will**\nDocuments the person\'s wishes about specific medical treatments. Addresses questions like: Do they want CPR? Mechanical ventilation? Feeding tubes?\n\n**POLST / MOLST**\nPhysician Orders for Life-Sustaining Treatment — a medical order that travels with the patient and guides emergency responders. Different from an advance directive; completed with a physician.\n\n**Getting help**\nLegal aid organizations often help low-income individuals with these documents for free. Many states have forms you can complete without an attorney.', readTime: '9 min', isPremium: false },
  { id: 'vet-1', category: 'Veterans Care', title: 'VA Benefits Guide for Veteran Caregivers', excerpt: 'An overview of the VA programs that support both veterans and their family caregivers — including benefits you may not know exist.', content: 'The VA has significantly expanded caregiver support in recent years. Here is what is available.\n\n**Program of Comprehensive Assistance for Family Caregivers (PCAFC)**\nFor post-9/11 veterans with serious injury or illness. Benefits include: monthly stipend, health insurance through CHAMPVA, mental health services, and respite care. Eligibility expanded to all eras of service in 2022.\n\n**Aid & Attendance Pension**\nFor veterans and surviving spouses who need help with daily activities. This is a non-service-connected pension — you do not need a service-related disability to qualify. Many families are unaware this exists.\n\n**VA Caregiver Support Line**\n1-855-260-3274. Social workers available to help navigate available benefits.\n\n**Respite care through the VA**\nUp to 30 days per year of in-home or residential respite care for eligible veterans.\n\n**How to apply**\nStart at caregiver.va.gov. Work with a VA social worker — they can identify all benefits for which your veteran qualifies.', readTime: '10 min', isPremium: false },
  { id: 'eol-1', category: 'End-of-Life Planning', title: 'Starting the Conversation: End-of-Life Planning', excerpt: 'One of the most loving things you can do is have this conversation early — when there is time to hear their real wishes without crisis forcing the answer.', content: 'End-of-life planning is not about giving up. It is about ensuring that when the time comes, your loved one\'s values guide their care — not chance or crisis.\n\n**Why to start now**\nHaving this conversation when everyone is well, clear-headed, and not in the middle of a crisis means it can be a real conversation — not a rushed decision. It also lifts an enormous burden from family members who would otherwise have to guess.\n\n**Questions worth exploring**\n- Where do they want to be cared for at the end of life?\n- What does a "good death" mean to them?\n- What medical interventions align with their values?\n- Are there specific rituals, people, or music that matter to them?\n\n**Resources**\n- The Conversation Project (theconversationproject.org) — free guides to start the conversation\n- Five Wishes — a widely-used advance directive document\n- Hospice and palliative care consultations can happen much earlier than most people realize — and can improve quality of life even while still pursuing treatment', readTime: '8 min', isPremium: false },
];

const RECIPES = [
  { id: 'rec-1', condition: 'diabetes', conditionLabel: 'Diabetes', name: 'Cauliflower Fried Rice', prepTime: '20 min', servings: 4, tags: ['low-carb', 'gluten-free', 'vegetarian'], ingredients: ['1 head cauliflower, riced', '2 eggs', '1 cup frozen peas & carrots', '3 tbsp low-sodium soy sauce', '2 cloves garlic', '2 tsp sesame oil', '3 green onions'], instructions: ['Rice cauliflower in food processor. Cook in dry skillet until tender, ~5 min. Set aside.', 'Scramble eggs in same pan. Add vegetables, garlic, and cauliflower rice.', 'Stir in soy sauce and sesame oil. Top with green onions.'] },
  { id: 'rec-2', condition: 'diabetes', conditionLabel: 'Diabetes', name: 'Baked Lemon Herb Salmon', prepTime: '25 min', servings: 2, tags: ['high-protein', 'omega-3', 'low-carb'], ingredients: ['2 salmon fillets (6 oz each)', '1 lemon, sliced', '2 tbsp olive oil', '2 cloves garlic, minced', 'Fresh dill and parsley', 'Salt and pepper'], instructions: ['Preheat oven to 400°F.', 'Place salmon on foil-lined baking sheet. Top with lemon slices, garlic, herbs, and oil.', 'Bake 12-15 minutes until fish flakes easily.'] },
  { id: 'rec-3', condition: 'diabetes', conditionLabel: 'Diabetes', name: 'Greek Yogurt Parfait', prepTime: '5 min', servings: 1, tags: ['high-protein', 'low-GI', 'no-cook'], ingredients: ['¾ cup plain Greek yogurt (full-fat)', '½ cup mixed berries (fresh or frozen-thawed)', '2 tbsp walnuts', '1 tsp chia seeds', 'Cinnamon to taste'], instructions: ['Layer yogurt in bowl or jar.', 'Top with berries, walnuts, and chia seeds.', 'Dust with cinnamon. Serve immediately or refrigerate overnight.'] },
  { id: 'rec-4', condition: 'heart', conditionLabel: 'Heart Disease', name: 'Mediterranean Quinoa Bowl', prepTime: '30 min', servings: 2, tags: ['heart-healthy', 'high-fiber', 'plant-based'], ingredients: ['1 cup quinoa, cooked', '1 cup cherry tomatoes, halved', '½ cucumber, diced', '¼ cup Kalamata olives', '2 oz feta cheese', '2 tbsp olive oil', 'Lemon juice, oregano'], instructions: ['Cook quinoa per package. Let cool slightly.', 'Combine vegetables, olives, and feta in bowl.', 'Add quinoa, drizzle with olive oil and lemon. Season with oregano.'] },
  { id: 'rec-5', condition: 'heart', conditionLabel: 'Heart Disease', name: 'Herb-Baked Cod', prepTime: '20 min', servings: 2, tags: ['lean-protein', 'low-sodium', 'low-fat'], ingredients: ['2 cod fillets (6 oz each)', '1 tbsp olive oil', '2 cloves garlic', '1 tbsp lemon juice', 'Fresh parsley and thyme', 'Black pepper (no added salt)'], instructions: ['Preheat oven to 375°F.', 'Mix oil, garlic, lemon, and herbs.', 'Coat fish and bake 15-18 min. Fish should flake easily.'] },
  { id: 'rec-6', condition: 'heart', conditionLabel: 'Heart Disease', name: 'Berry Antioxidant Smoothie Bowl', prepTime: '10 min', servings: 1, tags: ['antioxidant-rich', 'low-sodium', 'no-cook'], ingredients: ['1 cup frozen mixed berries', '½ banana', '½ cup oat milk', '1 tbsp flaxseed', 'Toppings: sliced banana, granola, blueberries'], instructions: ['Blend frozen berries, banana, and oat milk until thick and smooth.', 'Pour into bowl and add toppings.', 'Eat immediately.'] },
  { id: 'rec-7', condition: 'dysphagia', conditionLabel: 'Dysphagia', name: 'Smooth Mashed Sweet Potato', prepTime: '25 min', servings: 2, tags: ['pureed', 'soft', 'easy-to-swallow'], ingredients: ['2 medium sweet potatoes', '2 tbsp butter', '¼ cup warm milk or cream', 'Salt and cinnamon'], instructions: ['Bake or microwave sweet potatoes until very tender.', 'Scoop flesh and blend with butter and warm milk until completely smooth.', 'Season with salt and cinnamon. Ensure no lumps.'] },
  { id: 'rec-8', condition: 'dysphagia', conditionLabel: 'Dysphagia', name: 'Avocado Banana Smoothie', prepTime: '5 min', servings: 1, tags: ['thick', 'high-calorie', 'easy-to-swallow'], ingredients: ['½ ripe avocado', '1 banana', '¾ cup whole milk or oat milk', '1 tbsp honey', '1 tbsp peanut butter'], instructions: ['Combine all ingredients in blender.', 'Blend until very smooth. Adjust thickness with milk.', 'Serve immediately. Can thicken further with xanthan gum if needed per therapist guidance.'] },
  { id: 'rec-9', condition: 'dysphagia', conditionLabel: 'Dysphagia', name: 'Slow Cooker Chicken Stew (Pureed)', prepTime: '6 hr', servings: 4, tags: ['pureed', 'high-protein', 'slow-cooker'], ingredients: ['1 lb chicken breast', '2 carrots', '2 potatoes', '1 cup low-sodium chicken broth', '1 onion', 'Thyme, pepper'], instructions: ['Combine all ingredients in slow cooker. Cook on low 6-8 hours.', 'Remove chicken and shred. Return to pot.', 'Blend entire stew until smooth, adding broth to reach proper consistency per SLP guidelines.'] },
  { id: 'rec-10', condition: 'renal', conditionLabel: 'Renal Diet', name: 'White Rice Bowl with Roasted Zucchini', prepTime: '25 min', servings: 2, tags: ['low-potassium', 'low-phosphorus', 'kidney-friendly'], ingredients: ['1 cup white rice', '2 zucchini, diced', '1 tbsp olive oil', '1 tsp garlic powder', 'White pepper'], instructions: ['Cook white rice per package.', 'Toss zucchini with oil and garlic powder. Roast at 400°F for 20 min.', 'Serve zucchini over rice. Avoid salt substitutes (contain potassium).'] },
  { id: 'rec-11', condition: 'renal', conditionLabel: 'Renal Diet', name: 'Egg White Veggie Scramble', prepTime: '15 min', servings: 1, tags: ['low-potassium', 'low-phosphorus', 'high-protein'], ingredients: ['4 egg whites', '¼ cup bell pepper, diced', '¼ cup onion, diced', '1 tsp olive oil', 'White pepper and herbs'], instructions: ['Sauté pepper and onion in oil for 3 min.', 'Add egg whites and scramble to desired doneness.', 'Season with pepper and fresh herbs. No salt — use lemon juice for brightness.'] },
  { id: 'rec-12', condition: 'renal', conditionLabel: 'Renal Diet', name: 'Apple & Rice Cracker Snack', prepTime: '5 min', servings: 1, tags: ['low-potassium', 'low-phosphorus', 'no-cook'], ingredients: ['1 medium apple, sliced', '8 rice crackers', '2 tbsp cream cheese (regular, not low-fat which has more phosphorus)'], instructions: ['Slice apple thinly.', 'Spread cream cheese on crackers.', 'Serve with apple slices. A simple, kidney-friendly snack.'] },
  { id: 'rec-13', condition: 'dementia', conditionLabel: 'Dementia', name: 'Brain-Boosting Blueberry Oatmeal', prepTime: '10 min', servings: 1, tags: ['familiar', 'easy-to-eat', 'anti-inflammatory'], ingredients: ['½ cup rolled oats', '1 cup milk or water', '½ cup fresh blueberries', '1 tbsp honey', '1 tbsp walnuts, chopped', 'Cinnamon'], instructions: ['Cook oats with milk over medium heat, stirring until creamy.', 'Top with blueberries, walnuts, honey, and cinnamon.', 'Serve warm. The familiar texture and smell can be comforting and grounding.'] },
  { id: 'rec-14', condition: 'dementia', conditionLabel: 'Dementia', name: 'Soft Scrambled Eggs with Spinach', prepTime: '10 min', servings: 1, tags: ['familiar', 'soft', 'nutrient-dense'], ingredients: ['2 eggs', '1 tbsp butter', '¼ cup baby spinach', '1 tbsp milk', 'Salt and pepper'], instructions: ['Whisk eggs with milk.', 'Melt butter over low heat. Add spinach until wilted.', 'Add egg mixture and stir constantly on low heat until just set. Remove before fully firm — they will continue cooking.'] },
  { id: 'rec-15', condition: 'dementia', conditionLabel: 'Dementia', name: 'Simple Turkey Vegetable Soup', prepTime: '35 min', servings: 4, tags: ['comforting', 'soft-vegetables', 'easy-to-eat'], ingredients: ['1 lb ground turkey', '4 cups low-sodium chicken broth', '2 carrots, diced small', '2 celery stalks', '1 potato, diced small', 'Onion, garlic, thyme'], instructions: ['Brown turkey in pot, drain fat.', 'Add broth, vegetables, and herbs. Simmer 25-30 min until vegetables are very tender.', 'Serve with soft bread. The familiar smell and warmth can improve appetite.'] },
];

const LOCAL_PROVIDERS = [
  { id: 'p-1', name: 'Brooklyn Home Health Agency', category: 'home-health', categoryLabel: 'Home Health', city: 'New York', zip: '11201', address: '123 Atlantic Ave, Brooklyn, NY 11201', phone: '(718) 555-0123', rating: 4.7, distance: '0.8 mi', description: 'Medicare-certified home health. RN, PT, OT, and home health aide services.' },
  { id: 'p-2', name: 'Manhattan Adult Day Center', category: 'adult-day-care', categoryLabel: 'Adult Day Care', city: 'New York', zip: '10001', address: '45 W 34th St, New York, NY 10001', phone: '(212) 555-0456', rating: 4.5, distance: '1.2 mi', description: 'Full-day programming with nursing oversight, meals, and therapeutic activities.' },
  { id: 'p-3', name: 'Bronx Respite Care Services', category: 'respite-care', categoryLabel: 'Respite Care', city: 'New York', zip: '10456', address: '700 Melrose Ave, Bronx, NY 10456', phone: '(718) 555-0789', rating: 4.3, distance: '3.1 mi', description: 'Short-term relief care for family caregivers. In-home and facility-based options.' },
  { id: 'p-4', name: 'Queens Medical Equipment', category: 'medical-equipment', categoryLabel: 'Medical Equipment', city: 'New York', zip: '11374', address: '99-10 Metropolitan Ave, Queens, NY 11374', phone: '(718) 555-0321', rating: 4.6, distance: '4.5 mi', description: 'Wheelchairs, walkers, hospital beds, and oxygen equipment. Medicare billing available.' },
  { id: 'p-5', name: 'LA Home Health Partners', category: 'home-health', categoryLabel: 'Home Health', city: 'Los Angeles', zip: '90001', address: '3450 Wilshire Blvd, Los Angeles, CA 90010', phone: '(213) 555-0100', rating: 4.8, distance: '1.0 mi', description: 'Bilingual (English/Spanish) home health services. RN care coordination included.' },
  { id: 'p-6', name: 'Westside Adult Day Program', category: 'adult-day-care', categoryLabel: 'Adult Day Care', city: 'Los Angeles', zip: '90025', address: '2001 S Bundy Dr, Los Angeles, CA 90025', phone: '(310) 555-0234', rating: 4.4, distance: '2.3 mi', description: 'Social model day program with arts, music, and peer connection. Sliding-scale fees available.' },
  { id: 'p-7', name: 'Caregiver Relief LA', category: 'respite-care', categoryLabel: 'Respite Care', city: 'Los Angeles', zip: '90019', address: '4100 W Olympic Blvd, Los Angeles, CA 90019', phone: '(323) 555-0567', rating: 4.2, distance: '1.8 mi', description: 'Emergency and planned respite. Background-checked respite workers. Funded options available.' },
  { id: 'p-8', name: 'Valley Medical Supplies', category: 'medical-equipment', categoryLabel: 'Medical Equipment', city: 'Los Angeles', zip: '91401', address: '5821 Van Nuys Blvd, Van Nuys, CA 91401', phone: '(818) 555-0678', rating: 4.5, distance: '6.2 mi', description: 'Large inventory of home medical equipment. Free delivery within 20 miles.' },
  { id: 'p-9', name: 'Northside Home Health Services', category: 'home-health', categoryLabel: 'Home Health', city: 'Chicago', zip: '60614', address: '2440 N Lincoln Ave, Chicago, IL 60614', phone: '(773) 555-0200', rating: 4.6, distance: '1.5 mi', description: 'Specializing in post-surgical and chronic illness care management.' },
  { id: 'p-10', name: 'Chicago Loop Adult Day Center', category: 'adult-day-care', categoryLabel: 'Adult Day Care', city: 'Chicago', zip: '60601', address: '333 N Michigan Ave, Chicago, IL 60601', phone: '(312) 555-0345', rating: 4.7, distance: '0.5 mi', description: 'Urban adult day center near transit. Dementia-specific programming available.' },
  { id: 'p-11', name: 'Illinois Respite Network', category: 'respite-care', categoryLabel: 'Respite Care', city: 'Chicago', zip: '60607', address: '1000 W Harrison St, Chicago, IL 60607', phone: '(312) 555-0456', rating: 4.1, distance: '2.0 mi', description: 'State-funded respite program. No cost for eligible caregivers.' },
  { id: 'p-12', name: 'Lakeshore Medical Equipment', category: 'medical-equipment', categoryLabel: 'Medical Equipment', city: 'Chicago', zip: '60640', address: '4712 N Sheridan Rd, Chicago, IL 60640', phone: '(773) 555-0567', rating: 4.4, distance: '3.7 mi', description: 'Full DME supplier. PT staff available for equipment fitting and training.' },
  { id: 'p-13', name: 'Houston Home Health Care', category: 'home-health', categoryLabel: 'Home Health', city: 'Houston', zip: '77002', address: '1415 Louisiana St, Houston, TX 77002', phone: '(713) 555-0300', rating: 4.5, distance: '1.1 mi', description: 'Texas-licensed agency. Medicaid and Medicare accepted. 24/7 nurse on call.' },
  { id: 'p-14', name: 'River Oaks Adult Day Care', category: 'adult-day-care', categoryLabel: 'Adult Day Care', city: 'Houston', zip: '77027', address: '3838 W Alabama St, Houston, TX 77027', phone: '(713) 555-0678', rating: 4.6, distance: '4.5 mi', description: 'Upscale adult day program with cognitive stimulation and wellness focus.' },
  { id: 'p-15', name: 'Texas Respite Resource Network', category: 'respite-care', categoryLabel: 'Respite Care', city: 'Houston', zip: '77030', address: '7000 Fannin St, Houston, TX 77030', phone: '(713) 555-0789', rating: 4.0, distance: '5.8 mi', description: 'Statewide respite clearinghouse. Connects families to funded and private respite providers.' },
  { id: 'p-16', name: 'Gulf Coast Medical Supplies', category: 'medical-equipment', categoryLabel: 'Medical Equipment', city: 'Houston', zip: '77054', address: '6655 Travis St, Houston, TX 77054', phone: '(713) 555-0900', rating: 4.3, distance: '3.2 mi', description: 'Specializing in bariatric and complex rehab equipment.' },
  { id: 'p-17', name: 'Desert Home Health Services', category: 'home-health', categoryLabel: 'Home Health', city: 'Phoenix', zip: '85003', address: '400 W Washington St, Phoenix, AZ 85003', phone: '(602) 555-0100', rating: 4.4, distance: '0.9 mi', description: 'Arizona-licensed. Spanish-speaking staff available. Heat safety specialist on staff.' },
  { id: 'p-18', name: 'Scottsdale Adult Day Program', category: 'adult-day-care', categoryLabel: 'Adult Day Care', city: 'Phoenix', zip: '85251', address: '7014 E Camelback Rd, Scottsdale, AZ 85251', phone: '(480) 555-0234', rating: 4.8, distance: '7.1 mi', description: 'Award-winning social and medical model day program. Chef-prepared meals.' },
  { id: 'p-19', name: 'AZ Caregiver Relief Center', category: 'respite-care', categoryLabel: 'Respite Care', city: 'Phoenix', zip: '85006', address: '3330 N 2nd St, Phoenix, AZ 85006', phone: '(602) 555-0567', rating: 4.2, distance: '1.4 mi', description: 'Funded and private pay options. Crisis respite available for emergency situations.' },
  { id: 'p-20', name: 'Phoenix Medical Equipment Co', category: 'medical-equipment', categoryLabel: 'Medical Equipment', city: 'Phoenix', zip: '85016', address: '2040 E Camelback Rd, Phoenix, AZ 85016', phone: '(602) 555-0678', rating: 4.5, distance: '2.6 mi', description: 'Valley\'s largest DME supplier. Same-day delivery available for urgent needs.' },
];

// ── Seed ──────────────────────────────────────────────────────────────────────
function seedDatabase() {
  try {
    const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    if (row.count > 0) return;

    console.log('\n====================================================');
    console.log('  READY2CARE — FIRST RUN SEED CREDENTIALS');
    console.log('====================================================\n');

    const adminPwd = crypto.randomBytes(8).toString('hex');
    const adminHash = bcrypt.hashSync(adminPwd, 10);
    const demoHash  = bcrypt.hashSync('Demo1234!', 10);
    const premHash  = bcrypt.hashSync('Premium1234!', 10);
    const now = new Date().toISOString();

    const ins = db.prepare('INSERT INTO users (email, password_hash, role, subscription_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
    ins.run('admin@ready2care.app',   adminHash, 'ADMIN',    'PREMIUM', now, now);
    const demoRes = ins.run('demo@ready2care.app',    demoHash,  'CAREGIVER', 'FREE',    now, now);
    const premRes = ins.run('premium@ready2care.app', premHash,  'CAREGIVER', 'PREMIUM', now, now);
    const demoId = Number(demoRes.lastInsertRowid);
    const premId = Number(premRes.lastInsertRowid);

    const insR = db.prepare('INSERT INTO care_recipients (user_id, name, date_of_birth, conditions, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
    const mRes = insR.run(demoId, 'Margaret Chen', '1946-03-15', JSON.stringify(['Type 2 Diabetes', 'Early-stage Dementia']), now, now);
    insR.run(premId, 'Robert Williams', '1938-07-22', JSON.stringify(['COPD', 'Heart Disease']), now, now);
    const mId = Number(mRes.lastInsertRowid);

    const today = new Date();
    const dateOnly = (n: number) => new Date(today.getTime() + n * 86400000).toISOString().split('T')[0];
    const daysOut  = (n: number) => { const d = new Date(today.getTime() + n * 86400000); d.setHours(10,0,0,0); return d.toISOString(); };

    const insM = db.prepare('INSERT INTO medications (user_id, care_recipient_id, name, dosage, frequency, refill_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const m of [
      ['Metformin',    '500mg',    'Twice daily with meals',       dateOnly(14)],
      ['Donepezil',    '10mg',     'Once daily at bedtime',        dateOnly(25)],
      ['Atorvastatin', '20mg',     'Once daily at bedtime',        dateOnly(30)],
      ['Lisinopril',   '10mg',     'Once daily in morning',        dateOnly(5)],
      ['Vitamin D3',   '1000 IU',  'Once daily with breakfast',    dateOnly(60)],
    ]) insM.run(demoId, mId, m[0], m[1], m[2], m[3], now, now);

    const insA = db.prepare('INSERT INTO appointments (user_id, care_recipient_id, title, scheduled_at, provider, location, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const a of [
      ['Neurology Checkup',        daysOut(1),  'Dr. Elena Chen',    'Memorial Medical Center, Rm 304'],
      ['Endocrinology Follow-up',  daysOut(7),  'Dr. Raj Patel',     'Sunrise Health Clinic, Suite 201'],
      ['Lab Work — Blood Draw',    daysOut(14), 'Quest Diagnostics', '450 Main St, Lab Services'],
    ]) insA.run(demoId, mId, a[0], a[1], a[2], a[3], now, now);

    const insC = db.prepare('INSERT INTO emergency_contacts (user_id, care_recipient_id, name, relationship, phone, is_primary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insC.run(demoId, mId, 'John Chen', 'Son',             '(555) 123-4567', 1, now, now);
    insC.run(demoId, mId, 'Mary Lin',  'Daughter-in-law', '(555) 987-6543', 0, now, now);

    const insP = db.prepare('INSERT INTO forum_posts (user_id, category, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
    for (const [uid, cat, title, content] of [
      [demoId, 'Caregiver Burnout', 'Running on Empty — How Do You Keep Going?',           "Some days I feel like I have nothing left. Mom needs so much more help now and I honestly don't know how to do this long-term. Anyone else feel this way?"],
      [premId, 'Caregiver Burnout', 'When Self-Care Feels Selfish',                        "Every time I try to do something for myself, I feel guilty. I took an hour to read yesterday and the whole time I was thinking 'I should be doing something for dad.' How do you balance your own needs?"],
      [demoId, 'Caregiver Burnout', "I Finally Asked for Help — Here's What Happened",    "For 2 years I refused to admit I needed help. Last month I found a respite program. 8 hours a week changed my life. Please don't wait as long as I did."],
      [premId, 'Grief & Loss',     'Grieving Someone Who Is Still Here',                  "Anticipatory grief is real. My mother is physically present but the person I knew is slowly disappearing. Is anyone else processing this?"],
      [demoId, 'Grief & Loss',     'Finding Peace With an Uncertain Future',               "I've been struggling with not knowing what comes next. What helps you stay present when the future feels scary?"],
      [premId, 'Daily Wins',       'She Remembered My Name Today',                        "Mom remembered my name when I walked in this morning. She hasn't done that in weeks. I cried. These small moments are everything."],
      [demoId, 'Daily Wins',       'First Successful Family Outing in 6 Months',          "We made it to the farmers market! 45 minutes. Dad laughed at a dog in a sweater. I haven't heard him genuinely laugh in months."],
      [premId, 'Daily Wins',       'Found an Amazing Respite Program',                    "Free 5-day respite through our county aging services. Found it using the Payment Navigation tools here. Sharing in case others haven't looked into these programs."],
      [demoId, 'Ask the Community','Best approaches for tracking all the medications?',   "Margaret is on 6 different pills at different times. How do you stay on top of it all? Looking for strategies that also work when her aide covers."],
      [premId, 'Ask the Community',"How to talk to siblings who don't help?",             "My two brothers visit twice a year and think everything is fine. I do 100% of the care. Has anyone figured out how to have this conversation without destroying the family relationship?"],
    ] as Array<[number, string, string, string]>) insP.run(uid, cat, title, content, now, now);

    console.log(`  Admin:           admin@ready2care.app  /  ${adminPwd}`);
    console.log(`  Demo (free):     demo@ready2care.app   /  Demo1234!`);
    console.log(`  Demo (premium):  premium@ready2care.app / Premium1234!`);
    console.log('\n====================================================\n');
  } catch (err) {
    console.error('Seed error (non-fatal):', err);
  }
}

// ── Rate limiters ─────────────────────────────────────────────────────────────
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' },
});

// ── Express app ───────────────────────────────────────────────────────────────
const app = express();

const isDev = process.env.NODE_ENV !== 'production';
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://api.locusfounder.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://app.posthog.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    }
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(cors({
  origin: isDev ? ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:4173'] : false,
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());
app.use('/api/', generalLimiter);
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: 24 * 60 * 60 * 1000 },
}));

// Audit middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  const skip = ['GET /api/auth/me', 'GET /api/health', 'GET /health'];
  const key = `${req.method} ${req.path}`;
  if (!skip.includes(key) && req.session?.userId) {
    audit(req.session.userId, `${req.method} ${req.path}`, req.path, req.ip || 'unknown');
  }
  next();
});

// ── Auth helpers ──────────────────────────────────────────────────────────────
function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.userId) { res.status(401).json({ error: 'Authentication required' }); return; }
  next();
}
function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.userId || req.session.role !== 'admin') { res.status(403).json({ error: 'Admin access required' }); return; }
  next();
}
function getUser(userId: number): Row | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Row | undefined;
}
function userOwnsRecipient(userId: number, recipientId: number): boolean {
  const r = db.prepare('SELECT id FROM care_recipients WHERE id = ? AND user_id = ?').get(recipientId, userId);
  return !!r;
}

// ── Refresh token helpers ─────────────────────────────────────────────────────
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueRefreshToken(userId: number, res: Response): void {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  try {
    db.prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, unixepoch() + 604800)').run(userId, tokenHash);
  } catch (err) {
    console.error('Failed to store refresh token:', err);
  }
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

// ── Auth routes ───────────────────────────────────────────────────────────────
app.post('/api/auth/signup', authRateLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, name } = req.body as { email?: string; password?: string; name?: string };
    if (!email || !password || password.length < 8) { res.status(400).json({ error: 'Email and password (min 8 chars) required' }); return; }
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) { res.status(409).json({ error: 'An account with that email already exists' }); return; }
    const hash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO users (email, password_hash, role, subscription_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(email.toLowerCase(), hash, 'CAREGIVER', 'FREE', now, now);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    req.session.userId = user.id;
    req.session.userEmail = user.email;
    req.session.role = 'caregiver';
    issueRefreshToken(user.id, res);
    audit(user.id, 'signup', 'users', req.ip || 'unknown');
    await sendEmail(email, 'Welcome to Ready2Care', `
  <h2>Welcome to Ready2Care</h2>
  <p>Hi ${name || 'there'},</p>
  <p>Your account is ready. Sign in at https://ready2care.cloud</p>
  <p>The Ready2Care Team</p>
`);
    res.json({ user: fmtUser(sanitizeUser(user)) });
  } catch (err) { console.error('signup error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/auth/login', authRateLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) { res.status(400).json({ error: 'Email and password required' }); return; }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as Row | undefined;
    if (!user) { res.status(401).json({ error: 'Invalid email or password' }); return; }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) { res.status(401).json({ error: 'Invalid email or password' }); return; }
    db.prepare('UPDATE users SET last_login = ?, updated_at = ? WHERE id = ?').run(new Date().toISOString(), new Date().toISOString(), user.id);
    const role = user.role === 'ADMIN' ? 'admin' : 'caregiver';
    req.session.userId = user.id;
    req.session.userEmail = user.email;
    req.session.role = role;
    issueRefreshToken(user.id, res);
    audit(user.id, 'login', 'sessions', req.ip || 'unknown');
    res.json({ user: fmtUser(sanitizeUser(user)) });
  } catch (err) { console.error('login error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/auth/logout', (req: Request, res: Response): void => {
  const rawToken = req.cookies?.refreshToken as string | undefined;
  if (rawToken) {
    try {
      const tokenHash = hashToken(rawToken);
      db.prepare('DELETE FROM refresh_tokens WHERE token_hash = ?').run(tokenHash);
    } catch (err) {
      console.error('Failed to delete refresh token on logout:', err);
    }
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });
  }
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/auth/me', (req: Request, res: Response): void => {
  try {
    if (!req.session?.userId) { res.status(401).json({ error: 'Not authenticated' }); return; }
    const user = getUser(req.session.userId);
    if (!user) { res.status(401).json({ error: 'User not found' }); return; }
    res.json({ user: fmtUser(sanitizeUser(user)) });
  } catch (err) { console.error('me error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/auth/refresh', authRateLimit, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawToken = req.cookies?.refreshToken as string | undefined;
    if (!rawToken) { res.status(401).json({ success: false, error: 'Invalid or expired refresh token' }); return; }
    const tokenHash = hashToken(rawToken);
    const row = db.prepare('SELECT * FROM refresh_tokens WHERE token_hash = ? AND expires_at > unixepoch()').get(tokenHash) as Row | undefined;
    if (!row) { res.status(401).json({ success: false, error: 'Invalid or expired refresh token' }); return; }
    const user = getUser(row.user_id as number);
    if (!user) { res.status(401).json({ success: false, error: 'User not found' }); return; }
    // Rotate: delete old token before regenerating session
    db.prepare('DELETE FROM refresh_tokens WHERE token_hash = ?').run(tokenHash);
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });
    await new Promise<void>((resolve, reject) =>
      req.session.regenerate((err) => (err ? reject(err) : resolve()))
    );
    req.session.userId = user.id;
    req.session.userEmail = user.email;
    req.session.role = user.role === 'ADMIN' ? 'admin' : 'caregiver';
    issueRefreshToken(user.id, res);
    res.json({ success: true });
  } catch (err) { console.error('refresh error:', err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Care recipients ───────────────────────────────────────────────────────────
app.get('/api/care-recipients', requireAuth, (req: Request, res: Response): void => {
  try {
    const rows = db.prepare('SELECT * FROM care_recipients WHERE user_id = ? ORDER BY created_at ASC').all(req.session.userId!) as Row[];
    res.json(rows.map(fmtRecipient));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/care-recipients/active', requireAuth, (req: Request, res: Response): void => {
  try {
    const rows = db.prepare('SELECT * FROM care_recipients WHERE user_id = ? AND archived = 0 ORDER BY created_at ASC').all(req.session.userId!) as Row[];
    res.json(rows.map(fmtRecipient));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/care-recipients', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    const count = (db.prepare('SELECT COUNT(*) as count FROM care_recipients WHERE user_id = ?').get(userId) as { count: number }).count;
    if (user.subscription_status !== 'PREMIUM' && count >= 1) {
      res.status(403).json({ error: 'Free plan allows 1 care recipient. Upgrade to add more.', code: 'PREMIUM_REQUIRED' }); return;
    }
    const { name, date_of_birth, conditions } = req.body as { name?: string; date_of_birth?: string; conditions?: string[] };
    if (!name) { res.status(400).json({ error: 'Name is required' }); return; }
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO care_recipients (user_id, name, date_of_birth, conditions, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, name, date_of_birth || null, JSON.stringify(conditions || []), now, now);
    const row = db.prepare('SELECT * FROM care_recipients WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json(fmtRecipient(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/care-recipients/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    if (!userOwnsRecipient(userId, id)) { res.status(404).json({ error: 'Not found' }); return; }
    const { name, date_of_birth, conditions } = req.body as { name?: string; date_of_birth?: string; conditions?: string[] };
    const now = new Date().toISOString();
    db.prepare('UPDATE care_recipients SET name = ?, date_of_birth = ?, conditions = ?, updated_at = ? WHERE id = ?').run(name || '', date_of_birth || null, JSON.stringify(conditions || []), now, id);
    const row = db.prepare('SELECT * FROM care_recipients WHERE id = ?').get(id) as Row;
    res.json(fmtRecipient(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Medications ───────────────────────────────────────────────────────────────
app.get('/api/medications', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const recipientId = Number(req.query.recipientId);
    if (!recipientId || !userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const rows = db.prepare('SELECT * FROM medications WHERE care_recipient_id = ? ORDER BY name ASC').all(recipientId) as Row[];
    res.json(rows.map(fmtMed));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/medications', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    const { care_recipient_id, name, dosage, frequency, refill_date, notes } = req.body as Record<string, string>;
    if (!care_recipient_id || !name) { res.status(400).json({ error: 'care_recipient_id and name required' }); return; }
    const recipientId = Number(care_recipient_id);
    if (!userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const count = (db.prepare('SELECT COUNT(*) as count FROM medications WHERE care_recipient_id = ?').get(recipientId) as { count: number }).count;
    if (user.subscription_status !== 'PREMIUM' && count >= 5) {
      res.status(403).json({ error: 'Free plan allows 5 medications per recipient.', code: 'PREMIUM_REQUIRED' }); return;
    }
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO medications (user_id, care_recipient_id, name, dosage, frequency, refill_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(userId, recipientId, name, dosage || null, frequency || null, refill_date || null, notes || null, now, now);
    const row = db.prepare('SELECT * FROM medications WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json(fmtMed(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/medications/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(id) as Row | undefined;
    if (!med || !userOwnsRecipient(userId, med.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    const { name, dosage, frequency, refill_date, notes } = req.body as Record<string, string>;
    const now = new Date().toISOString();
    db.prepare('UPDATE medications SET name = ?, dosage = ?, frequency = ?, refill_date = ?, notes = ?, updated_at = ? WHERE id = ?').run(name, dosage || null, frequency || null, refill_date || null, notes || null, now, id);
    const row = db.prepare('SELECT * FROM medications WHERE id = ?').get(id) as Row;
    res.json(fmtMed(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.delete('/api/medications/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(id) as Row | undefined;
    if (!med || !userOwnsRecipient(userId, med.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    db.prepare('DELETE FROM medications WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/medications/:id/take', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const med = db.prepare('SELECT * FROM medications WHERE id = ?').get(id) as Row | undefined;
    if (!med || !userOwnsRecipient(userId, med.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    const today = new Date().toISOString().split('T')[0];
    const alreadyTaken = med.taken_date === today && med.taken_today === 1;
    db.prepare('UPDATE medications SET taken_today = ?, taken_date = ?, updated_at = ? WHERE id = ?').run(alreadyTaken ? 0 : 1, today, new Date().toISOString(), id);
    res.json({ taken: !alreadyTaken });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Appointments ──────────────────────────────────────────────────────────────
app.get('/api/appointments', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const recipientId = Number(req.query.recipientId);
    if (!recipientId || !userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const rows = db.prepare('SELECT * FROM appointments WHERE care_recipient_id = ? ORDER BY scheduled_at ASC').all(recipientId) as Row[];
    res.json(rows.map(fmtAppt));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/appointments', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    const { care_recipient_id, title, datetime, location, provider, notes } = req.body as Record<string, string>;
    if (!care_recipient_id || !title || !datetime) { res.status(400).json({ error: 'care_recipient_id, title, and datetime required' }); return; }
    const recipientId = Number(care_recipient_id);
    if (!userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const count = (db.prepare('SELECT COUNT(*) as count FROM appointments WHERE care_recipient_id = ?').get(recipientId) as { count: number }).count;
    if (user.subscription_status !== 'PREMIUM' && count >= 5) {
      res.status(403).json({ error: 'Free plan allows 5 appointments per recipient.', code: 'PREMIUM_REQUIRED' }); return;
    }
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO appointments (user_id, care_recipient_id, title, scheduled_at, location, provider, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(userId, recipientId, title, new Date(datetime).toISOString(), location || null, provider || null, notes || null, now, now);
    const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json(fmtAppt(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/appointments/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Row | undefined;
    if (!appt || !userOwnsRecipient(userId, appt.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    const { title, datetime, location, provider, notes } = req.body as Record<string, string>;
    const now = new Date().toISOString();
    db.prepare('UPDATE appointments SET title = ?, scheduled_at = ?, location = ?, provider = ?, notes = ?, updated_at = ? WHERE id = ?').run(title, new Date(datetime).toISOString(), location || null, provider || null, notes || null, now, id);
    const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Row;
    res.json(fmtAppt(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.delete('/api/appointments/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Row | undefined;
    if (!appt || !userOwnsRecipient(userId, appt.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    db.prepare('DELETE FROM appointments WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Journal ───────────────────────────────────────────────────────────────────
app.get('/api/journal', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const recipientId = Number(req.query.recipientId);
    if (!recipientId || !userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const rows = db.prepare('SELECT id, care_recipient_id, mood, created_at FROM journal_entries WHERE care_recipient_id = ? ORDER BY created_at DESC LIMIT 30').all(recipientId) as Row[];
    res.json(rows.map(r => ({ id: r.id, care_recipient_id: r.care_recipient_id, mood: r.mood, created_at: r.created_at })));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/journal', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const { care_recipient_id, entry_text, mood } = req.body as { care_recipient_id?: number; entry_text?: string; mood?: string };
    if (!care_recipient_id) { res.status(400).json({ error: 'care_recipient_id required' }); return; }
    if (!userOwnsRecipient(userId, Number(care_recipient_id))) { res.status(404).json({ error: 'Not found' }); return; }
    const encrypted = entry_text ? encrypt(entry_text) : null;
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO journal_entries (user_id, care_recipient_id, content, mood, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, Number(care_recipient_id), encrypted, mood || null, now, now);
    const row = db.prepare('SELECT id, care_recipient_id, mood, created_at FROM journal_entries WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json({ id: row.id, care_recipient_id: row.care_recipient_id, mood: row.mood, created_at: row.created_at });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/journal/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const entry = db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(id) as Row | undefined;
    if (!entry || !userOwnsRecipient(userId, entry.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    const text = entry.content ? decrypt(entry.content as string) : '';
    res.json({ id: entry.id, care_recipient_id: entry.care_recipient_id, mood: entry.mood, created_at: entry.created_at, entry_text: text });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Emergency contacts ────────────────────────────────────────────────────────
app.get('/api/emergency-contacts', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const recipientId = Number(req.query.recipientId);
    if (!recipientId || !userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const rows = db.prepare('SELECT * FROM emergency_contacts WHERE care_recipient_id = ? ORDER BY is_primary DESC, name ASC').all(recipientId) as Row[];
    res.json(rows.map(fmtContact));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/emergency-contacts', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const { care_recipient_id, name, relationship, phone, is_primary } = req.body as Record<string, string | number>;
    if (!care_recipient_id || !name) { res.status(400).json({ error: 'care_recipient_id and name required' }); return; }
    const recipientId = Number(care_recipient_id);
    if (!userOwnsRecipient(userId, recipientId)) { res.status(404).json({ error: 'Not found' }); return; }
    const now = new Date().toISOString();
    if (is_primary) db.prepare('UPDATE emergency_contacts SET is_primary = 0, updated_at = ? WHERE care_recipient_id = ?').run(now, recipientId);
    const result = db.prepare('INSERT INTO emergency_contacts (user_id, care_recipient_id, name, relationship, phone, is_primary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(userId, recipientId, String(name), relationship ? String(relationship) : null, phone ? String(phone) : null, is_primary ? 1 : 0, now, now);
    const row = db.prepare('SELECT * FROM emergency_contacts WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json(fmtContact(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/emergency-contacts/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const contact = db.prepare('SELECT * FROM emergency_contacts WHERE id = ?').get(id) as Row | undefined;
    if (!contact || !userOwnsRecipient(userId, contact.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    const { name, relationship, phone, is_primary } = req.body as Record<string, string | number>;
    const now = new Date().toISOString();
    if (is_primary) db.prepare('UPDATE emergency_contacts SET is_primary = 0, updated_at = ? WHERE care_recipient_id = ?').run(now, contact.care_recipient_id);
    db.prepare('UPDATE emergency_contacts SET name = ?, relationship = ?, phone = ?, is_primary = ?, updated_at = ? WHERE id = ?').run(String(name), relationship ? String(relationship) : null, phone ? String(phone) : null, is_primary ? 1 : 0, now, id);
    const row = db.prepare('SELECT * FROM emergency_contacts WHERE id = ?').get(id) as Row;
    res.json(fmtContact(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.delete('/api/emergency-contacts/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const id = Number(req.params.id);
    const contact = db.prepare('SELECT * FROM emergency_contacts WHERE id = ?').get(id) as Row | undefined;
    if (!contact || !userOwnsRecipient(userId, contact.care_recipient_id)) { res.status(404).json({ error: 'Not found' }); return; }
    db.prepare('DELETE FROM emergency_contacts WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Resources ─────────────────────────────────────────────────────────────────
app.get('/api/resources', requireAuth, (_req: Request, res: Response): void => {
  res.json(RESOURCES.map(({ id, category, title, excerpt, readTime, isPremium }) => ({ id, category, title, excerpt, readTime, isPremium })));
});

app.get('/api/resources/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const article = RESOURCES.find(r => r.id === req.params.id);
    if (!article) { res.status(404).json({ error: 'Article not found' }); return; }
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    if (user.subscription_status !== 'PREMIUM') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
      const views = (db.prepare('SELECT COUNT(*) as count FROM article_views WHERE user_id = ? AND view_date >= ?').get(userId, sevenDaysAgo) as { count: number }).count;
      if (views >= 3) { res.status(403).json({ error: 'Weekly article limit reached (3 per week on free plan)', code: 'PREMIUM_REQUIRED', remaining: 0 }); return; }
      const today = new Date().toISOString().split('T')[0];
      const now = new Date().toISOString();
      db.prepare('INSERT OR IGNORE INTO article_views (user_id, article_id, view_date, created_at) VALUES (?, ?, ?, ?)').run(userId, article.id, today, now);
      const newViews = (db.prepare('SELECT COUNT(*) as count FROM article_views WHERE user_id = ? AND view_date >= ?').get(userId, sevenDaysAgo) as { count: number }).count;
      res.json({ ...article, remaining: Math.max(0, 3 - newViews) });
      return;
    }
    res.json({ ...article, remaining: null });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Forum ─────────────────────────────────────────────────────────────────────
app.get('/api/forum/posts', requireAuth, (req: Request, res: Response): void => {
  try {
    const { category } = req.query as { category?: string };
    const sql = category
      ? `SELECT fp.*, u.email as user_email, (SELECT COUNT(*) FROM forum_replies WHERE post_id = fp.id) as reply_count FROM forum_posts fp JOIN users u ON u.id = fp.user_id WHERE fp.category = ? ORDER BY fp.created_at DESC`
      : `SELECT fp.*, u.email as user_email, (SELECT COUNT(*) FROM forum_replies WHERE post_id = fp.id) as reply_count FROM forum_posts fp JOIN users u ON u.id = fp.user_id ORDER BY fp.created_at DESC`;
    const posts = (category ? db.prepare(sql).all(category) : db.prepare(sql).all()) as Row[];
    res.json(posts.map(p => ({ id: p.id, user_id: p.user_id, user_email: p.user_email, category: p.category, title: p.title, content: p.content, created_at: p.created_at, reply_count: p.reply_count })));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/forum/posts/:id', requireAuth, (req: Request, res: Response): void => {
  try {
    const id = Number(req.params.id);
    const post = db.prepare('SELECT fp.*, u.email as user_email FROM forum_posts fp JOIN users u ON u.id = fp.user_id WHERE fp.id = ?').get(id) as Row | undefined;
    if (!post) { res.status(404).json({ error: 'Post not found' }); return; }
    const replies = db.prepare('SELECT fr.*, u.email as user_email FROM forum_replies fr JOIN users u ON u.id = fr.user_id WHERE fr.post_id = ? ORDER BY fr.created_at ASC').all(id) as Row[];
    res.json({
      post: { id: post.id, user_id: post.user_id, user_email: post.user_email, category: post.category, title: post.title, content: post.content, created_at: post.created_at },
      replies: replies.map(r => ({ id: r.id, post_id: r.post_id, user_id: r.user_id, user_email: r.user_email, content: r.content, created_at: r.created_at })),
    });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/forum/posts', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const { category, title, content } = req.body as { category?: string; title?: string; content?: string };
    if (!category || !title || !content) { res.status(400).json({ error: 'category, title, and content required' }); return; }
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO forum_posts (user_id, category, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(userId, category, title, content, now, now);
    const post = db.prepare('SELECT fp.*, u.email as user_email FROM forum_posts fp JOIN users u ON u.id = fp.user_id WHERE fp.id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json({ id: post.id, user_id: post.user_id, user_email: post.user_email, category: post.category, title: post.title, content: post.content, created_at: post.created_at, reply_count: 0 });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/forum/posts/:id/replies', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const postId = Number(req.params.id);
    const { content } = req.body as { content?: string };
    if (!content) { res.status(400).json({ error: 'content required' }); return; }
    const post = db.prepare('SELECT id FROM forum_posts WHERE id = ?').get(postId);
    if (!post) { res.status(404).json({ error: 'Post not found' }); return; }
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO forum_replies (post_id, user_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(postId, userId, content, now, now);
    const reply = db.prepare('SELECT fr.*, u.email as user_email FROM forum_replies fr JOIN users u ON u.id = fr.user_id WHERE fr.id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json({ id: reply.id, post_id: reply.post_id, user_id: reply.user_id, user_email: reply.user_email, content: reply.content, created_at: reply.created_at });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Self-care checkins ────────────────────────────────────────────────────────
app.get('/api/self-care', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const limit = Number(req.query.limit) || 14;
    const rows = db.prepare('SELECT * FROM self_care_checkins WHERE user_id = ? ORDER BY created_at DESC LIMIT ?').all(userId, limit) as Row[];
    res.json(rows.map(fmtCheckin));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.post('/api/self-care', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const { sleep_hours, stress_level, self_care_note } = req.body as { sleep_hours?: number; stress_level?: number; self_care_note?: string };
    const now = new Date().toISOString();
    const result = db.prepare('INSERT INTO self_care_checkins (user_id, sleep_hours, stress_level, self_care_note, created_at) VALUES (?, ?, ?, ?, ?)').run(userId, sleep_hours ?? null, stress_level ?? null, self_care_note || null, now);
    const row = db.prepare('SELECT * FROM self_care_checkins WHERE id = ?').get(Number(result.lastInsertRowid)) as Row;
    res.json(fmtCheckin(row));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Local resource finder ─────────────────────────────────────────────────────
app.get('/api/local', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    const { zip, category } = req.query as { zip?: string; category?: string };
    if (user.subscription_status !== 'PREMIUM') {
      const thisMonth = new Date().toISOString().slice(0, 7);
      const searches = (db.prepare('SELECT COUNT(*) as count FROM local_searches WHERE user_id = ? AND search_month = ?').get(userId, thisMonth) as { count: number }).count;
      if (searches >= 3) { res.status(403).json({ error: 'Monthly search limit reached (3 per month on free plan)', code: 'PREMIUM_REQUIRED', remaining: 0 }); return; }
      db.prepare('INSERT INTO local_searches (user_id, search_month, created_at) VALUES (?, ?, ?)').run(userId, thisMonth, new Date().toISOString());
    }
    let providers = LOCAL_PROVIDERS;
    if (category) providers = providers.filter(p => p.category === category);
    if (zip) {
      const cityMap: Record<string, string> = { '10001': 'New York', '11201': 'New York', '90001': 'Los Angeles', '60601': 'Chicago', '77002': 'Houston', '85003': 'Phoenix' };
      const city = cityMap[zip];
      if (city) providers = providers.filter(p => p.city === city);
    }
    res.json(providers);
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Recipes / meals ───────────────────────────────────────────────────────────
app.get('/api/recipes', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    if (user.subscription_status !== 'PREMIUM') { res.status(403).json({ error: 'Meal planning requires a premium subscription', code: 'PREMIUM_REQUIRED' }); return; }
    const { condition } = req.query as { condition?: string };
    let recipes = RECIPES;
    if (condition) recipes = recipes.filter(r => r.condition === condition);
    res.json(recipes);
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Admin ─────────────────────────────────────────────────────────────────────
app.get('/api/admin/users', requireAdmin, (_req: Request, res: Response): void => {
  try {
    const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as Row[];
    res.json(users.map(u => ({
      id: u.id, email: u.email,
      role: u.role === 'ADMIN' ? 'admin' : 'caregiver',
      subscription_status: u.subscription_status === 'PREMIUM' ? 'premium' : 'free',
      created_at: u.created_at,
      last_login: u.last_login ?? null,
    })));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/admin/users/:id/subscription', requireAdmin, (req: Request, res: Response): void => {
  try {
    const { status } = req.body as { status?: string };
    if (!status || !['free', 'premium'].includes(status)) { res.status(400).json({ error: 'status must be free or premium' }); return; }
    db.prepare('UPDATE users SET subscription_status = ?, updated_at = ? WHERE id = ?').run(status === 'premium' ? 'PREMIUM' : 'FREE', new Date().toISOString(), Number(req.params.id));
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/admin/audit-log', requireAdmin, (_req: Request, res: Response): void => {
  try {
    const logs = db.prepare('SELECT al.*, u.email as user_email FROM audit_log al LEFT JOIN users u ON u.id = al.user_id ORDER BY al.created_at DESC LIMIT 100').all() as Row[];
    res.json(logs.map(l => ({
      id: l.id, user_id: l.user_id, user_email: l.user_email ?? null,
      action: l.action, resource: l.resource, ip_address: l.ip_address, created_at: l.created_at,
    })));
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/admin/stats', requireAdmin, (_req: Request, res: Response): void => {
  try {
    const total   = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
    const premium = (db.prepare("SELECT COUNT(*) as count FROM users WHERE subscription_status = 'PREMIUM'").get() as { count: number }).count;
    const since   = new Date(Date.now() - 86400000).toISOString();
    const dau     = (db.prepare('SELECT COUNT(*) as count FROM users WHERE last_login >= ?').get(since) as { count: number }).count;
    res.json({ total_users: total, premium_users: premium, dau });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Settings ──────────────────────────────────────────────────────────────────
app.put('/api/settings/profile', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const { email } = req.body as { email?: string };
    if (!email) { res.status(400).json({ error: 'Email required' }); return; }
    db.prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?').run(email.toLowerCase(), new Date().toISOString(), userId);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Row;
    req.session.userEmail = user.email;
    res.json({ user: fmtUser(user) });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.put('/api/settings/password', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.session.userId!;
    const { current_password, new_password } = req.body as { current_password?: string; new_password?: string };
    if (!current_password || !new_password || new_password.length < 8) { res.status(400).json({ error: 'current_password and new_password (min 8 chars) required' }); return; }
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    const valid = await bcrypt.compare(current_password, user.password_hash);
    if (!valid) { res.status(401).json({ error: 'Current password is incorrect' }); return; }
    const hash = await bcrypt.hash(new_password, 10);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hash, new Date().toISOString(), userId);
    audit(userId, 'password_change', 'users', 'settings');
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── After & Beyond: archive + export ─────────────────────────────────────────
app.post('/api/care-recipients/:id/archive', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    if (user.subscription_status !== 'PREMIUM') { res.status(403).json({ error: 'Archive feature requires Premium.', code: 'PREMIUM_REQUIRED' }); return; }
    const id = Number(req.params.id);
    if (!userOwnsRecipient(userId, id)) { res.status(404).json({ error: 'Not found' }); return; }
    const { confirm_name } = req.body as { confirm_name?: string };
    const recipient = db.prepare('SELECT * FROM care_recipients WHERE id = ?').get(id) as Row | undefined;
    if (!recipient) { res.status(404).json({ error: 'Not found' }); return; }
    if (!confirm_name || confirm_name.trim().toLowerCase() !== recipient.name.trim().toLowerCase()) {
      res.status(400).json({ error: 'Name confirmation does not match. Please type the exact name to confirm.' }); return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE care_recipients SET archived = 1, archived_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
    audit(userId, 'care_record_archived', `care_recipients:${id}`, req.ip || 'unknown');
    res.json({ ok: true, archived_at: now });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

app.get('/api/care-record/export', requireAuth, (req: Request, res: Response): void => {
  try {
    const userId = req.session.userId!;
    const user = getUser(userId);
    if (!user) { res.status(401).json({ error: 'Not found' }); return; }
    if (user.subscription_status !== 'PREMIUM') { res.status(403).json({ error: 'Export requires Premium.', code: 'PREMIUM_REQUIRED' }); return; }
    const recipients = db.prepare('SELECT * FROM care_recipients WHERE user_id = ?').all(userId) as Row[];
    const exportData = recipients.map(r => {
      const meds = db.prepare('SELECT * FROM medications WHERE care_recipient_id = ?').all(r.id) as Row[];
      const appts = db.prepare('SELECT * FROM appointments WHERE care_recipient_id = ?').all(r.id) as Row[];
      const contacts = db.prepare('SELECT * FROM emergency_contacts WHERE care_recipient_id = ?').all(r.id) as Row[];
      const journalCount = (db.prepare('SELECT COUNT(*) as count FROM journal_entries WHERE care_recipient_id = ?').get(r.id) as { count: number }).count;
      return {
        name: r.name,
        date_of_birth: r.date_of_birth ?? null,
        conditions: parseConditions(r.conditions),
        created_at: r.created_at,
        archived: !!r.archived,
        medications: meds.map(m => ({ name: m.name, dosage: m.dosage, frequency: m.frequency, refill_date: m.refill_date, notes: m.notes })),
        appointments: appts.map(a => ({ title: a.title, datetime: a.scheduled_at, location: a.location, provider: a.provider, notes: a.notes })),
        emergency_contacts: contacts.map(c => ({ name: c.name, relationship: c.relationship, phone: c.phone, is_primary: !!c.is_primary })),
        journal_entry_count: journalCount,
      };
    });
    res.setHeader('Content-Disposition', 'attachment; filename="care-record-export.json"');
    res.json({ exported_at: new Date().toISOString(), caregiver_email: user.email, records: exportData });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Internal server error' }); }
});

// ── Health checks ─────────────────────────────────────────────────────────────
app.get('/health',     (_req, res) => res.json({ ok: true, service: 'ready2care-api' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'ready2care-api' }));

// ── Index ─────────────────────────────────────────────────────────────────────
app.get('/', (_req: Request, res: Response) => {
  res.type('html').send(`<!doctype html><html><head><meta charset="utf-8"><title>Ready2Care API</title></head><body style="font-family:system-ui;padding:2rem;background:#f4f1ea;color:#1f3a5f"><h1 style="font-family:Georgia">Ready2Care API</h1><ul>${[
    'POST /api/auth/signup', 'POST /api/auth/login', 'POST /api/auth/logout', 'GET /api/auth/me',
    'GET /api/care-recipients', 'GET /api/medications?recipientId=X', 'GET /api/appointments?recipientId=X',
    'GET /api/journal?recipientId=X', 'GET /api/resources', 'GET /api/forum/posts',
    'GET /api/local?zip=X&category=Y', 'GET /api/recipes?condition=X', 'GET /api/admin/stats', 'GET /health',
  ].map(r => `<li><code>${r}</code></li>`).join('')}</ul></body></html>`);
});

// ── Serve static frontend (production) ───────────────────────────────────────
const publicDir = path.join(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
try {
  seedDatabase();
} catch (err) {
  console.error('Seed failed (non-fatal):', err);
}

app.listen(PORT, '0.0.0.0', () => console.log(`Ready2Care API running on port ${PORT}`));
