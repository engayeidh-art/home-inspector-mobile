import crypto from 'node:crypto';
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

// In-memory mock of Cloudflare D1 (env.HANDOFF) for local/AI Studio execution
const handoffs = new Map();
const handoffParts = new Map();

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

function sweepExpired() {
  const now = Date.now();
  for (const [code, row] of handoffs.entries()) {
    if (row.expires < now) {
      handoffs.delete(code);
      handoffParts.delete(code);
    }
  }
}

const app = express();

app.use('/api/handoff', (_req, res, next) => {
  res.setHeader('cache-control', 'no-store');
  next();
});

app.get('/api/handoff/status', (_req, res) => {
  res.json({ ok: true, ttl_hours: TTL / 3600e3, max_mb: MAXSIZE / 1048576 });
});

app.post('/api/handoff', express.json({ limit: '64kb' }), (req, res) => {
  const b = req.body;
  if (!b || typeof b !== 'object') {
    return res.status(400).json({ ok: false, error: 'bad json' });
  }
  const size = Number(b.size);
  const parts = Number(b.parts);
  if (!(size > 0 && size <= MAXSIZE && parts > 0 && parts <= MAXPARTS)) {
    return res.status(413).json({
      ok: false,
      error: `الملف أكبر من المسموح (${MAXSIZE / 1048576} MB)`,
    });
  }
  sweepExpired();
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
  if (req.get('x-key') !== row.ukey) {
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
  express.raw({ type: '*/*', limit: MAXPART }),
  (req, res) => {
    const code = cleanCode(req.params.code);
    const row = handoffs.get(code);
    if (!row || row.expires < Date.now()) {
      return res.status(404).json({ ok: false, error: 'not found' });
    }
    if (req.get('x-key') !== row.ukey) {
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

app.listen(PORT, HOST, () => {
  console.log(`Home Inspector Mobile listening on http://${HOST}:${PORT}`);
});
