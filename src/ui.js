/* ============================================================
   UI: shell, router, modal, toast, print, files
   ============================================================ */
const NAV = [
  { grp: 'nav.main' },
  { k: 'dash', icon: 'dash' },
  { grp: 'nav.ops' },
  { k: 'sale', icon: 'cart' },
  { k: 'buy', icon: 'bag' },
  { k: 'inv', icon: 'file' },
  { k: 'items', icon: 'box' },
  { k: 'parties', icon: 'users' },
  { k: 'pay', icon: 'cash' },
  { k: 'cash', icon: 'wallet' },
  { grp: 'nav.data' },
  { k: 'reports', icon: 'chart' },
  { k: 'settings', icon: 'gear' }
];
const NAV_TITLE = { dash: 'nav.dash', sale: 'nav.sale', buy: 'buy.title_new', inv: 'nav.inv', items: 'nav.items', parties: 'nav.parties', pay: 'nav.pay', cash: 'nav.cash', reports: 'nav.reports', settings: 'nav.settings', doc: 'nav.inv' };
const PAGES = {};

function shell() {
  const lic = licState();
  const s = DB.settings;
  const u = curUser();
  const licTxt = lic.ok ? t('lic.active') + ' · ' + esc(lic.name) : licBadge(lic);
  const navItems = NAV.filter(n => n.grp || canPage(n.k));
  $('#side').innerHTML =
    '<div class="brand">' +
      '<div class="mark">' + (s.logo ? '<img src="' + s.logo + '" alt="">' : '<b style="font-size:1.15rem">' + esc((s.appName || 'E').trim().charAt(0)) + '</b>') + '</div>' +
      '<div style="min-width:0"><b>' + esc(s.appName || 'ERP') + '</b><span>' + esc(s.company || t('app.title')) + '</span></div>' +
    '</div>' +
    '<nav class="nav">' + navItems.map(n => n.grp ? '<div class="nav-lbl">' + t(n.grp) + '</div>'
      : '<a href="#/' + n.k + '" data-nav="' + n.k + '">' + icon(n.icon) + '<span>' + t(NAV_TITLE[n.k]) + '</span></a>').join('') + '</nav>' +
    '<div class="foot">' +
      (u ? '<div class="who">' + icon('users') + '<div style="min-width:0;flex:1"><b>' + esc(u.name) + '</b><span>' + esc(roleName(u.role)) + '</span></div>' +
        (s.usersOn ? '<button class="btn sm ic" data-act="logout" title="' + (LANG === 'ar' ? 'خروج' : 'Sign out') + '">' + icon('x') + '</button>' : '') + '</div>' : '') +
      '<div class="lic">' + icon(lic.ok ? 'shield' : 'clock') + '<div style="margin-top:.3rem">' + licTxt + '</div></div>' +
      '<div>v' + APP_VER + ' · ' + (LANG === 'ar' ? 'بياناتك محفوظة على جهازك' : 'Data stored on your device') + '</div>' +
    '</div>';
  renderTop();
  markNav(curKey());
}
function renderTop() {
  const k = curKey();
  const lic = licState();
  $('#top').innerHTML =
    '<button class="burger" data-act="nav-toggle" aria-label="menu">' + icon('menu') + '</button>' +
    '<div style="min-width:0;flex:1 1 160px"><h1>' + t(NAV_TITLE[k] || 'nav.dash') + '</h1>' +
      '<div class="sub">' + esc(DB.settings.company || t('app.sub')) + '</div></div>' +
    '<div class="top-actions">' +
      '<button class="chip" data-act="theme">' + icon(DB.settings.theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button class="btn pri sm" data-act="new-sale">' + icon('plus') + t('nav.sale') + '</button>' +
    '</div>';
}
function markNav(k) { $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === k)); }

