/* ============================================================
   Pages: invoices (sale / purchase / list)
   ============================================================ */
let DRAFT = null, EDIT_ID = null;
function previewNo(type) {
  const pre = (DB.settings.invPrefix || 'INV') + '-' + ({ sale: 'S', purchase: 'P', sale_return: 'SR', purchase_return: 'PR' }[type] || 'X');
  return pre + '-' + String(num(DB.seq) + 1).padStart(4, '0');
}
function mkDraft(type, d) {
  if (d) return JSON.parse(JSON.stringify(d));
  return { type, partyId: '', date: todayISO(), lines: [{ itemId: '', name: '', qty: 1, price: '', cost: '', disc: 0 }], discount: 0, taxRate: num(DB.settings.taxRate), paid: 0, note: '', no: previewNo(type) };
}
function dlItems() {
  return '<datalist id="dl-items">' + DB.items.map(i => '<option value="' + esc(i.name) + '">' + esc((i.code ? i.code + ' · ' : '') + fmtq(i.qty) + ' ' + (i.unit || '') + ' · ' + fmt(i.price)) + '</option>').join('') + '</datalist>';
}
function linesHTML(d) {
  return d.lines.map((l, i) =>
    '<div class="ln" data-i="' + i + '">' +
      '<div class="field f-name"><input class="inp ln-name" list="dl-items" placeholder="' + t('c.name') + '" value="' + esc(l.name) + '"></div>' +
      '<div class="field f-qty"><input class="inp num ln-qty" inputmode="decimal" value="' + esc(l.qty) + '"></div>' +
      '<div class="field f-price"><input class="inp num ln-price" inputmode="decimal" placeholder="' + t('c.price') + '" value="' + esc(l.price) + '"></div>' +
      '<div class="field f-disc"><input class="inp num ln-disc" inputmode="decimal" value="' + esc(l.disc || 0) + '"></div>' +
      '<div class="field f-del"><button class="btn ic sm" data-del="' + i + '" title="' + t('c.delete') + '">' + icon('x') + '</button></div>' +
    '</div>').join('');
}
function totalsHTML(d) {
  const T = docTotals(d);
  return '<div class="totals">' +
    '<div class="r"><span>' + t('c.subtotal') + '</span><b>' + fmt(T.sub) + '</b></div>' +
    (num(d.discount) ? '<div class="r"><span>' + t('c.discount') + '</span><b>-' + fmt(d.discount) + '</b></div>' : '') +
    (T.tax ? '<div class="r"><span>' + t('c.tax') + '</span><b>' + fmt(T.tax) + '</b></div>' : '') +
    '<div class="r grand"><span>' + t('c.total') + '</span><b>' + fmt(T.total) + ' ' + esc(CUR()) + '</b></div>' +
    '<div class="r"><span>' + t('c.due') + '</span><b>' + fmt(Math.max(0, T.total - num(d.paid))) + '</b></div>' +
    '</div>';
}
function docPageHTML(d) {
  const isSale = d.type === 'sale' || d.type === 'sale_return';
  const parties = DB.parties.filter(p => p.type === (isSale ? 'customer' : 'supplier'));
  return '<div class="card">' +
    '<div class="card-h"><h3>' + (EDIT_ID ? t('c.edit') + ' — ' + esc(d.no) : (d.type === 'purchase' ? t('buy.title_new') : t('sale.title_new'))) + '</h3>' +
      '<div class="sp"><button class="btn sm" data-act="go-inv">' + icon('file') + t('nav.inv') + '</button></div></div>' +
    '<div class="form-grid">' +
      '<div class="field"><label>' + t(isSale ? 'c.customer' : 'c.supplier') + '</label><select class="inp" id="d-party"><option value="">— ' + t('c.none') + ' —</option>' +
        parties.map(p => '<option value="' + p.id + '"' + (p.id === d.partyId ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>' + t('c.date') + '</label><input class="inp" type="date" id="d-date" value="' + esc(d.date) + '"></div>' +
      '<div class="field"><label>' + t('inv.no') + '</label><input class="inp" id="d-no" value="' + esc(d.no) + '" readonly></div>' +
    '</div>' +
    '<div class="sep"></div>' +
    '<div class="row" style="justify-content:space-between"><div class="overline">' + t('c.items') + '</div>' +
      '<button class="btn sm" id="addline">' + icon('plus') + t('c.addline') + '</button></div>' +
    '<div class="doc-lines" id="lines">' + linesHTML(d) + '</div>' + dlItems() +
    '<div class="sep"></div>' +
    '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));align-items:start">' +
      '<div class="form-grid">' +
        '<div class="field"><label>' + t('c.discount') + '</label><input class="inp num" id="d-disc" inputmode="decimal" value="' + esc(d.discount || 0) + '"></div>' +
        '<div class="field"><label>' + t('c.tax') + ' %</label><input class="inp num" id="d-tax" inputmode="decimal" value="' + esc(d.taxRate || 0) + '"></div>' +
        '<div class="field"><label>' + t('c.paid') + '</label><input class="inp num" id="d-paid" inputmode="decimal" value="' + esc(d.paid || 0) + '"></div>' +
        '<div class="field full"><label>' + t('c.note') + '</label><input class="inp" id="d-note" value="' + esc(d.note || '') + '"></div>' +
      '</div>' +
      '<div id="totals">' + totalsHTML(d) + '</div>' +
    '</div>' +
    '<div class="row end" style="margin-top:1rem"><button class="btn" id="dclear">' + t('c.cancel') + '</button>' +
      '<button class="btn pri" id="dsave">' + icon('save') + (EDIT_ID ? t('c.save') : t('inv.save')) + '</button></div>' +
    '</div>';
}
function bindDoc(v) {
  const refresh = () => { syncDoc(v); $('#totals', v).innerHTML = totalsHTML(DRAFT); };
  $('#addline', v).onclick = () => {
    syncDoc(v);
    DRAFT.lines.push({ itemId: '', name: '', qty: 1, price: '', cost: '', disc: 0 });
    $('#lines', v).innerHTML = linesHTML(DRAFT); refresh();
    const rows = $$('#lines .ln', v); const last = rows[rows.length - 1]; if (last) $('.ln-name', last).focus();
  };
  $('#lines', v).addEventListener('input', e => {
    const row = e.target.closest('.ln'); if (!row) return;
    const i = +row.dataset.i;
    if (e.target.classList.contains('ln-name')) {
      const it = DB.items.find(x => x.name === e.target.value.trim()) || DB.items.find(x => x.code && x.code === e.target.value.trim());
      if (it) {
        DRAFT.lines[i].itemId = it.id;
        DRAFT.lines[i].cost = num(it.cost);
        const pr = $('.ln-price', row);
        if (!num(pr.value)) pr.value = it.price || 0;
        const u = $('.ln-name', row); u.style.borderColor = 'var(--ok)';
      }
    }
    refresh();
  });
  $('#lines', v).addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    syncDoc(v);
    DRAFT.lines.splice(+b.dataset.del, 1);
    if (!DRAFT.lines.length) DRAFT.lines = [{ itemId: '', name: '', qty: 1, price: '', cost: '', disc: 0 }];
    $('#lines', v).innerHTML = linesHTML(DRAFT); refresh();
  });
  ['#d-disc', '#d-tax', '#d-paid'].forEach(s => $(s, v).addEventListener('input', refresh));
  $('#dclear', v).onclick = () => { DRAFT = null; EDIT_ID = null; render(); };
  $('#dsave', v).onclick = () => saveDoc(v);
  v.querySelectorAll('[data-act="go-inv"]').forEach(b => b.onclick = () => { DRAFT = null; EDIT_ID = null; go('inv'); });
}
function syncDoc(v) {
  if (!DRAFT) return;
  DRAFT.partyId = $('#d-party', v).value;
  DRAFT.date = $('#d-date', v).value || todayISO();
  DRAFT.discount = num($('#d-disc', v).value);
  DRAFT.taxRate = num($('#d-tax', v).value);
  DRAFT.paid = num($('#d-paid', v).value);
  DRAFT.note = $('#d-note', v).value;
  DRAFT.lines = $$('#lines .ln', v).map(row => ({
    itemId: (DRAFT.lines[+row.dataset.i] || {}).itemId || '',
    name: $('.ln-name', row).value,
    qty: num($('.ln-qty', row).value),
    price: num($('.ln-price', row).value),
    cost: num((DRAFT.lines[+row.dataset.i] || {}).cost) || (getItem((DRAFT.lines[+row.dataset.i] || {}).itemId) || {}).cost || 0,
    disc: num($('.ln-disc', row).value)
  }));
}
function saveDoc(v) {
  if (!guard()) return;
  syncDoc(v);
  DRAFT.lines = DRAFT.lines.filter(l => l.name.trim() && num(l.qty) > 0);
  if (!DRAFT.lines.length) return toast(t('c.no_items'), 'bad');
  let created = 0;
  DRAFT.lines.forEach(l => {
    let it = DB.items.find(x => x.name === l.name.trim()) || DB.items.find(x => x.code && x.code === l.name.trim());
    if (!it) { it = { id: uid('it'), name: l.name.trim(), code: '', cat: '', unit: '', cost: num(l.cost), price: num(l.price), qty: 0, minQty: 0 }; DB.items.push(it); created++; }
    l.itemId = it.id; l.name = it.name;
    if (!num(l.cost)) l.cost = num(it.cost);
  });
  const T = docTotals(DRAFT);
  Object.assign(DRAFT, { sub: T.sub, taxable: T.taxable, tax: T.tax, total: T.total, cost: T.cost });
  DRAFT.partyName = (getParty(DRAFT.partyId) || {}).name || '';
  if (EDIT_ID) {
    const old = DB.invoices.find(x => x.id === EDIT_ID);
    applyStock(old, -1);
    Object.assign(old, DRAFT, { id: EDIT_ID });
    applyStock(old, 1);
  } else {
    DRAFT.id = uid('inv');
    DRAFT.no = nextNo(DRAFT.type);
    DB.invoices.push(DRAFT);
    applyStock(DRAFT, 1);
  }
  logAct((EDIT_ID ? (LANG === 'ar' ? 'تعديل ' : 'edit ') : (LANG === 'ar' ? 'حفظ ' : 'save ')) + DOC_LABEL(DRAFT.type) + ' ' + DRAFT.no + ' · ' + fmt(T.total) + ' ' + (DB.settings.currency || ''));
  save(); DRAFT = null; EDIT_ID = null;
  toast(t('c.saved') + (created ? ' · ' + created + ' ' + t('c.new') : ''), 'ok');
  go('inv');
}
PAGES.sale = {
  html() { if (!DRAFT || DRAFT.type !== 'sale') { DRAFT = mkDraft('sale'); EDIT_ID = null; } return docPageHTML(DRAFT); },
  mount(v) { bindDoc(v); }
};
PAGES.buy = {
  html() { if (!DRAFT || DRAFT.type !== 'purchase') { DRAFT = mkDraft('purchase'); EDIT_ID = null; } return docPageHTML(DRAFT); },
  mount(v) { bindDoc(v); }
};
PAGES.doc = {
  html() { if (!DRAFT) return '<div class="card">' + empty(t('c.empty'), 'file') + '</div>'; return docPageHTML(DRAFT); },
  mount(v) { bindDoc(v); }
};

