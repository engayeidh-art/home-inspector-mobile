import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const TTL = 48 * 3600e3;
const MAXPART = 1024 * 1024;
const MAXSIZE = 200 * 1024 * 1024;
const MAXPARTS = 260;
const MAX_SESSIONS = 50;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
const RATE_WINDOW_MS = 60 * 60e3;
const RATE_MAX_POSTS = 25;

function rnd(n) {
  const buf = crypto.randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) {
    out += ALPHA[buf[i] % ALPHA.length];
  }
  return out;
}

function cleanCode(c) {
  return String(c || '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

function safeEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a.length || !b.length) return false;
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function createApp(opts = {}) {
  const handoffSecret = opts.handoffSecret !== undefined ? opts.handoffSecret : (process.env.HANDOFF_SECRET || '');
  const deskUrl = opts.deskUrl !== undefined ? opts.deskUrl : (process.env.DESK_URL || '');
  const maxSessions = opts.maxSessions || MAX_SESSIONS;
  const maxTotalBytes = opts.maxTotalBytes || MAX_TOTAL_BYTES;
  const rateMax = opts.rateMax || RATE_MAX_POSTS;

  const handoffs = new Map();
  const handoffParts = new Map();
  const rateHits = new Map();

  function sweepExpired() {
    const now = Date.now();
    for (const [code, row] of handoffs.entries()) {
      if (row.expires < now) {
        handoffs.delete(code);
        handoffParts.delete(code);
      }
    }
    for (const [ip, hits] of rateHits.entries()) {
      const kept = hits.filter((t) => now - t < RATE_WINDOW_MS);
      if (kept.length) rateHits.set(ip, kept);
      else rateHits.delete(ip);
    }
  }

  function totalPlannedBytes() {
    let sum = 0;
    for (const row of handoffs.values()) sum += row.size;
    return sum;
  }

  function checkRate(ip) {
    const now = Date.now();
    const hits = (rateHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
    if (hits.length >= rateMax) {
      rateHits.set(ip, hits);
      return false;
    }
    hits.push(now);
    rateHits.set(ip, hits);
    return true;
  }

  function hasValidSecret(req) {
    if (!handoffSecret) return false;
    return safeEq(req.get('x-handoff-token') || '', handoffSecret);
  }

  const app = express();
  app.disable('x-powered-by');

  const sweepTimer = setInterval(sweepExpired, 15 * 60e3);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();

  app.use('/api/handoff', (_req, res, next) => {
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    next();
  });

  app.get('/api/handoff/status', (_req, res) => {
    res.json({
      ok: true,
      ttl_hours: TTL / 3600e3,
      max_mb: MAXSIZE / 1048576,
      auth_required: !!handoffSecret,
    });
  });

  app.post('/api/handoff', express.json({ limit: '64kb' }), (req, res) => {
    if (handoffSecret && !hasValidSecret(req)) {
      return res.status(401).json({ ok: false, error: 'unauthorized' });
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    if (!checkRate(ip)) {
      res.setHeader('retry-after', '3600');
      return res.status(429).json({ ok: false, error: 'طلبات كثيرة — حاول لاحقاً' });
    }
    const b = req.body;
    if (!b || typeof b !== 'object') {
      return res.status(400).json({ ok: false, error: 'bad json' });
    }
    const size = Number(b.size);
    const parts = Number(b.parts);
    if (!(Number.isFinite(size) && size > 0 && size <= MAXSIZE && Number.isInteger(parts) && parts > 0 && parts <= MAXPARTS)) {
      return res.status(413).json({
        ok: false,
        error: `الملف أكبر من المسموح (${MAXSIZE / 1048576} MB)`,
      });
    }
    sweepExpired();
    if (handoffs.size >= maxSessions) {
      return res.status(507).json({ ok: false, error: 'الخادم ممتلئ مؤقتاً — استخدم ملف ZIP' });
    }
    if (totalPlannedBytes() + size > maxTotalBytes) {
      return res.status(507).json({ ok: false, error: 'سعة النقل المؤقتة ممتلئة — استخدم ملف ZIP' });
    }
    const code = rnd(10);
    const key = rnd(24);
    const now = Date.now();
    handoffs.set(code, {
      code,
      ukey: key,
      name: String(b.name || 'him.zip').slice(0, 160),
      size,
      parts,
      meta: JSON.stringify(b.meta || {}).slice(0, 4000),
      complete: 0,
      created: now,
      expires: now + TTL,
    });
    handoffParts.set(code, new Map());
    res.json({ ok: true, code, key, expires: now + TTL });
  });

  app.get('/api/handoff/:code', (req, res) => {
    const code = cleanCode(req.params.code);
    const row = handoffs.get(code);
    if (!row || row.expires < Date.now()) {
      return res.status(404).json({ ok: false, error: 'not found' });
    }
    res.json({
      ok: true,
      name: row.name,
      size: row.size,
      parts: row.parts,
      complete: !!row.complete,
      expires: row.expires,
      meta: JSON.parse(row.meta || '{}'),
    });
  });

  app.delete('/api/handoff/:code', (req, res) => {
    const code = cleanCode(req.params.code);
    const row = handoffs.get(code);
    if (!row || row.expires < Date.now()) {
      return res.status(404).json({ ok: false, error: 'not found' });
    }
    const own = safeEq(req.get('x-key') || '', row.ukey);
    if (!own && !hasValidSecret(req)) {
      return res.status(403).json({ ok: false, error: 'forbidden' });
    }
    handoffs.delete(code);
    handoffParts.delete(code);
    res.json({ ok: true });
  });

  app.post('/api/handoff/:code/done', (req, res) => {
    const code = cleanCode(req.params.code);
    const row = handoffs.get(code);
    if (!row || row.expires < Date.now()) {
      return res.status(404).json({ ok: false, error: 'not found' });
    }
    if (!safeEq(req.get('x-key') || '', row.ukey)) {
      return res.status(403).json({ ok: false, error: 'forbidden' });
    }
    const partsMap = handoffParts.get(code) || new Map();
    let totalBytes = 0;
    for (const buf of partsMap.values()) {
      totalBytes += buf.length;
    }
    if (partsMap.size !== row.parts || totalBytes !== row.size) {
      return res.status(409).json({
        ok: false,
        error: 'incomplete',
        have: partsMap.size,
        bytes: totalBytes,
      });
    }
    row.complete = 1;
    res.json({ ok: true });
  });

  app.put(
    '/api/handoff/:code/:i',
    express.raw({ type: () => true, limit: MAXPART }),
    (req, res) => {
      const code = cleanCode(req.params.code);
      const row = handoffs.get(code);
      if (!row || row.expires < Date.now()) {
        return res.status(404).json({ ok: false, error: 'not found' });
      }
      if (!safeEq(req.get('x-key') || '', row.ukey)) {
        return res.status(403).json({ ok: false, error: 'forbidden' });
      }
      if (row.complete) {
        return res.status(409).json({ ok: false, error: 'already complete' });
      }
      const i = Number(req.params.i);
      if (!(Number.isInteger(i) && i >= 0 && i < row.parts)) {
        return res.status(400).json({ ok: false, error: 'bad part' });
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buf.length || buf.length > MAXPART) {
        return res.status(413).json({ ok: false, error: 'bad size' });
      }
      let partsMap = handoffParts.get(code);
      if (!partsMap) {
        partsMap = new Map();
        handoffParts.set(code, partsMap);
      }
      partsMap.set(i, buf);
      res.json({ ok: true, i });
    }
  );

  app.get('/api/handoff/:code/:i', (req, res) => {
    const code = cleanCode(req.params.code);
    const row = handoffs.get(code);
    if (!row || row.expires < Date.now()) {
      return res.status(404).json({ ok: false, error: 'not found' });
    }
    const i = Number(req.params.i);
    if (!(Number.isInteger(i) && i >= 0 && i < row.parts)) {
      return res.status(400).json({ ok: false, error: 'bad part' });
    }
    if (!row.complete) {
      return res.status(409).json({ ok: false, error: 'incomplete' });
    }
    const partsMap = handoffParts.get(code);
    const buf = partsMap && partsMap.get(i);
    if (!buf) {
      return res.status(404).json({ ok: false, error: 'missing' });
    }
    res.setHeader('content-type', 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    res.send(buf);
  });

  app.use((err, _req, res, next) => {
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ ok: false, error: 'bad size' });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ ok: false, error: 'bad json' });
    }
    next(err);
  });

  // Dynamic /config.js override only when DESK_URL is explicitly set via env; otherwise serve public/config.js
  app.get('/config.js', (_req, res, next) => {
    if (!deskUrl) return next();
    let baseCfg = {};
    try {
      const raw = fs.readFileSync(path.join(PUBLIC_DIR, 'config.js'), 'utf8');
      const m = raw.match(/window\.HI_CFG\s*=\s*(\{[\s\S]*?\})\s*;/);
      if (m) baseCfg = JSON.parse(m[1]);
    } catch (_e) {}
    const merged = Object.assign({}, baseCfg, { desk: deskUrl });
    res.setHeader('content-type', 'application/javascript; charset=utf-8');
    res.setHeader('cache-control', 'no-cache');
    res.setHeader('x-content-type-options', 'nosniff');
    res.send('window.HI_CFG=' + JSON.stringify(merged) + ';\n');
  });

  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders(res, filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const isImg = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico'].includes(ext);
        res.setHeader('cache-control', isImg ? 'public, max-age=86400' : 'no-cache');
        res.setHeader('x-content-type-options', 'nosniff');
        res.setHeader('referrer-policy', 'no-referrer');
      },
    })
  );

  app.use((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(404).send('Not found');
    }
    if (/\.[a-z0-9]{2,5}$/i.test(req.path) && req.path !== '/index.html') {
      res.setHeader('cache-control', 'no-store');
      return res.status(404).send('Not found');
    }
    res.setHeader('cache-control', 'no-cache');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Home Inspector Mobile v3.5.0 listening on http://${HOST}:${PORT}`);
  });
}
