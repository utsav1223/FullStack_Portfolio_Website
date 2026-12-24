require('dotenv').config();

const crypto = require('crypto');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { v2: cloudinary } = require('cloudinary');
const seedPortfolioData = require('./data/portfolio.json');
const seedAiKnowledgeData = require('./data/ai-knowledge.json');
const { askPortfolioAI, getAiProvider } = require('./aiAssistant');
const {
  getAutomationCapabilities,
  validateAutomationPayload,
  runAutomationIntegrations,
} = require('./automations');

const app = express();
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'portfolio.json');
const AI_KNOWLEDGE_FILE = path.join(DATA_DIR, 'ai-knowledge.json');
const INQUIRIES_FILE = path.join(DATA_DIR, 'inquiries.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const DESKTOP_FRAMES_DIR = path.join(ROOT, 'frontend', 'public', 'Desktop_video');
const PHONE_FRAMES_DIR = path.join(ROOT, 'frontend', 'public', 'Phone_zip');
const DIST_DIR = path.join(ROOT, 'frontend', 'dist');
const IS_VERCEL = Boolean(process.env.VERCEL);
const INITIAL_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const MAX_FAILED_LOGIN_ATTEMPTS = 8;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 10;

const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const MONGODB_DB = (process.env.MONGODB_DB || 'portfolio').trim();

const useCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (useCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
  });
}

if (!IS_VERCEL) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.disable('x-powered-by');
app.set('trust proxy', 1);

const CSP_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://res.cloudinary.com https:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Content-Security-Policy', CSP_POLICY);
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (req.path.startsWith('/api/auth/') || req.path === '/api/ai-knowledge' || req.path.startsWith('/api/inquiries')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

const EXTRA_ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const reqHost = (req.headers.host || '').split(':')[0].toLowerCase();
    const originHost = parsed.hostname.toLowerCase();
    if (originHost === reqHost) return true;
    if (originHost === 'localhost' || originHost === '127.0.0.1') return true;
    if (originHost.endsWith('.vercel.app') || originHost.endsWith('.netlify.app')) return true;
    return EXTRA_ALLOWED_ORIGINS.has(origin);
  } catch {
    return false;
  }
}

app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked by security policy.' });
    return;
  }
  next();
});

function stripUnsafeKeys(value) {
  if (Array.isArray(value)) return value.map(stripUnsafeKeys);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = stripUnsafeKeys(v);
  }
  return out;
}

function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

app.use(express.json({ limit: '12mb' }));

function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 500) {
      for (const [key, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(key);
      }
    }
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const current = buckets.get(clientIp);
    if (!current || current.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (current.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: message });
      return;
    }
    current.count += 1;
    next();
  };
}

const loginIpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many login requests from this IP. Please try again later.',
});

const changePasswordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password change attempts. Please try again later.',
});

const chatLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: 'Too many chat requests. Please wait a couple of minutes.',
});

const automationLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: 'Too many scheduling/contact requests from this IP. Please try again later.',
});

let mongoClient = null;
let storeCollection = null;
let authStore = null;
let initPromise = null;

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function createInitialAuthData() {
  let bootstrapPassword = INITIAL_ADMIN_PASSWORD;
  if (!bootstrapPassword) {
    if (IS_VERCEL) {
      throw new Error('ADMIN_PASSWORD environment variable is required on initial Vercel setup.');
    }
    bootstrapPassword = crypto.randomBytes(12).toString('base64url');
    console.warn(`[security] Generated temporary initial admin password: ${bootstrapPassword}`);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const tokenSecret = crypto.randomBytes(32).toString('hex');
  return {
    salt,
    passwordHash: hashPassword(bootstrapPassword, salt),
    tokenSecret,
    failedAttempts: 0,
    lockedUntil: 0,
  };
}

const VALID_BG_MODES = new Set(['scroll-frames', 'custom-image', 'studio-gradient']);

function sanitizeBackgroundMediaUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  return isSafeHttpsUrl(trimmed) ? trimmed : '';
}

function sanitizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizePortfolio(parsed) {
  const copy = structuredClone(parsed);
  if (!Array.isArray(copy.certifications)) {
    copy.certifications = [];
  }
  if (!Array.isArray(copy.customSections)) {
    copy.customSections = [];
  }
  if (!Array.isArray(copy.educations)) {
    copy.educations = copy.education ? [{ id: 'edu-1', ...copy.education }] : [];
  }
  if (copy.educations.length > 0) {
    copy.education = copy.educations[0];
  }

  const rawBg = copy.background && typeof copy.background === 'object' ? copy.background : {};
  copy.background = {
    mode: VALID_BG_MODES.has(rawBg.mode) ? rawBg.mode : 'scroll-frames',
    imageUrl: sanitizeBackgroundMediaUrl(rawBg.imageUrl),
    mobileImageUrl: sanitizeBackgroundMediaUrl(rawBg.mobileImageUrl),
    gradientTop: sanitizeHexColor(rawBg.gradientTop, '#08090d'),
    gradientBottom: sanitizeHexColor(rawBg.gradientBottom, '#111524'),
    overlayOpacity: clampNumber(rawBg.overlayOpacity, 0, 90, 48),
    blurPx: clampNumber(rawBg.blurPx, 0, 16, 0),
  };

  return copy;
}

