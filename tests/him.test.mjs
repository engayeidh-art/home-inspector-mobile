import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_VERSION = '4.0.0';

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function makeBrowserContext(extra = {}) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    Blob,
    Uint8Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    localStorage,
    ...extra,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

// Minimal XML DOMParser shim sufficient for OOXML generated/parsed by public/xlsx.js
function createMiniDOMParser() {
  const unesc = (s) => String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

  function makeNode(tag, attrs, children, text = '') {
    return {
      tag,
      attrs,
      children,
      text,
      get textContent() {
        if (!this.children.length) return this.text;
        return this.text + this.children.map((c) => c.textContent).join('');
      },
      getAttribute(name) {
        return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
      },
      getAttributeNS(_ns, local) {
        for (const [k, v] of Object.entries(this.attrs)) {
          if (k === local || k.endsWith(':' + local)) return v;
        }
        return null;
      },
      getElementsByTagName(name) {
        const res = [];
        const walk = (n) => {
          for (const c of n.children) {
            if (c.tag === name || c.tag.endsWith(':' + name)) res.push(c);
            walk(c);
          }
        };
        walk(this);
        return res;
      },
    };
  }

  function parseXml(xml) {
    const root = makeNode('#document', {}, []);
    const stack = [root];
    const re = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<\/([A-Za-z0-9_:-]+)\s*>|<([A-Za-z0-9_:-]+)([^>]*?)(\/?)>|([^<]+)/g;
    let m;
    while ((m = re.exec(xml)) !== null) {
      if (m[1]) {
        if (stack.length > 1) stack.pop();
      } else if (m[2]) {
        const attrs = {};
        const attrRe = /([A-Za-z0-9_:-]+)\s*=\s*"([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(m[3] || '')) !== null) {
          attrs[am[1]] = unesc(am[2]);
        }
        const node = makeNode(m[2], attrs, []);
        stack[stack.length - 1].children.push(node);
        if (!m[4]) stack.push(node);
      } else if (m[5]) {
        stack[stack.length - 1].text += unesc(m[5]);
      }
    }
    return root;
  }

  return class DOMParser {
    parseFromString(str) {
      return parseXml(str);
    }
  };
}

test('Version consistency is unified to 4.0.0 across all project files', () => {
  const pkg = JSON.parse(readText('package.json'));
  assert.equal(pkg.version, EXPECTED_VERSION);

  const manifest = JSON.parse(readText('public/manifest.json'));
  assert.equal(manifest.version, EXPECTED_VERSION);
  assert.equal(manifest.id, './');
  assert.ok(manifest.icons.some((ic) => ic.purpose === 'any'));
  assert.ok(manifest.icons.some((ic) => ic.purpose === 'maskable'));
  assert.ok(manifest.icons.every((ic) => !String(ic.purpose).includes(' ')), 'Icon purposes must be separated (no "any maskable")');

  const html = readText('public/index.html');
  for (const asset of ['styles.css', 'handoff.js', 'schema.js', 'data.js', 'xlsx.js', 'pdf.js', 'app.js']) {
    assert.ok(html.includes(`${asset}?v=${EXPECTED_VERSION}`), `index.html missing ${asset}?v=${EXPECTED_VERSION}`);
  }

  const appJs = readText('public/app.js');
  assert.ok(appJs.includes(`VER='${EXPECTED_VERSION}'`), 'public/app.js VER mismatch');

  const swJs = readText('public/sw.js');
  assert.ok(swJs.includes(`him-v${EXPECTED_VERSION}`), 'public/sw.js cache version mismatch');
  assert.ok(swJs.includes('AbortController'), 'public/sw.js must enforce fetch timeout');
  assert.ok(!swJs.includes('.catch(()=>{})'), 'public/sw.js must not silently swallow precache errors');

  const workerJs = readText('worker.js');
  assert.ok(workerJs.includes(`v${EXPECTED_VERSION}`), 'worker.js version mismatch');
  assert.ok(!workerJs.includes('const CFG={}'), 'worker.js must not override /config.js with empty CFG');
  assert.ok(workerJs.includes('async scheduled('), 'worker.js must export scheduled cleanup handler');

  const readme = readText('public/README.md');
  assert.ok(readme.includes(`v${EXPECTED_VERSION}`), 'public/README.md version mismatch');
});