/* ---------------- invoices list ---------------- */
let invF = { q: '', type: '', from: '', to: '' };
PAGES.inv = {
  html() {
    const types = [['', 'inv.all'], ['sale', 'inv.sale'], ['purchase', 'inv.purchase'], ['sale_return', 'inv.sale_ret'], ['purchase_return', 'inv.purchase_ret']];
    const list = DB.invoices.filter(d => (!invF.type || d.type === invF.type) &&
      (!invF.from || d.date >= invF.from) && (!invF.to || d.date <= invF.to) &&
      (!invF.q || ((d.no || '') + ' ' + (d.partyName || '')).toLowerCase().includes(invF.q.toLowerCase())))
      .sort((a, b) => (b.date + (b.no || '')).localeCompare(a.date + (a.no || '')));
    const tot = list.reduce((s, d) => s + docTotals(d).total, 0);
    const due = list.reduce((s, d) => s + Math.max(0, docTotals(d).total - num(d.paid)), 0);
    return '<div class="grid g-kpi">' +
        kpi('dash.inv_count', list.length, '', '', 'file', true) +
        kpi('c.total', tot, '', 'info', 'wallet') +
        kpi('c.due', due, '', due > 0 ? 'warn' : 'ok', 'clock') +
      '</div>' +
      '<div class="card"><div class="toolbar">' +
        '<div class="search">' + icon('search') + '<input class="inp" id="vq" placeholder="' + t('c.search') + '" value="' + esc(invF.q) + '"></div>' +
        '<input class="inp" type="date" id="vfrom" value="' + esc(invF.from) + '" style="max-width:158px">' +
        '<input class="inp" type="date" id="vto" value="' + esc(invF.to) + '" style="max-width:158px">' +
        '<button class="btn sm" id="vx">' + icon('x') + '</button>' +
        '<button class="btn pri" id="vnew">' + icon('plus') + t('sale.title_new') + '</button></div>' +
        '<div class="tabs" style="margin-bottom:.8rem">' + types.map(x => '<button class="' + (invF.type === x[0] ? 'on' : '') + '" data-vt="' + x[0] + '">' + t(x[1]) + '</button>').join('') + '</div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>' + t('inv.no') + '</th><th>' + t('c.date') + '</th><th>' + t('c.party') + '</th><th>' + t('c.type') + '</th>' +
        '<th class="n">' + t('c.total') + '</th><th class="n">' + t('c.paid') + '</th><th class="n">' + t('c.due') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
        list.map(d => { const T = docTotals(d); const due = r2(T.total - num(d.paid));
          return '<tr><td><b>' + esc(d.no) + '</b></td><td>' + dateStr(d.date) + '</td><td>' + esc(d.partyName || '—') + '</td>' +
            '<td><span class="pill ' + DOC_CLASS(d.type) + '">' + DOC_LABEL(d.type) + '</span></td>' +
            '<td class="n"><b>' + fmt(T.total) + '</b></td><td class="n">' + fmt(d.paid) + '</td>' +
            '<td class="n">' + (due > .009 ? '<span class="pill bad">' + fmt(due) + '</span>' : '<span class="pill ok">0</span>') + '</td>' +
            '<td><div class="t-actions"><button class="btn sm ic" data-pv="' + d.id + '" title="' + t('c.print') + '">' + icon('print') + '</button>' +
            (d.type === 'sale' || d.type === 'purchase' ? '<button class="btn sm ic" data-rv="' + d.id + '" title="' + t('c.ret') + '">' + icon('ret') + '</button>' : '') +
            '<button class="btn sm ic" data-ev="' + d.id + '" title="' + t('c.edit') + '">' + icon('edit') + '</button>' +
            '<button class="btn sm ic" data-dv="' + d.id + '" title="' + t('c.delete') + '">' + icon('trash') + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : empty(t('c.empty'), 'file')) + '</div>';
  },
  mount(v) {
    const q = $('#vq', v); let tm;
    q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { invF.q = q.value; render(); const n = $('#vq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 320); };
    $('#vfrom', v).onchange = e => { invF.from = e.target.value; render(); };
    $('#vto', v).onchange = e => { invF.to = e.target.value; render(); };
    $('#vx', v).onclick = () => { invF = { q: '', type: '', from: '', to: '' }; render(); };
    $('#vnew', v).onclick = () => go('sale');
    v.querySelectorAll('[data-vt]').forEach(b => b.onclick = () => { invF.type = b.dataset.vt; render(); });
    v.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => printDoc(DB.invoices.find(x => x.id === b.dataset.pv)));
    v.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => {
      const d = DB.invoices.find(x => x.id === b.dataset.ev);
      DRAFT = JSON.parse(JSON.stringify(d)); EDIT_ID = d.id;
      go('doc');
    });
    v.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => {
      if (!guard()) return;
      const d = DB.invoices.find(x => x.id === b.dataset.rv);
      const ty = d.type === 'sale' ? 'sale_return' : 'purchase_return';
      DRAFT = JSON.parse(JSON.stringify(d));
      DRAFT.type = ty; DRAFT.id = null; DRAFT.no = previewNo(ty); DRAFT.paid = 0; DRAFT.discount = 0;
      EDIT_ID = null;
      go('doc');
    });
    v.querySelectorAll('[data-dv]').forEach(b => b.onclick = () => {
      const d = DB.invoices.find(x => x.id === b.dataset.dv);
      confirmBox(LANG === 'ar' ? 'حذف الفاتورة ' + d.no + '؟ سيتم إرجاع الكميات للمخزون.' : 'Delete invoice ' + d.no + '? Stock will be restored.', () => {
        applyStock(d, -1); DB.invoices = DB.invoices.filter(x => x.id !== d.id); save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });
  }
};