function readLocalPortfolio() {
  if (fs.existsSync(DATA_FILE)) {
    return normalizePortfolio(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
  }
  return normalizePortfolio(seedPortfolioData);
}

function writeLocalPortfolio(data) {
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

function normalizeAiKnowledge(parsed) {
  const copy = structuredClone(parsed || seedAiKnowledgeData);
  if (!Array.isArray(copy.starterPrompts)) {
    copy.starterPrompts = [...seedAiKnowledgeData.starterPrompts];
  }
  if (!Array.isArray(copy.knowledgeEntries)) {
    copy.knowledgeEntries = [];
  }
  return copy;
}

function readLocalAiKnowledge() {
  if (fs.existsSync(AI_KNOWLEDGE_FILE)) {
    return normalizeAiKnowledge(JSON.parse(fs.readFileSync(AI_KNOWLEDGE_FILE, 'utf8')));
  }
  return normalizeAiKnowledge(seedAiKnowledgeData);
}

function writeLocalAiKnowledge(data) {
  const tempFile = `${AI_KNOWLEDGE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, AI_KNOWLEDGE_FILE);
}

async function initStorage() {
  if (MONGODB_URI) {
    mongoClient = new MongoClient(MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    await mongoClient.connect();
    const db = mongoClient.db(MONGODB_DB);
    storeCollection = db.collection('portfolio_store');

    const existingAuth = await storeCollection.findOne({ _id: 'admin_auth' });
    if (existingAuth) {
      authStore = {
        salt: existingAuth.salt,
        passwordHash: existingAuth.passwordHash,
        tokenSecret: existingAuth.tokenSecret,
        failedAttempts: Number(existingAuth.failedAttempts) || 0,
        lockedUntil: Number(existingAuth.lockedUntil) || 0,
      };
    } else {
      authStore = createInitialAuthData();
      await storeCollection.insertOne({ _id: 'admin_auth', ...authStore });
    }

    const existingPortfolio = await storeCollection.findOne({ _id: 'main' });
    if (!existingPortfolio) {
      const seedData = readLocalPortfolio();
      await storeCollection.insertOne({ _id: 'main', data: seedData });
    }

    const existingKnowledge = await storeCollection.findOne({ _id: 'ai_knowledge' });
    if (!existingKnowledge) {
      const seedKnowledge = readLocalAiKnowledge();
      await storeCollection.insertOne({ _id: 'ai_knowledge', data: seedKnowledge });
    }
    return;
  }

  if (IS_VERCEL) {
    throw new Error('MONGODB_URI environment variable is required on Vercel.');
  }

  if (!fs.existsSync(AUTH_FILE)) {
    authStore = createInitialAuthData();
    fs.writeFileSync(AUTH_FILE, JSON.stringify(authStore, null, 2), 'utf8');
  } else {
    const parsedAuth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    authStore = {
      salt: parsedAuth.salt,
      passwordHash: parsedAuth.passwordHash,
      tokenSecret: parsedAuth.tokenSecret,
      failedAttempts: Number(parsedAuth.failedAttempts) || 0,
      lockedUntil: Number(parsedAuth.lockedUntil) || 0,
    };
  }
}

function ensureInit() {
  if (!initPromise) {
    initPromise = initStorage().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function saveAuthStore(nextAuth) {
  authStore = nextAuth;
  if (storeCollection) {
    await storeCollection.updateOne(
      { _id: 'admin_auth' },
      { $set: nextAuth },
      { upsert: true }
    );
  } else {
    fs.writeFileSync(AUTH_FILE, JSON.stringify(nextAuth, null, 2), 'utf8');
  }
}

async function readPortfolio() {
  if (storeCollection) {
    const doc = await storeCollection.findOne({ _id: 'main' });
    return normalizePortfolio(doc?.data || readLocalPortfolio());
  }
  return readLocalPortfolio();
}

async function writePortfolio(data) {
  if (storeCollection) {
    await storeCollection.updateOne(
      { _id: 'main' },
      { $set: { data, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
    return;
  }
  writeLocalPortfolio(data);
}

async function readAiKnowledge() {
  if (storeCollection) {
    const doc = await storeCollection.findOne({ _id: 'ai_knowledge' });
    return normalizeAiKnowledge(doc?.data || readLocalAiKnowledge());
  }
  return readLocalAiKnowledge();
}

async function writeAiKnowledge(data) {
  const normalized = normalizeAiKnowledge(data);
  if (storeCollection) {
    await storeCollection.updateOne(
      { _id: 'ai_knowledge' },
      { $set: { data: normalized, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
    return normalized;
  }
  writeLocalAiKnowledge(normalized);
  return normalized;
}

function readLocalInquiries() {
  if (fs.existsSync(INQUIRIES_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  }
  return [];
}

function writeLocalInquiries(list) {
  const tempFile = `${INQUIRIES_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(tempFile, INQUIRIES_FILE);
}

async function readInquiries() {
  if (storeCollection) {
    const doc = await storeCollection.findOne({ _id: 'inquiries' });
    return Array.isArray(doc?.items) ? doc.items : [];
  }
  return readLocalInquiries();
}

async function writeInquiries(items) {
  const clean = (Array.isArray(items) ? items : []).slice(0, 200);
  if (storeCollection) {
    await storeCollection.updateOne(
      { _id: 'inquiries' },
      { $set: { items: clean, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
    return clean;
  }
  writeLocalInquiries(clean);
  return clean;
}

function verifyPassword(password) {
  if (!password || typeof password !== 'string' || !authStore) return false;
  const candidate = Buffer.from(hashPassword(password, authStore.salt), 'hex');
  const stored = Buffer.from(authStore.passwordHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function createToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', authStore.tokenSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.') || !authStore) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', authStore.tokenSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!verifyToken(token)) {
    res.status(401).json({ error: 'Unauthorized. Please unlock Manage with your admin password.' });
    return;
  }
  next();
}

function validatePortfolio(payload) {
  if (!payload || typeof payload !== 'object') {
    return 'Payload must be a JSON object.';
  }
  const requiredKeys = ['header', 'education', 'skills', 'experiences', 'projects', 'achievements'];
  for (const key of requiredKeys) {
    if (!(key in payload)) {
      return `Missing required section: ${key}`;
    }
  }
  if (!Array.isArray(payload.experiences) || !Array.isArray(payload.projects) || !Array.isArray(payload.achievements)) {
    return 'experiences, projects, and achievements must be arrays.';
  }
  if ('certifications' in payload && !Array.isArray(payload.certifications)) {
    return 'certifications must be an array.';
  }
  if ('customSections' in payload && !Array.isArray(payload.customSections)) {
    return 'customSections must be an array.';
  }
  if (!payload.skills || typeof payload.skills !== 'object' || Array.isArray(payload.skills)) {
    return 'skills must be an object grouped by category.';
  }
  return null;
}

app.use('/api', async (_req, res, next) => {
  try {
    await ensureInit();
    next();
  } catch (err) {
    res.status(500).json({ error: err.message || 'Database initialization failed.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    platform: IS_VERCEL ? 'vercel' : 'node-server',
    timestamp: new Date().toISOString(),
    ai: getAiProvider(),
    storage: {
      database: storeCollection ? 'mongodb-atlas' : 'local-json',
      media: useCloudinary ? 'cloudinary' : 'local-disk',
    },
  });
});

app.get('/api/ai-config', async (_req, res) => {
  try {
    const knowledge = await readAiKnowledge();
    const rawName = (knowledge.assistantName || '').trim();
    const assistantName = !rawName || /gemini/i.test(rawName) ? 'Byte AI' : rawName;
    const activeProvider = getAiProvider();
    res.json({
      assistantName,
      tagline: knowledge.tagline || 'Portfolio & Career Assistant',
      starterPrompts: (knowledge.starterPrompts || []).filter(Boolean),
      provider: activeProvider === 'portfolio-fallback' ? 'builtin' : 'byte-ai',
    });
  } catch {
    res.status(500).json({ error: 'Failed to load AI configuration.' });
  }
});

app.get('/api/ai-knowledge', requireAdmin, async (_req, res) => {
  try {
    res.json(await readAiKnowledge());
  } catch {
    res.status(500).json({ error: 'Failed to read AI knowledge.' });
  }
});

app.put('/api/ai-knowledge', requireAdmin, async (req, res) => {
  const cleanPayload = stripUnsafeKeys(req.body);
  if (!cleanPayload || typeof cleanPayload !== 'object' || Array.isArray(cleanPayload)) {
    res.status(400).json({ error: 'AI knowledge payload must be an object.' });
    return;
  }
  try {
    const saved = await writeAiKnowledge(cleanPayload);
    res.json(saved);
  } catch {
    res.status(500).json({ error: 'Failed to save AI knowledge.' });
  }
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    const [portfolio, aiKnowledge] = await Promise.all([
      readPortfolio(),
      readAiKnowledge(),
    ]);
    const { messages } = req.body || {};
    const result = await askPortfolioAI(messages, portfolio, aiKnowledge);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Unable to answer question.' });
  }
});

app.get('/api/automation/status', async (_req, res) => {
  try {
    const portfolio = await readPortfolio();
    res.json(getAutomationCapabilities(portfolio));
  } catch {
    res.status(500).json({ error: 'Failed to inspect automation capabilities.' });
  }
});

app.post('/api/automations/execute', automationLimiter, async (req, res) => {
  const { error, value } = validateAutomationPayload(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  try {
    const portfolio = await readPortfolio();
    const record = {
      id: `inq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      ...value,
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    const delivery = await runAutomationIntegrations(record, portfolio);
    if (delivery.calendar?.booked) {
      record.status = 'scheduled';
    }
    record.delivery = delivery;

    const existing = await readInquiries();
    await writeInquiries([record, ...existing]);

    const actions = [];
    if (delivery.calendar?.booked) {
      actions.push(
        delivery.calendar.link
          ? `Calendar invite created (${delivery.calendar.provider})`
          : `Calendar event booked (${delivery.calendar.provider})`
      );
    }
    if (delivery.email?.sent) {
      actions.push(`Notification email sent (${delivery.email.provider})`);
    }
    if (delivery.sms?.sent) {
      actions.push('SMS alert sent');
    }
    if (delivery.telegram?.sent) {
      actions.push('Telegram phone alert sent');
    }
    actions.push('Saved directly to Utsav’s portfolio Inbox');

    res.status(201).json({
      ok: true,
      id: record.id,
      status: record.status,
      delivery,
      meetingLink: delivery.calendar?.link || '',
      summary: actions.join(' · '),
    });
  } catch {
    res.status(500).json({ error: 'Failed to process scheduling or contact request.' });
  }
});

app.get('/api/inquiries', requireAdmin, async (_req, res) => {
  try {
    res.json(await readInquiries());
  } catch {
    res.status(500).json({ error: 'Failed to load inbox inquiries.' });
  }
});

app.patch('/api/inquiries/:id', requireAdmin, async (req, res) => {
  const { status } = req.body || {};
  const allowed = new Set(['new', 'scheduled', 'contacted', 'archived']);
  if (!allowed.has(status)) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }
  try {
    const items = await readInquiries();
    const idx = items.findIndex((item) => item.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    items[idx] = { ...items[idx], status };
    await writeInquiries(items);
    res.json(items[idx]);
  } catch {
    res.status(500).json({ error: 'Failed to update inquiry status.' });
  }
});

app.delete('/api/inquiries/:id', requireAdmin, async (req, res) => {
  try {
    const items = await readInquiries();
    const next = items.filter((item) => item.id !== req.params.id);
    await writeInquiries(next);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete inquiry.' });
  }
});

app.post('/api/auth/login', loginIpLimiter, async (req, res) => {
  const now = Date.now();
  if (authStore?.lockedUntil && authStore.lockedUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((authStore.lockedUntil - now) / 1000));
    const retryAfterMin = Math.ceil(retryAfterSec / 60);
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Too many failed login attempts. Try again in ${retryAfterMin} minute(s).`,
    });
    return;
  }

  const { password } = req.body || {};
  if (!verifyPassword(password)) {
    const nextFailed = (Number(authStore?.failedAttempts) || 0) + 1;
    const lockedUntil = nextFailed >= MAX_FAILED_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_MS : 0;
    try {
      await saveAuthStore({
        salt: authStore.salt,
        passwordHash: authStore.passwordHash,
        tokenSecret: authStore.tokenSecret,
        failedAttempts: lockedUntil ? 0 : nextFailed,
        lockedUntil,
      });
    } catch {
      // Fall back to returning 401/429 even if saving failed counter hits a transient error
    }
    if (lockedUntil) {
      res.setHeader('Retry-After', String(Math.ceil(LOGIN_LOCKOUT_MS / 1000)));
      res.status(429).json({
        error: 'Too many failed login attempts. Login locked for 15 minutes.',
      });
      return;
    }
    res.status(401).json({ error: 'Invalid password.' });
    return;
  }

  if (authStore.failedAttempts || authStore.lockedUntil) {
    try {
      await saveAuthStore({
        salt: authStore.salt,
        passwordHash: authStore.passwordHash,
        tokenSecret: authStore.tokenSecret,
        failedAttempts: 0,
        lockedUntil: 0,
      });
    } catch {
      // Non-fatal reset failure
    }
  }
  res.json({ ok: true, token: createToken() });
});

app.get('/api/auth/verify', requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/change-password', changePasswordLimiter, requireAdmin, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(currentPassword)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 128) {
    res.status(400).json({ error: `New password must be ${MIN_PASSWORD_LENGTH}-128 characters.` });
    return;
  }

  try {
    const salt = crypto.randomBytes(16).toString('hex');
    const nextTokenSecret = crypto.randomBytes(32).toString('hex');
    await saveAuthStore({
      salt,
      passwordHash: hashPassword(newPassword, salt),
      tokenSecret: nextTokenSecret,
      failedAttempts: 0,
      lockedUntil: 0,
    });
    res.json({ ok: true, token: createToken() });
  } catch {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

app.get('/api/portfolio', async (_req, res) => {
  try {
    res.json(await readPortfolio());
  } catch {
    res.status(500).json({ error: 'Failed to read portfolio data.' });
  }
});

app.put('/api/portfolio', requireAdmin, async (req, res) => {
  const cleanBody = stripUnsafeKeys(req.body);
  const validationError = validatePortfolio(cleanBody);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }
  try {
    const normalized = normalizePortfolio({
      ...cleanBody,
      certifications: Array.isArray(cleanBody.certifications) ? cleanBody.certifications : [],
    });
    await writePortfolio(normalized);
    res.json(normalized);
  } catch {
    res.status(500).json({ error: 'Failed to save portfolio data.' });
  }
});

function hasValidMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === '.webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

app.post('/api/upload/resume', requireAdmin, async (req, res) => {
  const { fileName, dataBase64 } = req.body || {};
  if (!fileName || !dataBase64 || typeof dataBase64 !== 'string') {
    res.status(400).json({ error: 'fileName and dataBase64 are required.' });
    return;
  }

  const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!safeName.toLowerCase().endsWith('.pdf')) {
    res.status(400).json({ error: 'Only PDF resumes are supported.' });
    return;
  }

  const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    res.status(413).json({ error: 'PDF file exceeds the 8 MB limit.' });
    return;
  }
  if (!hasValidMagicBytes(buffer, '.pdf')) {
    res.status(400).json({ error: 'Invalid PDF file content.' });
    return;
  }

  try {
    const portfolio = await readPortfolio();
    portfolio.header.resumeFileName = safeName;

    if (useCloudinary) {
      const dataUri = dataBase64.startsWith('data:')
        ? dataBase64
        : `data:application/pdf;base64,${dataBase64}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: 'portfolio/resume',
        resource_type: 'raw',
        public_id: `resume_${Date.now()}.pdf`,
      });
      portfolio.header.resumeUrl = result.secure_url;
      await writePortfolio(portfolio);
      res.json({ ok: true, resumeFileName: safeName, url: '/api/resume', storage: 'cloudinary' });
      return;
    }

    if (IS_VERCEL) {
      res.status(400).json({ error: 'Cloudinary env vars are required for uploads on Vercel.' });
      return;
    }

    fs.writeFileSync(path.join(UPLOADS_DIR, 'resume.pdf'), buffer);
    portfolio.header.resumeUrl = '';
    await writePortfolio(portfolio);

    res.json({ ok: true, resumeFileName: safeName, url: '/api/resume', storage: 'local-disk' });
  } catch {
    res.status(500).json({ error: 'Failed to upload resume PDF.' });
  }
});

app.get('/api/resume', async (_req, res) => {
  try {
    const portfolio = await readPortfolio();
    if (portfolio?.header?.resumeUrl && isSafeHttpsUrl(portfolio.header.resumeUrl)) {
      res.redirect(portfolio.header.resumeUrl);
      return;
    }
    const targetPath = path.join(UPLOADS_DIR, 'resume.pdf');
    if (!fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'No resume uploaded yet.' });
      return;
    }
    const downloadName = path
      .basename(portfolio?.header?.resumeFileName || 'resume.pdf')
      .replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    fs.createReadStream(targetPath).pipe(res);
  } catch {
    res.status(500).json({ error: 'Failed to load resume.' });
  }
});

app.post('/api/upload/project-image', requireAdmin, async (req, res) => {
  const { fileName, dataBase64 } = req.body || {};
  if (!fileName || !dataBase64 || typeof dataBase64 !== 'string') {
    res.status(400).json({ error: 'fileName and dataBase64 are required.' });
    return;
  }

  const ext = path.extname(fileName).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    res.status(400).json({ error: 'Only JPG, PNG, or WEBP images are supported.' });
    return;
  }

  const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    res.status(413).json({ error: 'Image file exceeds the 8 MB limit.' });
    return;
  }
  if (!hasValidMagicBytes(buffer, ext)) {
    res.status(400).json({ error: 'Invalid image file content.' });
    return;
  }

  try {
    if (useCloudinary) {
      const mimeMap = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
      };
      const dataUri = dataBase64.startsWith('data:')
        ? dataBase64
        : `data:${mimeMap[ext]};base64,${dataBase64}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: 'portfolio/projects',
        resource_type: 'image',
      });
      res.json({ ok: true, url: result.secure_url, storage: 'cloudinary' });
      return;
    }

    if (IS_VERCEL) {
      res.status(400).json({ error: 'Cloudinary env vars are required for uploads on Vercel.' });
      return;
    }

    const safeBase = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const savedName = `${safeBase}-${Date.now()}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, savedName), buffer);
    res.json({ ok: true, url: `/uploads/${savedName}`, storage: 'local-disk' });
  } catch {
    res.status(500).json({ error: 'Failed to upload project image.' });
  }
});

if (!IS_VERCEL) {
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.use(
    '/Desktop_video',
    express.static(DESKTOP_FRAMES_DIR, {
      maxAge: '1d',
      immutable: true,
    })
  );

  app.use(
    '/Phone_zip',
    express.static(PHONE_FRAMES_DIR, {
      maxAge: '1d',
      immutable: true,
    })
  );

  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('/{*splat}', (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/Desktop_video/') ||
        req.path.startsWith('/Phone_zip/') ||
        req.path.startsWith('/uploads/')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }
}

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'Portfolio Backend API',
    health: '/api/health',
  });
});

module.exports = {
  app,
  ensureInit,
  getStorageInfo: () => ({
    database: storeCollection ? 'mongodb-atlas' : 'local-json',
    media: useCloudinary ? 'cloudinary' : 'local-disk',
  }),
};