test('Engineering schema: 100% descriptions/recommendations, accurate SBC, and Arabic-Indic readings', () => {
  const ctx = makeBrowserContext();
  vm.runInContext(readText('public/schema.js'), ctx);
  vm.runInContext(readText('public/data.js'), ctx);

  const HS = ctx.HSCHEMA;
  assert.ok(HS, 'HSCHEMA must exist');
  assert.deepEqual(Array.from(HS.validate(HS.DEF)), [], 'Default schema must pass validation');

  const uniqueObs = new Set();
  let totalObs = 0;
  for (const list of Object.values(HS.DEF.obs)) {
    for (const o of list) { totalObs++; uniqueObs.add(Array.isArray(o) ? o[0] : o); }
  }
  assert.equal(HS.DEF.disciplines.length, 4, 'Expected 4 categories');
  assert.equal(HS.allItems().length, 36, 'Expected 36 items');
  assert.equal(HS.DEF.kinds.length, 11, 'Expected 11 locations');
  assert.equal(totalObs, 163, `Expected 163 findings, got ${totalObs}`);

  const genericRecs = new Set(HS.DEF.disciplines.map((d) => d.rec).filter(Boolean));
  const missingDesc = [];
  const genericOrMissingRec = [];
  for (const [item, list] of Object.entries(HS.DEF.obs)) {
    for (const o of list) {
      const obsText = Array.isArray(o) ? o[0] : o;
      const desc = HS.descOf(obsText, item);
      const rec = HS.recOf(obsText, item);
      if (!desc || !desc.trim()) missingDesc.push(obsText);
      if (!rec || !rec.trim() || genericRecs.has(rec)) genericOrMissingRec.push(obsText);
    }
  }
  assert.deepEqual(missingDesc, [], `Observations missing technical description: ${missingDesc.slice(0, 5).join(', ')}`);
  assert.deepEqual(genericOrMissingRec, [], `Observations missing tailored recommendation: ${genericOrMissingRec.slice(0, 5).join(', ')}`);

  // Defect-specific SBC & searchObs
  assert.equal(HS.sbcOf('معماري / تشطيبات', 'لا يغلق بإحكام'), '');
  assert.equal(HS.sbcOf('الإنشاء والعزل', 'تشقق إنشائي'), 'SBC 304');
  assert.equal(HS.sbcOf('الكهرباء والسلامة', 'غياب أرضي'), 'SBC 401');
  assert.equal(HS.sbcOf('السباكة والتكييف', 'سخان بدون صمام أمان'), 'SBC 701');
  assert.equal(HS.sbcOf('معماري / تشطيبات', 'درابزين غير آمن'), 'SBC 1101');
  assert.ok(HS.searchObs('تسريب', 'دورة المياه').length >= 4, 'searchObs should find bathroom leak findings');

  // Reading rules: consistent limits + Arabic-Indic digits + non-empty source
  const rules = Array.from(HS.get().readRules);
  assert.ok(rules.length >= 4);
  for (const r of rules) {
    assert.ok(r.src && r.src.trim().length > 5, `Reading rule "${r.k}" missing source note`);
  }
  assert.equal(HS.evalRead({ label: 'تكييف', value: '١٢' }).cls, 'ok');
  assert.equal(HS.evalRead({ label: 'تكييف', value: '6' }).cls, 'warn'); // Consistent 8-16°C (6°C is warn, not ok)
  assert.equal(HS.evalRead({ label: 'ضغط', value: '٣٫٥' }).cls, 'ok');
  assert.equal(HS.evalRead({ label: 'ضغط', value: '8' }).cls, 'warn'); // Consistent 2-6 bar (8 bar is warn, not ok)
  assert.equal(HS.evalRead({ label: 'جهد', value: '٢٣٠' }).cls, 'ok');
  assert.equal(HS.evalRead({ label: 'جهد', value: '255' }).cls, 'warn');
  assert.equal(HS.evalRead({ label: 'رطوبة', value: '١٠' }).cls, 'ok');
  assert.equal(HS.evalRead({ label: 'رطوبة', value: '١٨' }).cls, 'warn');

  // Room generator
  const rooms = vm.runInContext("genRooms('فيلا', 2, 4, 4)", ctx);
  assert.ok(rooms && rooms.length > 10);
});

