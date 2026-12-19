/* ============================================================
   Store / licensing / persistence
   ============================================================ */
const DKEY = 'zaka_erp_db_v1';
const SNAPKEY = 'zaka_erp_snaps_v1';
const SESSKEY = 'zaka_erp_session';
const APP_VER = '1.3.0';
const TRIAL_DAYS = 30;

function blankDB() {
  return {
    ver: 3, created: Date.now(), seq: 0,
    settings: {
      appName: 'مدار ERP', company: '', phone: '', address: '', footer: 'شكراً لتعاملكم معنا',
      currency: 'ج.م', taxRate: 0, openingCash: 0, invPrefix: 'INV',
      lang: 'ar', theme: 'light', accent: '#0d7a6f', logo: '',
      tpl: 'classic', paper: 'a4', showLogo: true,
      taxId: '', regNo: '', terms: '', signer: '',
      usersOn: false, users: [],
      license: { name: '', key: '', at: 0, device_id: '', server_status: '', trial_end: '', customer: '', last_check: 0, last_ok: 0 }
    },
    upd: { last: 0, latest: '', url: '', notes: '', sha: '' },
    items: [], parties: [], invoices: [], payments: [], expenses: [], log: []
  };
}
let DB = blankDB();

function readRaw() {
  try { if (window.ZakaNative && ZakaNative.read) { const s = ZakaNative.read(); if (s && s.length > 2) return s; } } catch (e) { }
  try { return localStorage.getItem(DKEY); } catch (e) { return null; }
}
function writeRaw(s) {
  try { if (window.ZakaNative && ZakaNative.write) ZakaNative.write(s); } catch (e) { }
  try { localStorage.setItem(DKEY, s); } catch (e) { }
}
let _saveT = null;
function save() {
  try { if (DB.settings) DB.settings.touched = Date.now(); } catch (e) { }
  clearTimeout(_saveT);
  _saveT = setTimeout(() => { try { writeRaw(JSON.stringify(DB)); } catch (e) { } }, 220);
}
function loadDB() {
  const raw = readRaw();
  if (!raw) return;
  try {
    const o = JSON.parse(raw);
    const b = blankDB();
    DB = Object.assign(b, o);
    DB.settings = Object.assign(b.settings, o.settings || {});
    DB.settings.license = Object.assign({ name: '', key: '', at: 0, device_id: '', server_status: '', trial_end: '', customer: '', last_check: 0, last_ok: 0 }, (o.settings || {}).license || {});
    DB.upd = Object.assign({ last: 0, latest: '', url: '', notes: '', sha: '' }, o.upd || {});
    if (!Array.isArray(DB.settings.users)) DB.settings.users = [];
    ['items', 'parties', 'invoices', 'payments', 'expenses', 'log'].forEach(k => { if (!Array.isArray(DB[k])) DB[k] = []; });
  } catch (e) { console.warn('bad data', e); }
}
function applyLook() {
  LANG = DB.settings.lang === 'en' ? 'en' : 'ar';
  document.documentElement.lang = LANG;
  document.documentElement.dir = DIR();
  document.documentElement.dataset.theme = DB.settings.theme === 'dark' ? 'dark' : 'light';
  const a = DB.settings.accent || '#0d7a6f';
  document.documentElement.style.setProperty('--brand', a);
  document.documentElement.style.setProperty('--brand-2', shade(a, 26));
  document.documentElement.style.setProperty('--brand-soft', hexA(a, .1));
  document.title = DB.settings.appName + ' — ' + t('app.sub');
  const fav = document.getElementById('fav');
  if (fav) fav.href = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="' + a + '"/><text x="50" y="70" font-size="54" text-anchor="middle" fill="white" font-family="sans-serif" font-weight="bold">' + (DB.settings.appName || 'E').trim().charAt(0) + '</text></svg>');
}
function shade(hex, p) {
  const c = hex.replace('#', ''); const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
  let r = (n >> 16) + p, g = ((n >> 8) & 255) + p, b = (n & 255) + p;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function hexA(hex, a) { const c = hex.replace('#', ''); const n = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

/* ---------------- licensing ---------------- */
const LIC_SEED = 'ZKERP-2026-MADAR-9f4c1a';
const LIC_DEFAULT_API = 'https://madar-license-hub-7q2m.web.zaka.live/api/collections/';
const LIC_CHECK_MS = 864e5;   /* فحص السيرفر كل ٢٤ ساعة */
const LIC_GRACE_DAYS = 5;     /* سماح ٥ أيام بدون إنترنت */
const DEVID_RE = /^ZK-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/* عنوان سيرفر الترخيص — يقدر العميل يغيّره من الإعدادات ويربطه بسيرفره الخاص */
function licApi() {
  const s = String((DB.settings && DB.settings.licServer) || '').trim().replace(/\/+$/, '');
  if (!s) return LIC_DEFAULT_API;
  if (/\/api\/collections$/.test(s)) return s + '/';
  return s + '/api/collections/';
}

function fnv(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function licSign(name) {
  const n = String(name || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!n) return '';
  const a = fnv(LIC_SEED + '|' + n), b = fnv(a + '|' + n + '|' + LIC_SEED), c = fnv(b + '#ZK');
  let s = (a.toString(36) + b.toString(36) + c.toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  s = (s + 'ABCD1234').slice(0, 12);
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}

/* ---- رقم الجهاز: ZK-XXXX-XXXX ---- */
function newDeviceId() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  try {
    const c = new Uint8Array(8);
    crypto.getRandomValues(c);
    for (let i = 0; i < 8; i++) s += A[c[i] % A.length];
  } catch (e) {
    for (let i = 0; i < 8; i++) s += A[Math.floor(Math.random() * A.length)];
  }
  return 'ZK-' + s.slice(0, 4) + '-' + s.slice(4, 8);
}
function licRec() {
  const L = DB.settings.license = Object.assign({ name: '', key: '', at: 0, device_id: '', server_status: '', trial_end: '', customer: '', last_check: 0, last_ok: 0 }, DB.settings.license || {});
  if (!DEVID_RE.test(String(L.device_id || ''))) { L.device_id = newDeviceId(); save(); }
  return L;
}
function toMs(v) { if (!v) return 0; const d = new Date(String(v).replace(' ', 'T')); return isNaN(d) ? 0 : d.getTime(); }

function licState() {
  const L = DB.settings.license || {};
  const now = Date.now();
  const dev = L.device_id || '';
  /* ١) مفتاح مدى الحياة (يشتغل أوفلاين) */
  if (L.key && L.name && String(L.key).toUpperCase() === licSign(L.name))
    return { ok: true, name: L.name, at: L.at, mode: 'key', device: dev, left: null, reason: 'key' };
  /* ٢) موقوف من لوحة التحكم */
  if (L.server_status === 'blocked')
    return { ok: false, left: 0, device: dev, reason: 'blocked' };
  /* ٣) عدّى السماح بدون اتصال بالسيرفر (بيسري على المفعّل من السيرفر كمان،
        عشان تقدر تتحكم في الأجهزة اللي عند العملاء — المفتاح الأوفلاين وحده معفى) */
  const lastOk = L.last_ok || 0;
  const offDays = lastOk ? (now - lastOk) / 864e5 : 0;
  if (lastOk && offDays > LIC_GRACE_DAYS)
    return { ok: false, left: 0, device: dev, reason: 'grace' };
  /* ٤) مفعّل مدى الحياة من السيرفر */
  if (L.server_status === 'active')
    return { ok: true, name: L.customer || '', at: L.last_ok, mode: 'server', device: dev, left: null, reason: 'active' };
  /* ٥) التجربة المجانية */
  const end = toMs(L.trial_end);
  if (!end) {
    const ageDays = Math.floor((now - (DB.created || now)) / 864e5);
    const left = Math.max(0, TRIAL_DAYS - ageDays);
    return { ok: left > 0, left, device: dev, reason: 'never' };
  }
  const left = Math.max(0, Math.ceil((end - now) / 864e5));
  return { ok: end > now, left, device: dev, reason: end > now ? 'trial' : 'expired' };
}
function canWrite() { const s = licState(); return s.ok || (s.left || 0) > 0; }

/* وصف الحالة للعرض */
function licBadge(s) {
  s = s || licState();
  if (s.ok) return s.mode === 'key' ? t('lic.st_active') : t('lic.st_active');
  if (s.reason === 'blocked') return t('lic.st_blocked');
  if (s.reason === 'grace') return t('lic.st_grace');
  if (s.reason === 'expired') return t('lic.st_expired');
  if (s.reason === 'never') return t('lic.st_never');
  return t('lic.days', { d: s.left || 0 });
}
function licLastTxt() {
  const L = DB.settings.license || {};
  if (!L.last_check) return t('lic.never_checked');
  return new Date(L.last_check).toLocaleString('en-GB');
}

/* ---- المزامنة مع سيرفر الترخيص ---- */
async function licSync(force) {
  const L = licRec();
  const now = Date.now();
  if (!force && L.last_check && now - L.last_check < LIC_CHECK_MS) return { cached: true, state: licState() };
  const did = L.device_id;
  try {
    /* did= للسيرفر الذاتي (Node/PHP) · filter= لسيرفرنا السحابي (PocketBase) */
    const r = await fetch(licApi() + 'devices/records?perPage=1&did=' + encodeURIComponent(did) +
      '&filter=' + encodeURIComponent("(device_id='" + did + "')") + '&_=' + now,
      { headers: { 'Content-Type': 'application/json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    let rec = (j.items || [])[0];
    if (!rec) {
      const body = {
        device_id: did, customer: DB.settings.company || '', status: 'trial',
        trial_end: new Date(now + TRIAL_DAYS * 864e5).toISOString(),
        first_seen: new Date(now).toISOString(), app_ver: APP_VER
      };
      const rc = await fetch(licApi() + 'devices/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(body) });
      if (!rc.ok) throw new Error('HTTP ' + rc.status);
      rec = await rc.json();
    }
    L.server_status = rec.status || 'trial';
    L.trial_end = rec.trial_end || '';
    L.customer = rec.customer || '';
    L.last_check = now;
    L.last_ok = now;
    save();
    try {
      fetch(licApi() + 'beats/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify({ device_id: did, app_ver: APP_VER }) }).catch(() => { });
    } catch (e) { }
    return { ok: true, state: licState() };
  } catch (e) {
    L.last_check = now;
    save();
    return { ok: false, error: String((e && e.message) || e), state: licState() };
  }
}
let _licT = null;
function licBoot() {
  licRec();
  licSync(false).then(r => { if (r && r.state && !r.state.ok) { shell(); gate(); } });
  clearInterval(_licT);
  _licT = setInterval(() => { licSync(true).then(r => { if (r && r.state && !r.state.ok) { shell(); gate(); } }); }, LIC_CHECK_MS);
}

/* ============================================================
   التحديثات — نسخة جديدة من غير ما تتمسح أي بيانات
   ------------------------------------------------------------
   البرنامج بيقرأ ملف update.json من سيرفرك:
     { "version":"1.3.0", "url":"https://…/erp.html",
       "sha256":"…", "notes":"الجديد في النسخة" }
   لو النسخة أحدث من اللي عنده: بينزّل الملف، بيتأكد من البصمة،
   وبعدين يستبدل واجهة البرنامج بحت.
   ⚠️ بياناتك (أصناف/فواتير/عملاء/إعدادات) في مكان منفصل تمامًا
      ومش بتتلمس خالص — بتفتح زي ما هي بعد التحديث.
   ============================================================ */
const UPD_CHECK_MS = 864e5;

function updUrl() {
  const s = String((DB.settings && DB.settings.updUrl) || '').trim();
  if (s) return s;
  return licApi().replace(/\/api\/collections\/?$/, '') + '/update.json';
}
function cmpVer(a, b) {
  const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
function updState() { return DB.upd || (DB.upd = { last: 0, latest: '', url: '', notes: '', sha: '' }); }
function updAvailable() { const U = updState(); return !!U.latest && cmpVer(U.latest, APP_VER) > 0; }

async function checkUpdate(force) {
  const U = updState();
  const now = Date.now();
  if (!force && U.last && now - U.last < UPD_CHECK_MS) return { cached: true, newer: updAvailable(), latest: U.latest };

  /* ١) سيرفرنا السحابي: مجموعة updates (الملف مرفوع كسجل) */
  try {
    const r = await fetch(licApi() + 'updates/records?perPage=1&sort=-created&filter=' + encodeURIComponent('active = true') + '&t=' + now, { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      const rec = (j.items || [])[0];
      U.last = now;
      if (rec && rec.file && rec.version) {
        const base = licApi().replace(/\/api\/collections\/?$/, '');
        U.latest = String(rec.version);
        U.url = base + '/api/files/' + rec.collectionId + '/' + rec.id + '/' + rec.file;
        U.notes = String(rec.notes || '');
        U.sha = String(rec.sha256 || '');
      } else {
        /* مفيش تحديث منشور */
        U.latest = ''; U.url = ''; U.notes = ''; U.sha = '';
      }
      save();
      return { ok: true, newer: updAvailable(), latest: U.latest, notes: U.notes };
    }
    /* مش 200 = السيرفر الذاتي مش فيه مجموعة updates → نروح لملف update.json */
  } catch (e) { }

  /* ٢) سيرفرك الخاص (Node/PHP): ملف update.json */
  try {
    const base = updUrl();
    const r = await fetch(base + (base.indexOf('?') > -1 ? '&' : '?') + 't=' + now, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    U.last = now;
    U.latest = String(j.version || '');
    U.url = String(j.url || '');
    U.notes = String(j.notes || '');
    U.sha = String(j.sha256 || '');
    save();
    return { ok: true, newer: updAvailable(), latest: U.latest, notes: U.notes };
  } catch (e) {
    U.last = now; save();
    return { ok: false, error: String((e && e.message) || e) };
  }
}

async function sha256hex(txt) {
  try {
    const buf = new TextEncoder().encode(txt);
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { return ''; }
}

async function applyUpdate() {
  const U = updState();
  if (!U.url) throw new Error('لا يوجد رابط تحديث');
  /* ١) نسخة أمان من البيانات قبل أي حاجة */
  pushSnap(true);
  /* ٢) تنزيل النسخة الجديدة */
  const r = await fetch(U.url + (U.url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('تعذّر تنزيل التحديث (HTTP ' + r.status + ')');
  const html = await r.text();
  if (!html || html.length < 20000) throw new Error('ملف التحديث غير صالح');
  /* ٣) التحقق من البصمة */
  if (U.sha) {
    const got = await sha256hex(html);
    if (got && got.toLowerCase() !== String(U.sha).toLowerCase())
      throw new Error('بصمة الملف مش مطابقة — التحديث اتوقف للأمان');
  }
  /* ٤) استبدال واجهة البرنامج فقط (البيانات ملهاش دعوة) */
  const nat = window.ZakaNative || null;
  if (nat && typeof nat.writeApp === 'function') {
    const ok = nat.writeApp(html);
    if (!ok) throw new Error('تعذّر حفظ التحديث على الجهاز');
    return { ok: true, mode: 'native', needRestart: true };
  }
  /* ويب: الـService Worker بينزّل النسخة الجديدة، والبيانات في المتصفح زي ما هي */
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.update(); return { ok: true, mode: 'web', needRestart: true }; }
  }
  throw new Error('التحديث التلقائي مش متاح في الوضع ده — نزّل النسخة من الرابط');
}

function updBoot() {
  checkUpdate(false).then(r => { if (r && r.newer) updBanner(); });
}

function updBanner() {
  if (document.getElementById('updBar')) return;
  const U = updState();
  const d = document.createElement('div');
  d.id = 'updBar';
  d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:250;background:linear-gradient(135deg,#0d7a6f,#17b3a3);color:#04120f;' +
    'padding:.7rem 1rem;display:flex;gap:.7rem;align-items:center;flex-wrap:wrap;font-family:inherit;font-weight:800;font-size:.86rem;box-shadow:0 -8px 24px -12px #000';
  d.innerHTML = '<span style="flex:1;min-width:180px">🎉 فيه تحديث جديد v' + esc(U.latest) + ' — بياناتك هتفضل زي ما هي</span>' +
    '<button class="btn" id="updGo" style="background:#04120f;color:#8ff3e4;border-color:transparent">تحديث الآن</button>' +
    '<button class="btn" id="updX" style="background:transparent;color:#04120f;border-color:rgba(0,0,0,.25)">لاحقًا</button>';
  document.body.appendChild(d);
  d.querySelector('#updX').onclick = () => d.remove();
  d.querySelector('#updGo').onclick = async () => {
    const b = d.querySelector('#updGo');
    b.disabled = true; b.textContent = 'بنزّل…';
    try {
      const r = await applyUpdate();
      if (r.needRestart) {
        b.textContent = 'تمام — اقفل وافتح البرنامج';
        toast(LANG === 'ar' ? 'التحديث اتنزّل. اقفل البرنامج وافتحه تاني، وكل بياناتك زي ما هي.' : 'Update downloaded. Restart the app — your data is intact.', 'ok');
      }
    } catch (e) {
      b.disabled = false; b.textContent = 'تحديث الآن';
      toast(String(e.message || e), 'bad');
    }
  };
}

/* ---------------- users & roles ---------------- */
const ROLES = {
  admin: { ar: 'مدير النظام', en: 'Administrator', pages: ['dash', 'sale', 'buy', 'inv', 'items', 'parties', 'pay', 'cash', 'reports', 'settings'] },
  acc: { ar: 'محاسب', en: 'Accountant', pages: ['dash', 'sale', 'buy', 'inv', 'items', 'parties', 'pay', 'cash', 'reports'] },
  store: { ar: 'مسؤول مخزن', en: 'Store keeper', pages: ['dash', 'buy', 'inv', 'items', 'parties'] },
  sales: { ar: 'مبيعات', en: 'Sales', pages: ['dash', 'sale', 'inv', 'parties', 'items'] },
  view: { ar: 'مشاهدة فقط', en: 'Viewer', pages: ['dash', 'inv', 'items', 'parties', 'reports'] }
};
const roleName = r => { const x = ROLES[r] || ROLES.view; return LANG === 'en' ? x.en : x.ar; };
const hashPin = p => fnv('ZKPIN|' + String(p || '')).toString(36).toUpperCase();

function sessionUid() { try { return sessionStorage.getItem(SESSKEY) || ''; } catch (e) { return ''; } }
function setSession(id) { try { if (id) sessionStorage.setItem(SESSKEY, id); else sessionStorage.removeItem(SESSKEY); } catch (e) { } }
function curUser() {
  if (!DB.settings.usersOn) return { id: 'owner', name: DB.settings.company || DB.settings.appName || 'Owner', role: 'admin', owner: true };
  const u = (DB.settings.users || []).find(x => x.id === sessionUid());
  return u || null;
}
function myRole() { const u = curUser(); return u ? u.role : null; }
function canPage(k) { const u = curUser(); if (!u) return false; return (ROLES[u.role] || ROLES.view).pages.includes(k); }
function canEdit() { const r = myRole(); return !!r && r !== 'view'; }
function logAct(action) {
  try {
    DB.log = Array.isArray(DB.log) ? DB.log : [];
    DB.log.unshift({ at: Date.now(), by: (curUser() || {}).name || '—', act: action });
    if (DB.log.length > 200) DB.log.length = 200;
  } catch (e) { }
}
function guard() {
  if (!canEdit()) { toast(LANG === 'ar' ? 'صلاحيتك للمشاهدة فقط' : 'View-only access', 'bad'); return false; }
  if (canWrite()) return true;
  toast(LANG === 'ar' ? 'النسخة التجريبية انتهت — فعّل البرنامج من الإعدادات' : 'Trial ended — activate in Settings', 'bad');
  return false;
}

/* ---------------- local snapshots ---------------- */
function snaps() { try { return JSON.parse(localStorage.getItem(SNAPKEY) || '[]'); } catch (e) { return []; } }
function pushSnap(force) {
  try {
    const arr = snaps(), now = Date.now(), last = arr[0] ? arr[0].at : 0;
    if (!force && now - last < 12 * 3600e3) return;
    arr.unshift({ at: now, data: JSON.stringify(DB) });
    localStorage.setItem(SNAPKEY, JSON.stringify(arr.slice(0, 5)));
  } catch (e) { }
}
function restoreSnap(at) {
  const s = snaps().find(x => x.at === at); if (!s) return false;
  try {
    const o = JSON.parse(s.data);
    ['items', 'parties', 'invoices', 'payments', 'expenses', 'log'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
    const _pl = Object.assign({}, DB.settings.license || {});
    DB = Object.assign(blankDB(), o);
    DB.settings = Object.assign(blankDB().settings, o.settings || {});
    if (!Array.isArray(DB.settings.users)) DB.settings.users = [];
    /* هوية الجهاز وحالة الترخيص تفضل زي ما هي */
    DB.settings.license = Object.assign({}, DB.settings.license || {}, _pl);
    save(); return true;
  } catch (e) { return false; }
}

/* ---------------- device sync code ---------------- */
function b64enc(str) { return btoa(unescape(encodeURIComponent(str))); }
function b64dec(str) { return decodeURIComponent(escape(atob(String(str).replace(/\s+/g, '')))); }
function makeSyncCode() {
  const strip = JSON.parse(JSON.stringify(DB));
  delete strip.log;
  return 'ZKERP1:' + b64enc(JSON.stringify(strip));
}
function applySyncCode(code) {
  const raw = String(code || '').trim();
  const body = raw.startsWith('ZKERP1:') ? raw.slice(7) : raw;
  const o = JSON.parse(b64dec(body));
  if (!o || !o.settings) throw new Error('bad code');
  ['items', 'parties', 'invoices', 'payments', 'expenses'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
  return o;
}

/* ---------------- domain ---------------- */
const PARTY_LABEL = p => p && p.type === 'supplier' ? t('c.supplier') : t('c.customer');
const DOC_LABEL = ty => ({ sale: t('inv.sale'), purchase: t('inv.purchase'), sale_return: t('inv.sale_ret'), purchase_return: t('inv.purchase_ret') }[ty] || ty);
const DOC_CLASS = ty => ({ sale: 'ok', purchase: 'info', sale_return: 'warn', purchase_return: 'mut' }[ty] || 'mut');
const stockSign = ty => (ty === 'sale' || ty === 'purchase_return') ? -1 : 1;
const cashSign = ty => (ty === 'sale' || ty === 'purchase_return') ? 1 : -1;

function getItem(id) { return DB.items.find(x => x.id === id); }
function getParty(id) { return DB.parties.find(x => x.id === id); }

function docTotals(d) {
  let sub = 0, cost = 0;
  (d.lines || []).forEach(l => { sub += num(l.qty) * num(l.price) - num(l.disc); cost += num(l.qty) * num(l.cost); });
  sub = r2(sub);
  const taxable = r2(Math.max(0, sub - num(d.discount)));
  const rate = d.taxRate == null ? num(DB.settings.taxRate) : num(d.taxRate);
  const tax = r2(taxable * rate / 100);
  return { sub, taxable, tax, total: r2(taxable + tax), cost: r2(cost) };
}
function applyStock(d, dir) {
  (d.lines || []).forEach(l => {
    const it = getItem(l.itemId); if (!it) return;
    it.qty = r2(num(it.qty) + stockSign(d.type) * num(l.qty) * dir);
  });
}
function partyBalance(id) {
  const p = getParty(id); if (!p) return 0;
  let b = num(p.opening);
  DB.invoices.forEach(d => {
    if (d.partyId !== id) return;
    const t2 = d.total == null ? docTotals(d).total : d.total;
    const eff = (d.type === 'sale' || d.type === 'purchase_return') ? 1 : -1;
    b += eff * (t2 - num(d.paid));
  });
  DB.payments.forEach(x => { if (x.partyId === id) b += (x.dir === 'in' ? -1 : 1) * num(x.amount); });
  return r2(b);
}
function cashBalance() {
  let c = num(DB.settings.openingCash);
  DB.invoices.forEach(d => { c += cashSign(d.type) * num(d.paid); });
  DB.payments.forEach(x => { c += x.dir === 'in' ? num(x.amount) : -num(x.amount); });
  DB.expenses.forEach(e => { c -= num(e.amount); });
  return r2(c);
}
function receivable() { return r2(DB.parties.filter(p => p.type === 'customer').reduce((s, p) => s + Math.max(0, partyBalance(p.id)), 0)); }
function payable() { return r2(DB.parties.filter(p => p.type === 'supplier').reduce((s, p) => s + Math.max(0, -partyBalance(p.id)), 0)); }
function docNet(d) { return d.taxable == null ? docTotals(d).taxable : d.taxable; }
function nextNo(type) {
  const pre = (DB.settings.invPrefix || 'INV') + '-' + ({ sale: 'S', purchase: 'P', sale_return: 'SR', purchase_return: 'PR' }[type] || 'X');
  DB.seq = num(DB.seq) + 1;
  return pre + '-' + String(DB.seq).padStart(4, '0');
}
