#!/usr/bin/env node
/* ============================================================
   سيرفر ترخيص مَدار ERP  —  نسخة Node.js (بدون أي مكتبات خارجية)
   ------------------------------------------------------------
   التشغيل:   node server.js
   المنفذ:    PORT (افتراضي 8080)
   البيانات:  data/db.json  (ملف JSON، اتعمله نسخة احتياطية تلقائية)
   المفتاح:   ADMIN_KEY (غيّره قبل النشر!)
   ============================================================ */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* ---------------- الإعدادات ---------------- */
const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_KEY = process.env.ADMIN_KEY || 'MADAR-LIC-2026-9f3b7c1d';
const TRIAL_DAYS = Math.max(1, parseInt(process.env.TRIAL_DAYS || '30', 10));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = process.env.PUBLIC_DIR || path.join(__dirname, '..', 'public');
const DEV_RE = /^ZK-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const MAX_BEATS = 5000;

if (ADMIN_KEY === 'MADAR-LIC-2026-9f3b7c1d') {
  console.warn('\n⚠️  تحذير: المفتاح الافتراضي مستخدم — غيّره قبل النشر عبر ADMIN_KEY\n');
}

/* ---------------- التخزين ---------------- */
function ensureDir(p) { try { fs.mkdirSync(p, { recursive: true }); } catch (e) { } }
function blank() { return { devices: [], beats: [] }; }

let DB = blank();
function load() {
  ensureDir(DATA_DIR);
  try {
    if (fs.existsSync(DB_FILE)) {
      const o = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      DB.devices = Array.isArray(o.devices) ? o.devices : [];
      DB.beats = Array.isArray(o.beats) ? o.beats : [];
    }
  } catch (e) {
    console.error('⚠️  تعذّر قراءة ملف البيانات، هبدأ بملف جديد:', e.message);
    try { fs.copyFileSync(DB_FILE, DB_FILE + '.broken-' + Date.now()); } catch (_) { }
  }
}
let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      const tmp = DB_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(DB, null, 2));
      fs.renameSync(tmp, DB_FILE);
    } catch (e) { console.error('save error', e.message); }
  }, 80);
}