test('XLSX round-trip preserves Arabic sheet names, headers, and cells', async () => {
  const DOMParser = createMiniDOMParser();
  const ctx = makeBrowserContext({ DOMParser });
  vm.runInContext(readText('public/vendor/jszip.min.js'), ctx);
  vm.runInContext(readText('public/xlsx.js'), ctx);

  assert.ok(ctx.XLSX_IO && typeof ctx.XLSX_IO.write === 'function' && typeof ctx.XLSX_IO.read === 'function');

  const inputSheets = [
    {
      name: 'ملاحظات الفحص',
      headers: ['الرمز', 'الفراغ', 'البند', 'الملاحظة', 'الخطورة'],
      rows: [
        ['OBS-001', 'دورة مياه 1', 'الأبواب', 'لا يغلق بإحكام', 'متوسطة'],
        ['OBS-002', 'المطبخ', 'السباكة', 'تسريب أسفل المغسلة', 'عالية'],
      ],
      editCols: [3],
    },
    {
      name: 'ملخص',
      headers: ['المؤشر', 'القيمة'],
      rows: [['الإجمالي', '2']],
    },
  ];

  const blob = await ctx.XLSX_IO.write(inputSheets);
  assert.ok(blob && blob.size > 200, 'Generated XLSX blob is unexpectedly small');

  // JSZip loadAsync accepts ArrayBuffer/Uint8Array cleanly in Node
  const buf = new Uint8Array(await blob.arrayBuffer());
  buf.name = 'test.xlsx';
  const parsed = JSON.parse(JSON.stringify(await ctx.XLSX_IO.read(buf)));

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'ملاحظات الفحص');
  assert.deepEqual(parsed[0].rows[0], inputSheets[0].headers);
  assert.deepEqual(parsed[0].rows[1], inputSheets[0].rows[0]);
  assert.deepEqual(parsed[0].rows[2], inputSheets[0].rows[1]);
  assert.equal(parsed[1].name, 'ملخص');
  assert.deepEqual(parsed[1].rows[1], ['الإجمالي', '2']);
});

