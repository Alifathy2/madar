/* ============================================================
   المزامنة السحابية بين الأجهزة — GitHub Gist
   ------------------------------------------------------------
   الفكرة: بياناتك بتتخزن في «نسخة خاصة» (secret gist) على حساب
   جيت هاب بتاعك، وكل جهاز بيدخل بالتوكن بيقرأ ويكتب نفس النسخة.
   مفيش سيرفر خاص بينا، مفيش تكلفة، والنسخة خاصة ما حدش بيشوفها.

   الإعداد (مرة واحدة): الإعدادات ← المزامنة السحابية
     • توكن GitHub (صلاحية gist بس)
     • اضغط «إنشاء مزامنة» → البرنامج بيعمل الملف ويربطه
   بعد كده: أي تعديل على أي جهاز يترفع، والأجهزة التانية بتسحب
   أحدث نسخة تلقائياً كل ٣ دقايق (أو بزرار «مزامنة الآن»).

   ⚠️ اللي بيترفع: الأصناف/الفواتير/العملاء/المدفوعات/المصروفات/الإعدادات.
      اللي مش بيترفع: التوكن نفسه، وبيانات ترخيص الجهاز (device id).
   ============================================================ */

const SYNC_FILE = 'madar-erp-data.json';
const SYNC_MS = 180000;         /* كل ٣ دقايق */
const GH_API = 'https://api.github.com';

function syncCfg() {
  const s = DB.settings;
  if (!s.sync || typeof s.sync !== 'object') {
    s.sync = { token: '', gistId: '', auto: true, last: 0, lastDir: '', url: '', err: '' };
  }
  const d = s.sync;
  if (typeof d.auto !== 'boolean') d.auto = true;
  return d;
}
function syncDeviceName() {
  const s = DB.settings;
  const base = (s.company || s.appName || 'Madar').trim();
  let plat = 'web';
  try {
    if (window.ZakaNative) plat = 'app';
    else if (/Android/i.test(navigator.userAgent)) plat = 'android';
    else if (/Windows/i.test(navigator.userAgent)) plat = 'win';
    else if (/Mac/i.test(navigator.userAgent)) plat = 'mac';
    else if (/iPhone|iPad/i.test(navigator.userAgent)) plat = 'ios';
  } catch (e) { }
  return base + ' · ' + plat;
}
function syncTouched() { return num(DB.settings.touched || DB.created || 0); }

function syncPayload() {
  const strip = JSON.parse(JSON.stringify(DB));
  delete strip.log;
  strip.settings = strip.settings || {};
  delete strip.settings.sync;       /* التوكن مبيطلعش من الجهاز */
  delete strip.settings.license;    /* ترخيص كل جهاز لوحده */
  return {
    app: 'madar-erp', ver: APP_VER, updatedAt: Date.now(),
    device: syncDeviceName(), data: strip
  };
}

async function ghFetch(path, opt) {
  opt = opt || {};
  const cfg = syncCfg();
  const tok = String(cfg.token || '').trim();
  if (!tok) throw new Error('NO_TOKEN');
  const r = await fetch(GH_API + path, {
    method: opt.method || 'GET',
    headers: Object.assign({
      'Authorization': 'Bearer ' + tok,
      'Accept': 'application/vnd.github+json'
    }, opt.body ? { 'Content-Type': 'application/json' } : {}),
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    cache: 'no-store'
  });
  if (r.status === 401) throw new Error('BAD_TOKEN');
  if (r.status === 404) throw new Error('NOT_FOUND');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const txt = await r.text();
  return txt ? JSON.parse(txt) : {};
}

async function syncCheckToken() {
  const u = await ghFetch('/user');
  return (u && (u.login || u.name)) || 'ok';
}

/* إنشاء ملف المزامنة لأول مرة */
async function syncCreate() {
  const cfg = syncCfg();
  const login = await syncCheckToken();
  const body = {
    description: 'Madar ERP — بيانات المزامنة بين الأجهزة (خاص)',
    public: false,
    files: {}
  };
  body.files[SYNC_FILE] = { content: JSON.stringify(syncPayload(), null, 1) };
  const g = await ghFetch('/gists', { method: 'POST', body });
  cfg.gistId = g.id;
  cfg.url = g.html_url || ('https://gist.github.com/' + (g.id || ''));
  cfg.last = Date.now();
  cfg.lastDir = 'push';
  cfg.err = '';
  cfg.user = login;
  save();
  return g;
}