/* ---------------- أدوات ---------------- */
const nowISO = () => new Date().toISOString();
const addDays = (d) => new Date(Date.now() + d * 864e5).toISOString();
const uid = () => crypto.randomBytes(12).toString('hex');
const str = (v, n) => String(v == null ? '' : v).slice(0, n || 500).trim();

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Key');
  res.setHeader('Access-Control-Max-Age', '86400');
}
function json(res, code, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(b), 'Cache-Control': 'no-store' });
  res.end(b);
}
function readBody(req) {
  return new Promise((resolve) => {
    let d = '';
    let n = 0;
    req.on('data', c => { n += c.length; if (n > 256 * 1024) { req.destroy(); resolve(null); return; } d += c; });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
function readRaw(req, limit) {
  return new Promise((resolve) => {
    let chunks = [], n = 0;
    req.on('data', c => { n += c.length; if (n > (limit || 40 * 1024 * 1024)) { req.destroy(); resolve(null); return; } chunks.push(c); });
    req.on('end', () => resolve(chunks.length ? Buffer.concat(chunks).toString('utf8') : ''));
    req.on('error', () => resolve(null));
  });
}
const isAdmin = (req, u, body) => {
  const k = (u.searchParams.get('key') || (body && body.__key) || req.headers['x-admin-key'] || '').toString();
  return !!k && k === ADMIN_KEY;
};
const sortBy = (arr, field, dir) => {
  const d = dir === '-' || (dir || '').startsWith('-') ? -1 : 1;
  const f = String(dir || '').replace(/^-/, '') || 'created';
  return arr.slice().sort((a, b) => (a[f] > b[f] ? 1 : a[f] < b[f] ? -1 : 0) * d);
};
function pageOf(res, url, items) {
  const perPage = Math.min(500, Math.max(1, parseInt(url.searchParams.get('perPage') || '30', 10)));
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
  const sort = url.searchParams.get('sort') || '-updated';
  const sorted = sortBy(items, sort.replace(/^-/, ''), sort);
  const slice = sorted.slice((page - 1) * perPage, page * perPage);
  return json(res, 200, { page, perPage, totalItems: sorted.length, totalPages: Math.ceil(sorted.length / perPage) || 0, items: slice });
}

/* ---------------- الـ API ---------------- */
async function handleApi(req, res, url) {
  const p = url.pathname.replace(/^\/api\/collections\/?/, '');

  /* health */
  if (url.pathname === '/api/health') return json(res, 200, { ok: true, time: nowISO(), devices: DB.devices.length });

  /* ---- نشر تحديث جديد للبرنامج ---- */
  if (url.pathname === '/api/publish') {
    if (!isAdmin(req, url, null)) return json(res, 403, { message: 'مفتاح الإدارة مطلوب' });
    if (req.method !== 'POST') return json(res, 405, { message: 'method not allowed' });
    const version = str(url.searchParams.get('version'), 20);
    const notes = String(url.searchParams.get('notes') || '').slice(0, 2000);
    if (!/^\d+\.\d+\.\d+$/.test(version)) return json(res, 400, { message: 'رقم النسخة لازم يكون شكله 1.2.3' });
    const raw = await readRaw(req);
    if (!raw || raw.length < 20000) return json(res, 400, { message: 'ملف البرنامج غير صالح أو صغير جدًا' });
    ensureDir(PUBLIC_DIR);
    fs.writeFileSync(path.join(PUBLIC_DIR, 'erp.html'), raw, 'utf8');
    const sha = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const base = (process.env.PUBLIC_URL || (proto + '://' + host)).replace(/\/+$/, '');
    const manifest = { version, sha256: sha, url: base + '/erp.html', notes, published: nowISO(), size: Buffer.byteLength(raw) };
    fs.writeFileSync(path.join(PUBLIC_DIR, 'update.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return json(res, 200, manifest);
  }

  /* جسم الطلب لبقية المسارات (بعد مسار النشر اللي بياخده خام) */
  const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : null;

  /* ---- devices ---- */
  if (p === 'devices/records' || p === 'devices/records/') {
    if (req.method === 'GET') {
      if (isAdmin(req, url, body)) return pageOf(res, url, DB.devices);
      const did = str(url.searchParams.get('did'), 40).toUpperCase();
      if (!did) return json(res, 400, { message: 'did مطلوب' });
      const rec = DB.devices.find(d => d.device_id === did);
      return pageOf(res, url, rec ? [rec] : []);
    }
    if (req.method === 'POST') {
      if (!body) return json(res, 400, { message: 'بيانات غير صحيحة' });
      const did = str(body.device_id, 40).toUpperCase();
      if (!DEV_RE.test(did)) return json(res, 400, { message: 'device_id شكله ZK-XXXX-XXXX' });
      const admin = isAdmin(req, url, null);
      let rec = DB.devices.find(d => d.device_id === did);
      if (rec) {
        /* موجود مسبقاً — نرجّعه زي ما هو (لو العميل هو اللي بيسأل) */
        if (!admin) { rec.app_ver = str(body.app_ver, 20) || rec.app_ver; rec.updated = nowISO(); save(); }
        return json(res, 200, rec);
      }
      rec = {
        id: uid(),
        device_id: did,
        customer: admin ? str(body.customer, 200) : str(body.customer, 200),
        phone: admin ? str(body.phone, 50) : '',
        note: admin ? str(body.note, 500) : '',
        status: admin && ['trial', 'active', 'blocked'].includes(body.status) ? body.status : 'trial',
        trial_end: admin && body.trial_end ? new Date(body.trial_end).toISOString() : addDays(TRIAL_DAYS),
        first_seen: nowISO(),
        app_ver: str(body.app_ver, 20),
        created: nowISO(),
        updated: nowISO()
      };
      DB.devices.push(rec); save();
      return json(res, 200, rec);
    }
    return json(res, 405, { message: 'method not allowed' });
  }

  const mDev = p.match(/^devices\/records\/([A-Za-z0-9_\-]+)$/);
  if (mDev) {
    const id = mDev[1];
    const i = DB.devices.findIndex(d => d.id === id || d.device_id === id);
    if (i < 0) return json(res, 404, { message: 'الجهاز غير موجود' });
    if (!isAdmin(req, url, body)) return json(res, 403, { message: 'مفتاح الإدارة مطلوب' });
    if (req.method === 'GET') return json(res, 200, DB.devices[i]);
    if (req.method === 'PATCH' || req.method === 'PUT') {
      if (!body) return json(res, 400, { message: 'بيانات غير صحيحة' });
      const d = DB.devices[i];
      if (body.customer != null) d.customer = str(body.customer, 200);
      if (body.phone != null) d.phone = str(body.phone, 50);
      if (body.note != null) d.note = str(body.note, 500);
      if (body.status != null && ['trial', 'active', 'blocked'].includes(body.status)) d.status = body.status;
      if (body.trial_end != null && body.trial_end !== '') {
        const t = new Date(body.trial_end);
        if (!isNaN(t)) d.trial_end = t.toISOString();
      }
      if (body.app_ver != null) d.app_ver = str(body.app_ver, 20);
      d.updated = nowISO(); save();
      return json(res, 200, d);
    }
    if (req.method === 'DELETE') { DB.devices.splice(i, 1); save(); return json(res, 200, { ok: true }); }
    return json(res, 405, { message: 'method not allowed' });
  }

  /* ---- beats (نبضات الأجهزة) ---- */
  if (p === 'beats/records' || p === 'beats/records/') {
    if (req.method === 'GET') {
      if (!isAdmin(req, url, body)) return json(res, 403, { message: 'مفتاح الإدارة مطلوب' });
      return pageOf(res, url, DB.beats);
    }
    if (req.method === 'POST') {
      if (!body) return json(res, 400, { message: 'بيانات غير صحيحة' });
      const did = str(body.device_id, 40).toUpperCase();
      if (!DEV_RE.test(did)) return json(res, 400, { message: 'device_id غير صحيح' });
      const rec = { id: uid(), device_id: did, app_ver: str(body.app_ver, 20), created: nowISO(), updated: nowISO() };
      DB.beats.unshift(rec);
      if (DB.beats.length > MAX_BEATS) DB.beats.length = MAX_BEATS;
      save();
      return json(res, 200, rec);
    }
    return json(res, 405, { message: 'method not allowed' });
  }

  return json(res, 404, { message: 'not found' });
}

/* ---------------- الملفات الثابتة ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(path.normalize(PUBLIC_DIR))) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) {
      /* أي مسار تاني → لوحة التحكم */
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, b2) => {
        if (e2) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(b2);
      });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

/* ---------------- الخادم ---------------- */
const server = http.createServer(async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let url;
  try { url = new URL(req.url, 'http://' + (req.headers.host || 'localhost')); }
  catch (e) { res.writeHead(400); return res.end('bad request'); }

  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    console.error('server error', e);
    return json(res, 500, { message: 'server error' });
  }
});

load();
ensureDir(PUBLIC_DIR);
server.listen(PORT, HOST, () => {
  console.log('\n✅ سيرفر الترخيص شغّال');
  console.log('   العنوان : http://' + HOST + ':' + PORT);
  console.log('   لوحة   : http://' + HOST + ':' + PORT + '/');
  console.log('   API    : http://' + HOST + ':' + PORT + '/api/collections/');
  console.log('   البيانات: ' + DB_FILE);
  console.log('   التجربة : ' + TRIAL_DAYS + ' يوم\n');
});
process.on('SIGTERM', () => { try { fs.writeFileSync(DB_FILE, JSON.stringify(DB, null, 2)); } catch (e) { } process.exit(0); });