test('Handoff API enforces upload integrity, x-key DELETE auth, size limits, and optional secret', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Status & /config.js
    const stRes = await fetch(`${base}/api/handoff/status`);
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(stJson.ok, true);
    assert.equal(stJson.auth_required, false);

    const cfgRes = await fetch(`${base}/config.js`);
    assert.equal(cfgRes.status, 200);
    const cfgTxt = await cfgRes.text();
    assert.ok(cfgTxt.includes('window.HI_CFG'), '/config.js must define window.HI_CFG');

    // 2. Oversized POST rejected with 413
    const bigRes = await fetch(`${base}/api/handoff`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'huge.zip', size: 300 * 1024 * 1024, parts: 300 }),
    });
    assert.equal(bigRes.status, 413);

    // 3. Complete valid upload
    const payload = Buffer.from('HIM-v4.0.0-test-zip-bytes');
    const initRes = await fetch(`${base}/api/handoff`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'job.zip', size: payload.length, parts: 1, meta: { job: 'HIM-TEST' } }),
    });
    assert.equal(initRes.status, 200);
    const { code, key } = await initRes.json();
    assert.ok(code && key);

    // PUT part with wrong key -> 403
    const badPut = await fetch(`${base}/api/handoff/${code}/0`, {
      method: 'PUT',
      headers: { 'x-key': 'wrong-key' },
      body: payload,
    });
    assert.equal(badPut.status, 403);

    // PUT part with valid key -> 200
    const goodPut = await fetch(`${base}/api/handoff/${code}/0`, {
      method: 'PUT',
      headers: { 'x-key': key },
      body: payload,
    });
    assert.equal(goodPut.status, 200);

    // Finalize -> 200
    const doneRes = await fetch(`${base}/api/handoff/${code}/done`, {
      method: 'POST',
      headers: { 'x-key': key },
    });
    assert.equal(doneRes.status, 200);

    // Download metadata & bytes
    const metaRes = await fetch(`${base}/api/handoff/${code}`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.equal(meta.complete, true);
    assert.equal(meta.name, 'job.zip');

    const partRes = await fetch(`${base}/api/handoff/${code}/0`);
    assert.equal(partRes.status, 200);
    const dlBuf = Buffer.from(await partRes.arrayBuffer());
    assert.deepEqual(dlBuf, payload);

    // 4. DELETE without x-key MUST return 403 (prevent unauthenticated deletion)
    const unauthDel = await fetch(`${base}/api/handoff/${code}`, { method: 'DELETE' });
    assert.equal(unauthDel.status, 403);

    // 5. DELETE with valid x-key succeeds and removes session
    const authDel = await fetch(`${base}/api/handoff/${code}`, {
      method: 'DELETE',
      headers: { 'x-key': key },
    });
    assert.equal(authDel.status, 200);

    const afterDel = await fetch(`${base}/api/handoff/${code}`);
    assert.equal(afterDel.status, 404);
  } finally {
    await new Promise((r) => server.close(r));
  }

  // 6. Optional HANDOFF_SECRET enforcement
  const secretApp = createApp({ handoffSecret: 'top-secret-token' });
  const secretSrv = await new Promise((resolve) => {
    const s = secretApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const sBase = `http://127.0.0.1:${secretSrv.address().port}`;
  try {
    const noTok = await fetch(`${sBase}/api/handoff`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'a.zip', size: 10, parts: 1 }),
    });
    assert.equal(noTok.status, 401);

    const withTok = await fetch(`${sBase}/api/handoff`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-handoff-token': 'top-secret-token' },
      body: JSON.stringify({ name: 'a.zip', size: 10, parts: 1 }),
    });
    assert.equal(withTok.status, 200);
  } finally {
    await new Promise((r) => secretSrv.close(r));
  }
});

test('HTML icons and key DOM IDs stay consistent with JS modules', () => {
  const html = readText('public/index.html');
  const dataJs = readText('public/data.js');
  const appJs = readText('public/app.js');

  const ctx = makeBrowserContext();
  vm.runInContext(readText('public/schema.js'), ctx);
  vm.runInContext(dataJs, ctx);
  const icons = new Set(Array.from(vm.runInContext('Object.keys(IC)', ctx)));
  // Also collect icons added via IC.<name>=... in app.js
  for (const m of appJs.matchAll(/\bIC\.([a-zA-Z0-9_]+)\s*=/g)) {
    icons.add(m[1]);
  }

  const missingIcons = [];
  for (const m of html.matchAll(/data-i="([^"]+)"/g)) {
    if (!icons.has(m[1])) missingIcons.push(m[1]);
  }
  assert.deepEqual(missingIcons, [], `Icons used in index.html missing from IC: ${missingIcons.join(', ')}`);

  const requiredIds = [
    'bJob', 'chLoc', 'cNext', 'shutter', 'bDone', 'bList',
    'setupForm', 'setForm', 'logoPrev', 'logoPick', 'logoClr', 'fLogo',
    'bImport', 'bExportAll', 'unsentAlert', 'bInstall',
    'rSend', 'rReport', 'rZip', 'rXlsxExp', 'rXlsxImp',
    'repSheet', 'repPdf', 'repHtml', 'repPrint', 'repBody',
    'chkSheet', 'chkList', 'chkAllOk', 'chkNextRm',
    'dlg', 'dlgTitle', 'dlgMsg', 'dlgOk', 'dlgCancel',
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing required element id="${id}"`);
  }
});