function curKey() {
  const h = (location.hash || '#/dash').replace(/^#\/?/, '');
  const k = (h.split('/')[0] || 'dash');
  return PAGES[k] ? k : 'dash';
}
function render() {
  if (DB.settings.usersOn && !curUser()) { loginGate(); return; }
  let k = curKey();
  if (!canPage(k)) {
    if (!DB.settings.usersOn) { /* no users → full access */ }
    else { toast(LANG === 'ar' ? 'الصفحة دي مش ضمن صلاحيتك' : 'Not allowed for your role', 'bad'); location.hash = '#/dash'; k = 'dash'; }
  }
  const p = PAGES[k];
  const v = $('#view');
  try {
    v.innerHTML = p.html() || '';
    if (p.mount) p.mount(v);
  } catch (e) {
    v.innerHTML = '<div class="card"><h3>خطأ</h3><p class="hint">' + esc(e.message) + '</p></div>';
    console.error(e);
  }
  markNav(k); renderTop(); window.scrollTo(0, 0);
  document.body.classList.remove('nav-open');
}
function go(k) { location.hash = '#/' + k; }

/* ---------------- modal ---------------- */
let _esc = null;
function modal(o) {
  const root = $('#modal-root');
  root.innerHTML =
    '<div class="ov"><div class="dlg" role="dialog" aria-modal="true">' +
      '<div class="dlg-h"><h3>' + esc(o.title || '') + '</h3><button class="x" data-close>' + icon('x') + '</button></div>' +
      '<div class="dlg-b">' + (o.body || '') + '</div>' +
      (o.footer === null ? '' : '<div class="dlg-f">' + (o.footer || '<button class="btn" data-close>' + t('c.close') + '</button>') + '</div>') +
    '</div></div>';
  const ov = $('.ov', root);
  const close = () => { root.innerHTML = ''; _esc = null; };
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  $$('[data-close]', root).forEach(b => b.onclick = close);
  _esc = close;
  if (o.onMount) o.onMount($('.dlg', root), close);
  const f = $('input,select,textarea', root); if (f && window.matchMedia('(min-width:720px)').matches) setTimeout(() => f.focus(), 80);
  return { el: $('.dlg', root), body: $('.dlg-b', root), close };
}
function confirmBox(msg, onYes, yesLabel) {
  modal({
    title: t('c.confirm'),
    body: '<p style="font-size:var(--fs-sm)">' + esc(msg) + '</p>',
    footer: '<button class="btn" data-close>' + t('c.no') + '</button><button class="btn dang" id="cfy">' + esc(yesLabel || t('c.yes')) + '</button>',
    onMount(el, close) { $('#cfy', el).onclick = () => { close(); onYes(); }; }
  });
}
function toast(msg, type) {
  const w = $('#toasts');
  const d = document.createElement('div');
  d.className = 'toast ' + (type || '');
  d.textContent = msg;
  w.appendChild(d);
  setTimeout(() => { d.style.opacity = '0'; d.style.transition = '.3s'; setTimeout(() => d.remove(), 320); }, 2200);
}

/* ---------------- files ---------------- */
function saveFile(name, content, mime) {
  try {
    if (window.ZakaNative && ZakaNative.saveFile) { ZakaNative.saveFile(name, content); toast(LANG === 'ar' ? 'تم الحفظ: ' + name : 'Saved: ' + name, 'ok'); return; }
  } catch (e) { }
  try {
    const blob = new Blob(['\ufeff' + content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { toast('download not supported', 'bad'); }
}
function toCSV(rows) { return rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n'); }

/* ---------------- print ---------------- */
const PAPER = {
  a4: { size: 'A4', margin: '10mm', ar: 'A4', en: 'A4' },
  a5: { size: 'A5', margin: '8mm', ar: 'A5', en: 'A5' },
  thermal: { size: '80mm auto', margin: '3mm', ar: 'حراري 80مم', en: 'Thermal 80mm' }
};
const TPL = { classic: ['كلاسيكي', 'Classic'], modern: ['حديث', 'Modern'], minimal: ['مبسّط', 'Minimal'] };
const tplName = k => { const x = TPL[k] || TPL.classic; return LANG === 'en' ? x[1] : x[0]; };

function docStatus(d, T) {
  const paid = num(d.paid);
  if (paid >= T.total - 0.009) return LANG === 'ar' ? 'مدفوعة' : 'Paid';
  if (paid > 0) return LANG === 'ar' ? 'مدفوعة جزئياً' : 'Partially paid';
  return LANG === 'ar' ? 'آجلة' : 'Unpaid';
}

function docHTML(d, tpl, paper) {
  const s = DB.settings, p = getParty(d.partyId), T = docTotals(d), lic = licState();
  const brand = s.accent || '#0d7a6f';
  const cfg = PAPER[paper] || PAPER.a4;
  const thermal = paper === 'thermal';
  const fs = thermal ? 10.5 : 12;
  const cur = esc(s.currency || '');
  const logo = (s.showLogo !== false && s.logo) ? '<img src="' + s.logo + '" style="max-height:' + (thermal ? 34 : 54) + 'px;max-width:150px;max-height:' + (thermal ? 34 : 54) + 'px;object-fit:contain;display:block">' : '';
  const coName = esc(s.company || s.appName);
  const coSub = [s.address, s.phone].filter(Boolean).map(esc).join(' · ');
  const coIds = [s.taxId ? (LANG === 'ar' ? 'الرقم الضريبي: ' : 'Tax ID: ') + esc(s.taxId) : '',
                 s.regNo ? (LANG === 'ar' ? 'سجل تجاري: ' : 'CR: ') + esc(s.regNo) : ''].filter(Boolean).join(' · ');
  const st = docStatus(d, T);
  const party = p ? p : { name: d.partyName || '—' };

  const lineRows = (d.lines || []).map((l, i) => thermal
    ? '<tr><td style="padding:3px 0"><div>' + esc(l.name) + '</div><div style="opacity:.65;font-size:9.5px">' + fmtq(l.qty) + ' × ' + fmt(l.price) + '</div></td>' +
      '<td style="text-align:end;padding:3px 0;white-space:nowrap">' + fmt(num(l.qty) * num(l.price) - num(l.disc)) + '</td></tr>'
    : '<tr>' +
      '<td style="text-align:center;opacity:.65">' + (i + 1) + '</td>' +
      '<td>' + esc(l.name) + '</td>' +
      '<td style="text-align:center;white-space:nowrap">' + fmtq(l.qty) + '</td>' +
      '<td style="text-align:end;white-space:nowrap">' + fmt(l.price) + '</td>' +
      '<td style="text-align:end;white-space:nowrap">' + fmt(num(l.qty) * num(l.price) - num(l.disc)) + '</td></tr>').join('');

  const totalsRows =
    '<tr><td>' + t('c.subtotal') + '</td><td style="text-align:end">' + fmt(T.sub) + '</td></tr>' +
    (num(d.discount) ? '<tr><td>' + t('c.discount') + '</td><td style="text-align:end">-' + fmt(d.discount) + '</td></tr>' : '') +
    (T.tax ? '<tr><td>' + t('c.tax') + ' ' + fmtq(d.taxRate) + '%</td><td style="text-align:end">' + fmt(T.tax) + '</td></tr>' : '') +
    '<tr><td style="font-weight:800;font-size:' + (fs + 1) + 'px">' + t('c.total') + '</td><td style="text-align:end;font-weight:800;font-size:' + (fs + 1) + 'px">' + fmt(T.total) + ' ' + cur + '</td></tr>' +
    (num(d.paid) ? '<tr><td>' + t('c.paid') + '</td><td style="text-align:end">' + fmt(d.paid) + '</td></tr>' : '') +
    (r2(T.total - num(d.paid)) ? '<tr><td>' + t('c.due') + '</td><td style="text-align:end">' + fmt(T.total - num(d.paid)) + '</td></tr>' : '');

  const sign = s.signer ? '<div style="margin-top:' + (thermal ? 14 : 26) + 'px;display:flex;justify-content:space-between;gap:24px;font-size:' + fs + 'px">' +
    '<div style="flex:1"><div style="border-top:1px solid #999;padding-top:4px;max-width:190px">' + esc(s.signer) + '</div></div>' +
    '<div style="flex:1;text-align:end"><div style="border-top:1px solid #999;padding-top:4px;max-width:190px;margin-inline-start:auto">' + (LANG === 'ar' ? 'توقيع العميل' : 'Customer signature') + '</div></div></div>' : '';
  const terms = s.terms ? '<div style="margin-top:' + (thermal ? 8 : 12) + 'px;font-size:' + (fs - 1.5) + 'px;opacity:.8;white-space:pre-line">' + esc(s.terms) + '</div>' : '';
  const footNote = '<div style="margin-top:' + (thermal ? 8 : 14) + 'px;text-align:center;font-size:' + (fs - 2) + 'px;opacity:.7">' + esc(s.footer || '') + (lic.ok ? '' : ' · ' + t('lic.trial')) + '</div>';
  const base = 'font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#111;background:#fff;direction:' + DIR() + ';font-size:' + fs + 'px;line-height:1.55';

  let body = '';
  if (thermal) {
    body =
      '<div style="text-align:center">' + logo +
        '<div style="font-weight:800;font-size:' + (fs + 2) + 'px;margin-top:2px">' + coName + '</div>' +
        (coSub ? '<div style="font-size:' + (fs - 2) + 'px;opacity:.7">' + coSub + '</div>' : '') +
      '</div>' +
      '<div style="border-top:1px dashed #999;margin:6px 0"></div>' +
      '<div style="font-weight:800;text-align:center">' + DOC_LABEL(d.type) + '</div>' +
      '<div style="font-size:' + (fs - 1.5) + 'px">' + esc(d.no) + ' · ' + dateStr(d.date) + '</div>' +
      '<div style="font-size:' + (fs - 1.5) + 'px">' + t('c.party') + ': ' + esc(party.name) + (party.phone ? ' · ' + esc(party.phone) : '') + '</div>' +
      '<div style="border-top:1px dashed #999;margin:6px 0"></div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:' + fs + 'px">' + lineRows + '</table>' +
      '<div style="border-top:1px dashed #999;margin:6px 0"></div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:' + (fs - 0.5) + 'px">' + totalsRows + '</table>' +
      '<div style="border-top:1px dashed #999;margin:6px 0"></div>' +
      '<div style="text-align:center;font-size:' + (fs - 2) + 'px;opacity:.75">' + (LANG === 'ar' ? 'شكراً لزيارتكم · ' : 'Thank you · ') + esc(d.no) + '</div>';
  } else if (tpl === 'modern') {
    body =
      '<div style="background:' + brand + ';color:#fff;border-radius:10px;padding:14px 16px;display:flex;justify-content:space-between;gap:14px;align-items:center;flex-wrap:wrap">' +
        '<div style="display:flex;gap:10px;align-items:center">' + logo +
          '<div><div style="font-size:17px;font-weight:800">' + coName + '</div>' +
          (coSub ? '<div style="font-size:11px;opacity:.9">' + coSub + '</div>' : '') + '</div></div>' +
        '<div style="text-align:end"><div style="font-size:19px;font-weight:800">' + DOC_LABEL(d.type) + '</div>' +
          '<div style="font-size:12px;opacity:.95">' + esc(d.no) + '</div><div style="font-size:12px;opacity:.95">' + dateStr(d.date) + '</div></div>' +
      '</div>' +
      (coIds ? '<div style="font-size:11px;opacity:.7;margin-top:6px">' + coIds + '</div>' : '') +
      '<div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap">' +
        '<div style="flex:1;min-width:200px;background:#f4f6f8;border-radius:8px;padding:9px 11px"><div style="font-size:10px;opacity:.6">' + t('c.party') + '</div><div style="font-weight:700">' + esc(party.name) + '</div>' +
          (party.phone ? '<div style="font-size:11px;opacity:.75">' + esc(party.phone) + '</div>' : '') + (party.address ? '<div style="font-size:11px;opacity:.75">' + esc(party.address) + '</div>' : '') + '</div>' +
        '<div style="width:160px;background:#f4f6f8;border-radius:8px;padding:9px 11px"><div style="font-size:10px;opacity:.6">' + t('c.status') + '</div><div style="font-weight:700">' + st + '</div><div style="font-size:11px;opacity:.75">' + t('c.total') + ': ' + fmt(T.total) + ' ' + cur + '</div></div>' +
      '</div>' +
      '<table class="m-tbl" style="width:100%;border-collapse:collapse;margin-top:12px">' +
        '<thead><tr style="background:' + brand + '14;color:' + brand + '"><th style="text-align:center;padding:7px 6px;font-size:11px;border-bottom:2px solid ' + brand + '">#</th>' +
        '<th style="text-align:start;padding:7px 6px;font-size:11px;border-bottom:2px solid ' + brand + '">' + t('c.items') + '</th>' +
        '<th style="text-align:center;padding:7px 6px;font-size:11px;border-bottom:2px solid ' + brand + '">' + t('c.qty') + '</th>' +
        '<th style="text-align:end;padding:7px 6px;font-size:11px;border-bottom:2px solid ' + brand + '">' + t('c.price') + '</th>' +
        '<th style="text-align:end;padding:7px 6px;font-size:11px;border-bottom:2px solid ' + brand + '">' + t('c.total') + '</th></tr></thead>' +
        '<tbody>' + lineRows + '</tbody>' +
      '</table>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:10px">' +
        '<table style="border-collapse:collapse;min-width:230px">' + totalsRows.replace(/<td /g, '<td style="padding:4px 8px" ') + '</table></div>' +
      terms + sign + footNote;
  } else if (tpl === 'minimal') {
    body =
      '<div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start">' +
        '<div>' + logo + '<div style="font-size:17px;font-weight:700;letter-spacing:.5px;margin-top:4px">' + coName + '</div>' +
          (coSub ? '<div style="font-size:11px;opacity:.65">' + coSub + '</div>' : '') +
          (coIds ? '<div style="font-size:11px;opacity:.65">' + coIds + '</div>' : '') + '</div>' +
        '<div style="text-align:end"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.6">' + DOC_LABEL(d.type) + '</div>' +
          '<div style="font-size:15px;font-weight:700;margin-top:2px">' + esc(d.no) + '</div><div style="font-size:11px;opacity:.7">' + dateStr(d.date) + '</div></div>' +
      '</div>' +
      '<div style="height:1px;background:#111;opacity:.25;margin:12px 0"></div>' +
      '<div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">' +
        '<div><div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.55">' + t('c.party') + '</div><div style="font-weight:600">' + esc(party.name) + '</div>' +
          (party.phone ? '<div style="font-size:11px;opacity:.7">' + esc(party.phone) + '</div>' : '') + '</div>' +
        '<div style="text-align:end"><div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.55">' + t('c.status') + '</div><div>' + st + '</div></div>' +
      '</div>' +
      '<table class="n-tbl" style="width:100%;border-collapse:collapse;margin-top:16px">' +
        '<thead><tr><th style="text-align:center;padding:5px 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.55;border-bottom:1px solid #111">#</th>' +
        '<th style="text-align:start;padding:5px 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.55;border-bottom:1px solid #111">' + t('c.items') + '</th>' +
        '<th style="text-align:center;padding:5px 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.55;border-bottom:1px solid #111">' + t('c.qty') + '</th>' +
        '<th style="text-align:end;padding:5px 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.55;border-bottom:1px solid #111">' + t('c.price') + '</th>' +
        '<th style="text-align:end;padding:5px 4px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.55;border-bottom:1px solid #111">' + t('c.total') + '</th></tr></thead>' +
        '<tbody>' + lineRows + '</tbody>' +
      '</table>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:10px"><table style="border-collapse:collapse;min-width:220px">' + totalsRows.replace(/<td /g, '<td style="padding:3px 6px" ') + '</table></div>' +
      terms + sign + footNote;
  } else {
    body =
      '<div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:10px">' +
        '<div style="display:flex;gap:10px;align-items:center">' + logo +
          '<div><div style="font-size:18px;font-weight:800">' + coName + '</div>' +
          (coSub ? '<div style="font-size:11px;opacity:.75">' + coSub + '</div>' : '') +
          (coIds ? '<div style="font-size:11px;opacity:.75">' + coIds + '</div>' : '') + '</div></div>' +
        '<div style="text-align:end"><div style="font-size:16px;font-weight:800">' + DOC_LABEL(d.type) + '</div>' +
          '<div style="font-size:12px">' + esc(d.no) + '</div><div style="font-size:12px">' + dateStr(d.date) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:10px 0">' +
        '<div><div style="font-size:10px;opacity:.6">' + t('c.party') + '</div><div style="font-weight:700">' + esc(party.name) + '</div>' +
          (party.phone ? '<div style="font-size:11px;opacity:.75">' + esc(party.phone) + '</div>' : '') + (party.address ? '<div style="font-size:11px;opacity:.75">' + esc(party.address) + '</div>' : '') + '</div>' +
        '<div style="text-align:end"><div style="font-size:10px;opacity:.6">' + t('c.status') + '</div><div style="font-weight:700">' + st + '</div></div>' +
      '</div>' +
      '<table class="c-tbl" style="width:100%;border-collapse:collapse">' +
        '<thead><tr>' +
        '<th style="text-align:center;padding:7px 5px;border:1px solid #bbb;background:#f1f3f5">#</th>' +
        '<th style="text-align:start;padding:7px 5px;border:1px solid #bbb;background:#f1f3f5">' + t('c.items') + '</th>' +
        '<th style="text-align:center;padding:7px 5px;border:1px solid #bbb;background:#f1f3f5">' + t('c.qty') + '</th>' +
        '<th style="text-align:end;padding:7px 5px;border:1px solid #bbb;background:#f1f3f5">' + t('c.price') + '</th>' +
        '<th style="text-align:end;padding:7px 5px;border:1px solid #bbb;background:#f1f3f5">' + t('c.total') + '</th></tr></thead>' +
        '<tbody>' + lineRows + '</tbody>' +
        '<tfoot>' + totalsRows + '</tfoot>' +
      '</table>' +
      terms + sign + footNote;
  }

  return '<style>@page{size:' + cfg.size + ';margin:' + cfg.margin + '}' +
    '.m-tbl td{padding:6px;border-bottom:1px solid #eef0f2}.m-tot td{padding:4px 8px}' +
    '.n-tbl td{padding:6px 4px;border-bottom:1px solid #eee}.n-tot td{padding:3px 6px}' +
    '.c-tbl td,.c-tbl th{padding:6px 5px;border:1px solid #d7dade}.c-tbl tfoot td{background:#fafbfc}' +
    '</style>' +
    '<div style="' + base + (thermal ? 'max-width:72mm;margin:0 auto;' : '') + 'padding:' + (thermal ? '2mm' : '0') + '">' + body + '</div>';
}

function printHTML(html) {
  $('#print-area').innerHTML = html;
  setTimeout(() => {
    try { if (window.ZakaNative && ZakaNative.print) { ZakaNative.print(); return; } } catch (e) { }
    window.print();
  }, 80);
}

function printDoc(d) {
  const s = DB.settings;
  let tpl = s.tpl || 'classic', paper = s.paper || 'a4';
  const box = () => {
    const chips = (obj, cur, attr) => Object.keys(obj).map(k =>
      '<button class="btn sm' + (cur === k ? ' pri' : '') + '" ' + attr + '="' + k + '">' +
      (attr === 'data-pt' ? (LANG === 'en' ? obj[k].en : obj[k].ar) : tplName(k)) + '</button>').join('');
    return '<div class="row" style="margin-bottom:.6rem;flex-wrap:wrap"><span class="hint" style="min-width:64px">' + (LANG === 'ar' ? 'القالب' : 'Template') + '</span>' + chips(TPL, tpl, 'data-tp') + '</div>' +
      '<div class="row" style="margin-bottom:.8rem;flex-wrap:wrap"><span class="hint" style="min-width:64px">' + (LANG === 'ar' ? 'المقاس' : 'Paper') + '</span>' + chips(PAPER, paper, 'data-pt') + '</div>' +
      '<div style="border:1px solid var(--line2);border-radius:10px;padding:10px;background:#fff;overflow:auto;max-height:60vh" id="pvbox">' + docHTML(d, tpl, paper) + '</div>';
  };
  modal({
    title: t('c.print') + ' — ' + d.no,
    body: '<div id="pv">' + box() + '</div>',
    footer: '<button class="btn" data-close>' + t('c.close') + '</button>' +
      '<button class="btn" id="tpsave">' + icon('save') + (LANG === 'ar' ? 'حفظ كافتراضي' : 'Save as default') + '</button>' +
      '<button class="btn pri" id="prn">' + icon('print') + t('c.print') + '</button>',
    onMount(el, close) {
      const repaint = () => { $('#pv', el).innerHTML = box(); bind(); };
      const bind = () => {
        $$('[data-tp]', el).forEach(b => b.onclick = () => { tpl = b.dataset.tp; repaint(); });
        $$('[data-pt]', el).forEach(b => b.onclick = () => { paper = b.dataset.pt; repaint(); });
      };
      bind();
      $('#tpsave', el).onclick = () => { DB.settings.tpl = tpl; DB.settings.paper = paper; save(); toast(t('c.saved'), 'ok'); };
      $('#prn', el).onclick = () => { close(); printHTML(docHTML(d, tpl, paper)); };
    }
  });
}

/* ---------------- login ---------------- */
let _loginOpen = false;
function loginGate() {
  if (!DB.settings.usersOn || curUser()) return false;
  if (_loginOpen) return true;
  _loginOpen = true;
  const s = DB.settings;
  const users = (s.users || []).filter(u => !u.off);
  const ov = document.createElement('div');
  ov.className = 'login-ov';
  ov.id = 'loginov';
  document.body.appendChild(ov);
  let sel = users.length === 1 ? users[0].id : '';

  const paint = () => {
    const u = users.find(x => x.id === sel);
    ov.innerHTML =
      '<div class="login-box">' +
        '<div class="mark">' + (s.logo ? '<img src="' + s.logo + '" style="width:100%;height:100%;object-fit:contain;border-radius:16px">' : icon('shield')) + '</div>' +
        '<div><h2 style="font-size:var(--fs-xl)">' + esc(s.appName || 'ERP') + '</h2>' +
          '<p class="hint" style="margin-top:.2rem">' + esc(s.company || t('login.title')) + '</p></div>' +
        (users.length ?
          '<div class="overline">' + t('login.pick') + '</div>' +
          '<div class="u-pick">' + users.map(x =>
            '<button type="button" data-u="' + x.id + '" class="' + (x.id === sel ? 'on' : '') + '">' +
              '<span class="av">' + esc(String(x.name || '?').trim().charAt(0)) + '</span>' +
              '<span style="flex:1;min-width:0"><b>' + esc(x.name) + '</b><span>' + esc(roleName(x.role)) + '</span></span>' +
              (x.id === sel ? icon('check') : '') + '</button>').join('') + '</div>' +
          (u && u.pin ? '<div class="field"><label>' + t('set.pin') + '</label><input class="inp num" id="lg_pin" type="password" inputmode="numeric" autocomplete="off" placeholder="••••"></div>' : '') +
          '<div id="lg_err" class="hint" style="color:var(--bad);min-height:1em"></div>' +
          '<button class="btn pri" id="lg_go">' + icon('key') + t('login.enter') + '</button>'
        : '<p class="hint">' + t('login.none') + '</p><button class="btn" id="lg_off">' + (LANG === 'ar' ? 'إلغاء تفعيل تسجيل الدخول' : 'Turn sign-in off') + '</button>') +
      '</div>';

    $$('[data-u]', ov).forEach(b => b.onclick = () => { sel = b.dataset.u; paint(); const p = $('#lg_pin', ov); if (p) p.focus(); else if ($('#lg_go', ov)) $('#lg_go', ov).click(); });
    if ($('#lg_off', ov)) $('#lg_off', ov).onclick = () => { s.usersOn = false; save(); ov.remove(); _loginOpen = false; shell(); render(); };
    if ($('#lg_go', ov)) {
      const goIn = () => {
        const u2 = users.find(x => x.id === sel);
        if (!u2) return;
        if (u2.pin) {
          const v = ($('#lg_pin', ov).value || '').trim();
          if (hashPin(v) !== u2.pin) { $('#lg_err', ov).textContent = t('login.err'); $('#lg_pin', ov).value = ''; return; }
        }
        setSession(u2.id);
        ov.remove(); _loginOpen = false;
        logAct((LANG === 'ar' ? 'دخول: ' : 'sign in: ') + u2.name);
        save(); shell(); render(); gate();
      };
      $('#lg_go', ov).onclick = goIn;
      const p = $('#lg_pin', ov);
      if (p) { p.onkeydown = e => { if (e.key === 'Enter') goIn(); }; setTimeout(() => p.focus(), 120); }
    }
  };
  paint();
  return true;
}

/* ---------------- delegation ---------------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'nav-toggle') { document.body.classList.toggle('nav-open'); }
  else if (act === 'close-nav') { document.body.classList.remove('nav-open'); }
  else if (act === 'theme') { DB.settings.theme = DB.settings.theme === 'dark' ? 'light' : 'dark'; applyLook(); save(); render(); }
  else if (act === 'new-sale') { go('sale'); }
  else if (act === 'go-settings') { go('settings'); }
  else if (act === 'logout') { setSession(''); _loginOpen = false; location.reload(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && _esc) _esc(); });
window.addEventListener('hashchange', render);