/* رفع النسخة الحالية */
async function syncPush(force) {
  const cfg = syncCfg();
  if (!cfg.token) throw new Error('NO_TOKEN');
  if (!cfg.gistId) return { created: true, g: await syncCreate() };
  const body = { files: {} };
  body.files[SYNC_FILE] = { content: JSON.stringify(syncPayload(), null, 1) };
  const g = await ghFetch('/gists/' + cfg.gistId, { method: 'PATCH', body });
  cfg.last = Date.now();
  cfg.lastDir = 'push';
  cfg.err = '';
  cfg.url = g.html_url || cfg.url;
  save();
  return { ok: true, at: cfg.last };
}

/* سحب النسخة السحابية (بدون تطبيق) */
async function syncFetchRemote() {
  const cfg = syncCfg();
  if (!cfg.token) throw new Error('NO_TOKEN');
  if (!cfg.gistId) throw new Error('NO_GIST');
  const g = await ghFetch('/gists/' + cfg.gistId);
  const f = (g.files || {})[SYNC_FILE] || (g.files || {})[Object.keys(g.files || {})[0]];
  if (!f) throw new Error('NO_FILE');
  let txt = f.content;
  if (!txt && f.raw_url) { const rr = await fetch(f.raw_url, { cache: 'no-store' }); txt = await rr.text(); }
  const o = JSON.parse(txt);
  if (!o || !o.data) throw new Error('BAD_DATA');
  cfg.url = g.html_url || cfg.url;
  return o;
}

/* تطبيق نسخة سحابية على هذا الجهاز */
function syncApplyRemote(o) {
  const d = o.data;
  ['items', 'parties', 'invoices', 'payments', 'expenses', 'log'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  const keepSync = syncCfg();
  const keepLic = (DB.settings && DB.settings.license) || blankDB().settings.license;
  d.settings = Object.assign(blankDB().settings, d.settings || {});
  d.settings.sync = keepSync;
  d.settings.license = keepLic;
  if (!Array.isArray(d.settings.users)) d.settings.users = [];
  if (!d.ver) d.ver = 3;
  DB = d;
  const cfg = syncCfg();
  cfg.last = Date.now();
  cfg.lastDir = 'pull';
  cfg.err = '';
  save(); applyLook(); shell(); render();
  return o;
}

/* مزامنة ذكية: الأحدث يفوز */
async function syncNow(manual) {
  const cfg = syncCfg();
  if (!cfg.token) throw new Error('NO_TOKEN');
  if (!cfg.gistId) {
    await syncCreate();
    return { dir: 'push', created: true };
  }
  const remote = await syncFetchRemote();
  const rt = num(remote.updatedAt), lt = syncTouched();
  if (!manual && rt > lt + 1500) {
    syncApplyRemote(remote);
    return { dir: 'pull', at: rt, device: remote.device || '' };
  }
  if (manual && rt > lt + 1500) {
    return { dir: 'ask', at: rt, device: remote.device || '', remote };
  }
  await syncPush();
  return { dir: 'push', at: Date.now() };
}

let _syncT = null;
function syncBoot() {
  const cfg = syncCfg();
  clearInterval(_syncT);
  if (!cfg.token || !cfg.gistId || !cfg.auto) return;
  _syncT = setInterval(() => {
    syncNow(false).catch(() => { });
  }, SYNC_MS);
  setTimeout(() => { syncNow(false).catch(() => { }); }, 6000);
}
function syncMsg(e) {
  const k = String((e && e.message) || e || '');
  if (k === 'NO_TOKEN') return t('set.cloud_need_token');
  if (k === 'BAD_TOKEN') return LANG === 'ar' ? 'التوكن غير صحيح أو منتهي' : 'Invalid or expired token';
  if (k === 'NO_GIST') return LANG === 'ar' ? 'اربط المزامنة الأول (إنشاء مزامنة)' : 'Link sync first';
  if (k === 'NOT_FOUND') return LANG === 'ar' ? 'ملف المزامنة مش موجود — اعمله من جديد' : 'Sync file not found';
  return LANG === 'ar' ? 'تعذّر الاتصال — راجع النت والتوكن' : 'Connection failed — check network & token';
}
