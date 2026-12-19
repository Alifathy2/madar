/* ============================================================
   Pages: dashboard / items / parties
   ============================================================ */
function statRange(from, to) {
  let revenue = 0, cogs = 0, taxOut = 0, taxIn = 0, count = 0, sold = 0;
  DB.invoices.forEach(d => {
    if (d.date < from || d.date > to) return;
    const T = docTotals(d); count++;
    if (d.type === 'sale') { revenue += T.taxable; cogs += T.cost; taxOut += T.tax; sold++; }
    else if (d.type === 'sale_return') { revenue -= T.taxable; cogs -= T.cost; taxOut -= T.tax; }
    else if (d.type === 'purchase') { taxIn += T.tax; }
    else if (d.type === 'purchase_return') { taxIn -= T.tax; }
  });
  const exp = DB.expenses.filter(e => e.date >= from && e.date <= to).reduce((s, e) => s + num(e.amount), 0);
  const gross = r2(revenue - cogs);
  return { revenue: r2(revenue), cogs: r2(cogs), gross, exp: r2(exp), net: r2(gross - exp), count, taxOut: r2(taxOut), taxIn: r2(taxIn), sold };
}
function lowStock() { return DB.items.filter(i => num(i.qty) <= num(i.minQty || 0)); }

/* ---------------- dashboard ---------------- */
PAGES.dash = {
  html() {
    const td = todayISO(), ms = monthStart();
    const st = statRange(ms, td), today = statRange(td, td);
    const ls = lowStock();
    const recent = DB.invoices.slice().sort((a, b) => (b.date + b.no).localeCompare(a.date + a.no)).slice(0, 6);
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); days.push(new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); }
    const vals = days.map(d => DB.invoices.filter(x => x.date === d && x.type === 'sale').reduce((s, x) => s + docTotals(x).taxable, 0));
    const max = Math.max.apply(null, vals.concat([1]));
    const W = 320, H = 120, bw = W / days.length;
    const bars = vals.map((v, i) => {
      const h = Math.round((v / max) * (H - 18));
      return '<g><rect x="' + (i * bw + bw * .18) + '" y="' + (H - 16 - h) + '" width="' + (bw * .64) + '" height="' + Math.max(2, h) + '" rx="4" fill="' + (i === 6 ? 'var(--brand)' : 'color-mix(in srgb,var(--brand) 38%,transparent)') + '"/>' +
        '<text x="' + (i * bw + bw / 2) + '" y="' + (H - 3) + '" font-size="7" text-anchor="middle" fill="var(--muted)">' + days[i].slice(8) + '/' + days[i].slice(5, 7) + '</text></g>';
    }).join('');
    return '' +
      '<div class="grid g-kpi">' +
        kpi('dash.sales_today', today.revenue, today.count + ' ' + t('nav.inv'), 'ok', 'trend') +
        kpi('dash.sales_month', st.revenue, st.sold + ' ' + t('inv.sale'), '', 'chart') +
        kpi('dash.profit_month', st.net, t('rep.gross') + ': ' + fmt(st.gross), st.net >= 0 ? 'ok' : 'bad', 'trend') +
        kpi('dash.cash', cashBalance(), '', 'info', 'wallet') +
        kpi('dash.receivable', receivable(), '', 'warn', 'up') +
        kpi('dash.payable', payable(), '', 'bad', 'down') +
        kpi('dash.lowstock', ls.length, ls.length ? ls.slice(0, 2).map(i => i.name).join(' · ') : t('items.ok'), ls.length ? 'warn' : 'ok', 'box', true) +
        kpi('dash.inv_count', DB.invoices.length, DB.items.length + ' ' + t('c.items'), '', 'file', true) +
      '</div>' +
      '<div class="grid g-2">' +
        '<div class="card"><div class="card-h"><h3>' + t('dash.chart') + '</h3><div class="sp"><b style="font-size:var(--fs-sm)">' + fmt(vals.reduce((a, b) => a + b, 0)) + ' ' + esc(CUR()) + '</b></div></div>' +
          '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block">' + bars + '</svg></div>' +
        '<div class="card"><div class="card-h"><h3>' + t('dash.low_list') + '</h3><div class="sp"><button class="btn sm" data-act="items">' + t('nav.items') + '</button></div></div>' +
          (ls.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th class="n">' + t('c.stock') + '</th><th class="n">' + t('c.min') + '</th></tr></thead><tbody>' +
            ls.slice(0, 8).map(i => '<tr><td>' + esc(i.name) + '</td><td class="n"><span class="pill bad">' + fmtq(i.qty) + '</span></td><td class="n">' + fmtq(i.minQty) + '</td></tr>').join('') +
            '</tbody></table></div>' : empty(t('items.ok'), 'check')) +
        '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('dash.recent') + '</h3><div class="sp"><button class="btn sm" data-act="inv">' + t('c.all') + '</button></div></div>' +
        (recent.length ? '<div class="tw"><table><thead><tr><th>' + t('inv.no') + '</th><th>' + t('c.date') + '</th><th>' + t('c.party') + '</th><th>' + t('c.type') + '</th><th class="n">' + t('c.total') + '</th><th class="n">' + t('c.due') + '</th></tr></thead><tbody>' +
          recent.map(d => {
            const T = docTotals(d);
            return '<tr><td><b>' + esc(d.no) + '</b></td><td>' + dateStr(d.date) + '</td><td>' + esc(d.partyName || '—') + '</td>' +
              '<td><span class="pill ' + DOC_CLASS(d.type) + '">' + DOC_LABEL(d.type) + '</span></td>' +
              '<td class="n">' + fmt(T.total) + '</td><td class="n">' + (T.total - num(d.paid) > 0.009 ? '<span class="pill bad">' + fmt(T.total - num(d.paid)) + '</span>' : '<span class="pill ok">0</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : empty(t('dash.no_inv'), 'file')) +
      '</div>';
  },
  mount(v) {
    v.querySelector('[data-act="items"]') && (v.querySelector('[data-act="items"]').onclick = () => go('items'));
    v.querySelector('[data-act="inv"]') && (v.querySelector('[data-act="inv"]').onclick = () => go('inv'));
  }
};
function kpi(label, val, note, cls, ic, count) {
  const isNum = typeof val === 'number';
  return '<div class="kpi ' + (cls || '') + '"><div class="lbl">' + icon(ic || 'dot') + t(label) + '</div>' +
    '<div class="val">' + (isNum ? (count ? String(val) : fmt(val)) : esc(val)) + (isNum && !count ? '<small>' + esc(CUR()) + '</small>' : '') + '</div>' +
    '<div class="note">' + esc(note || '') + '</div></div>';
}
function empty(msg, ic) { return '<div class="empty">' + icon(ic || 'box') + '<div>' + esc(msg) + '</div></div>'; }

/* ---------------- items ---------------- */
let itemFilter = { q: '', cat: '' };
PAGES.items = {
  html() {
    const cats = Array.from(new Set(DB.items.map(i => i.cat).filter(Boolean)));
    const list = DB.items.filter(i => (!itemFilter.cat || i.cat === itemFilter.cat) &&
      (!itemFilter.q || (i.name + ' ' + (i.code || '') + ' ' + (i.cat || '')).toLowerCase().includes(itemFilter.q.toLowerCase())));
    const val = DB.items.reduce((s, i) => s + num(i.qty) * num(i.cost), 0);
    return '<div class="grid g-kpi">' +
        kpi('items.count', DB.items.length, '', '', 'box', true) +
        kpi('items.value', val, '', 'info', 'wallet') +
        kpi('dash.lowstock', lowStock().length, '', lowStock().length ? 'warn' : 'ok', 'alert', true) +
      '</div>' +
      '<div class="card"><div class="toolbar">' +
        '<div class="search">' + icon('search') + '<input class="inp" id="iq" placeholder="' + t('c.search') + '" value="' + esc(itemFilter.q) + '"></div>' +
        '<select class="inp" id="icat" style="max-width:180px"><option value="">' + t('items.cat_all') + '</option>' +
          cats.map(c => '<option ' + (itemFilter.cat === c ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
        '<button class="btn pri" id="iadd">' + icon('plus') + t('items.add') + '</button>' +
      '</div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>' + t('c.code') + '</th><th>' + t('c.name') + '</th><th>' + t('c.category') + '</th>' +
        '<th class="n">' + t('c.stock') + '</th><th class="n">' + t('c.cost') + '</th><th class="n">' + t('c.price') + '</th><th class="n">' + t('c.value') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
        list.map(i => '<tr><td class="hint">' + esc(i.code || '—') + '</td><td><b>' + esc(i.name) + '</b></td><td>' + esc(i.cat || '—') + '</td>' +
          '<td class="n">' + (num(i.qty) <= num(i.minQty || 0) ? '<span class="pill bad">' + fmtq(i.qty) + '</span>' : '<span class="pill ok">' + fmtq(i.qty) + '</span>') + ' ' + esc(i.unit || '') + '</td>' +
          '<td class="n">' + fmt(i.cost) + '</td><td class="n">' + fmt(i.price) + '</td><td class="n">' + fmt(num(i.qty) * num(i.cost)) + '</td>' +
          '<td><div class="t-actions"><button class="btn sm ic" data-ei="' + i.id + '" title="' + t('c.edit') + '">' + icon('edit') + '</button>' +
          '<button class="btn sm ic" data-ai="' + i.id + '" title="' + t('items.adjust') + '">' + icon('box') + '</button>' +
          '<button class="btn sm ic" data-di="' + i.id + '" title="' + t('c.delete') + '">' + icon('trash') + '</button></div></td></tr>').join('') +
        '</tbody></table></div>' : empty(t('c.empty'), 'box')) +
      '</div>';
  },
  mount(v) {
    const q = $('#iq', v), cat = $('#icat', v);
    let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { itemFilter.q = q.value; render(); const n = $('#iq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 320); };
    cat.onchange = () => { itemFilter.cat = cat.value; render(); };
    $('#iadd', v).onclick = () => itemForm();
    v.querySelectorAll('[data-ei]').forEach(b => b.onclick = () => itemForm(b.dataset.ei));
    v.querySelectorAll('[data-ai]').forEach(b => b.onclick = () => adjustForm(b.dataset.ai));
    v.querySelectorAll('[data-di]').forEach(b => b.onclick = () => {
      const it = getItem(b.dataset.di);
      const used = DB.invoices.some(d => (d.lines || []).some(l => l.itemId === it.id));
      confirmBox((LANG === 'ar' ? 'حذف الصنف "' + it.name + '"؟' : 'Delete "' + it.name + '" ?') + (used ? (LANG === 'ar' ? ' (مستخدم في فواتير)' : ' (used in invoices)') : ''), () => {
        DB.items = DB.items.filter(x => x.id !== it.id); save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });
  }
};
function itemForm(id) {
  const it = id ? getItem(id) : { name: '', code: '', cat: '', unit: '', cost: '', price: '', qty: 0, minQty: 0, note: '' };
  modal({
    title: id ? t('c.edit') + ' — ' + it.name : t('items.add'),
    body: '<div class="form-grid">' +
      f('name', 'c.name', it.name, 'text', 'full') +
      f('code', 'c.code', it.code) + f('cat', 'c.category', it.cat) +
      f('unit', 'c.unit', it.unit) + f('minQty', 'c.min', it.minQty, 'number') +
      f('cost', 'c.cost', it.cost, 'number') + f('price', 'c.price', it.price, 'number') +
      (id ? '' : f('qty', 'c.stock', it.qty, 'number')) +
      '<div class="field full"><label>' + t('c.note') + '</label><textarea class="inp" id="f_note">' + esc(it.note || '') + '</textarea></div>' +
      '</div>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + icon('save') + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => {
        const name = $('#f_name', el).value.trim();
        if (!name) return toast(t('c.required'), 'bad');
        if (!guard()) return;
        const o = {
          id: id || uid('it'), name, code: $('#f_code', el).value.trim(), cat: $('#f_cat', el).value.trim(),
          unit: $('#f_unit', el).value.trim(), cost: num($('#f_cost', el).value), price: num($('#f_price', el).value),
          minQty: num($('#f_minQty', el).value), note: $('#f_note', el).value.trim()
        };
        if (id) { Object.assign(it, o); }
        else { o.qty = num($('#f_qty', el).value); DB.items.push(o); }
        logAct((id ? t('c.edit') : t('items.add')) + ' · ' + name);
        save(); close(); render(); toast(t('c.saved'), 'ok');
      };
    }
  });
}
function f(id, label, val, type, cls) {
  return '<div class="field ' + (cls || '') + '"><label>' + t(label) + '</label><input class="inp ' + (type === 'number' ? 'num' : '') + '" id="f_' + id + '" type="' + (type || 'text') + '" ' + (type === 'number' ? 'step="any" inputmode="decimal"' : '') + ' value="' + esc(val == null ? '' : val) + '"></div>';
}
function adjustForm(id) {
  const it = getItem(id);
  modal({
    title: t('items.adjust') + ' — ' + it.name,
    body: '<p class="hint">' + t('c.stock') + ': <b>' + fmtq(it.qty) + '</b></p>' +
      '<div class="form-grid">' + f('newq', 'c.qty', it.qty, 'number') + '</div>' +
      '<p class="hint">' + (LANG === 'ar' ? 'اكتب الكمية الفعلية الموجودة في المخزن الآن.' : 'Enter the real quantity on hand.') + '</p>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => { it.qty = num($('#f_newq', el).value); save(); close(); render(); toast(t('c.saved'), 'ok'); };
    }
  });
}

/* ---------------- parties ---------------- */
let pFilter = { q: '', type: '' };
PAGES.parties = {
  html() {
    const list = DB.parties.filter(p => (!pFilter.type || p.type === pFilter.type) &&
      (!pFilter.q || (p.name + ' ' + (p.phone || '')).toLowerCase().includes(pFilter.q.toLowerCase())));
    const cust = DB.parties.filter(p => p.type === 'customer').length, sup = DB.parties.length - cust;
    return '<div class="grid g-kpi">' +
        kpi('dash.receivable', receivable(), '', 'warn', 'up') +
        kpi('dash.payable', payable(), '', 'bad', 'down') +
        kpi('c.customer', cust, '', 'ok', 'users', true) +
        kpi('c.supplier', sup, '', 'info', 'bag', true) +
      '</div>' +
      '<div class="card"><div class="toolbar">' +
        '<div class="search">' + icon('search') + '<input class="inp" id="pq" placeholder="' + t('c.search') + '" value="' + esc(pFilter.q) + '"></div>' +
        '<div class="tabs"><button class="' + (!pFilter.type ? 'on' : '') + '" data-pt="">' + t('c.all') + '</button>' +
          '<button class="' + (pFilter.type === 'customer' ? 'on' : '') + '" data-pt="customer">' + t('c.customer') + '</button>' +
          '<button class="' + (pFilter.type === 'supplier' ? 'on' : '') + '" data-pt="supplier">' + t('c.supplier') + '</button></div>' +
        '<button class="btn pri" id="padd">' + icon('plus') + t('parties.add') + '</button></div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th>' + t('c.type') + '</th><th>' + t('c.phone') + '</th><th class="n">' + t('c.balance') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
        list.map(p => {
          const b = partyBalance(p.id);
          return '<tr><td><b>' + esc(p.name) + '</b><div class="hint">' + esc(p.address || '') + '</div></td>' +
            '<td><span class="pill ' + (p.type === 'supplier' ? 'info' : 'mut') + '">' + PARTY_LABEL(p) + '</span></td>' +
            '<td>' + esc(p.phone || '—') + '</td>' +
            '<td class="n">' + (Math.abs(b) < .005 ? '<span class="pill mut">0</span>' : '<span class="pill ' + (b > 0 ? 'warn' : 'ok') + '">' + fmt(Math.abs(b)) + ' ' + (b > 0 ? t('parties.owes') : t('parties.we_owe')) + '</span>') + '</td>' +
            '<td><div class="t-actions"><button class="btn sm ic" data-st="' + p.id + '" title="' + t('parties.statement') + '">' + icon('file') + '</button>' +
            '<button class="btn sm ic" data-ep="' + p.id + '" title="' + t('c.edit') + '">' + icon('edit') + '</button>' +
            '<button class="btn sm ic" data-dp="' + p.id + '" title="' + t('c.delete') + '">' + icon('trash') + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : empty(t('c.empty'), 'users')) + '</div>';
  },
  mount(v) {
    const q = $('#pq', v);
    let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { pFilter.q = q.value; render(); const n = $('#pq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 320); };
    v.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { pFilter.type = b.dataset.pt; render(); });
    $('#padd', v).onclick = () => partyForm();
    v.querySelectorAll('[data-ep]').forEach(b => b.onclick = () => partyForm(b.dataset.ep));
    v.querySelectorAll('[data-st]').forEach(b => b.onclick = () => statement(b.dataset.st));
    v.querySelectorAll('[data-dp]').forEach(b => b.onclick = () => {
      const p = getParty(b.dataset.dp);
      confirmBox(LANG === 'ar' ? 'حذف "' + p.name + '"؟' : 'Delete "' + p.name + '" ?', () => {
        DB.parties = DB.parties.filter(x => x.id !== p.id); save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });
  }
};
function partyForm(id) {
  const p = id ? getParty(id) : { name: '', type: pFilter.type || 'customer', phone: '', address: '', opening: 0, note: '' };
  modal({
    title: id ? t('c.edit') + ' — ' + p.name : t('parties.add'),
    body: '<div class="form-grid">' +
      f('pname', 'c.name', p.name, 'text', 'full') +
      '<div class="field"><label>' + t('c.type') + '</label><select class="inp" id="f_ptype"><option value="customer"' + (p.type === 'customer' ? ' selected' : '') + '>' + t('c.customer') + '</option><option value="supplier"' + (p.type === 'supplier' ? ' selected' : '') + '>' + t('c.supplier') + '</option></select></div>' +
      f('pphone', 'c.phone', p.phone) + f('popening', 'parties.opening', p.opening, 'number') +
      f('paddr', 'c.address', p.address, 'text', 'full') +
      '<div class="field full"><label>' + t('c.note') + '</label><textarea class="inp" id="f_pnote">' + esc(p.note || '') + '</textarea></div></div>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + icon('save') + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => {
        const name = $('#f_pname', el).value.trim();
        if (!name) return toast(t('c.required'), 'bad');
        if (!guard()) return;
        const o = { id: id || uid('pt'), name, type: $('#f_ptype', el).value, phone: $('#f_pphone', el).value.trim(), opening: num($('#f_popening', el).value), address: $('#f_paddr', el).value.trim(), note: $('#f_pnote', el).value.trim() };
        if (id) Object.assign(p, o); else DB.parties.push(o);
        save(); close(); render(); toast(t('c.saved'), 'ok');
      };
    }
  });
}
function statement(id) {
  const p = getParty(id);
  const rows = [];
  DB.invoices.forEach(d => {
    if (d.partyId !== id) return;
    const T = docTotals(d); const eff = (d.type === 'sale' || d.type === 'purchase_return') ? 1 : -1;
    rows.push({ date: d.date, ref: d.no, lbl: DOC_LABEL(d.type), debit: eff > 0 ? T.total : 0, credit: eff < 0 ? T.total : 0, paid: num(d.paid) });
  });
  DB.payments.forEach(x => { if (x.partyId === id) rows.push({ date: x.date, ref: x.ref || '—', lbl: x.dir === 'in' ? t('pay.in') : t('pay.out'), debit: x.dir === 'out' ? num(x.amount) : 0, credit: x.dir === 'in' ? num(x.amount) : 0, paid: 0 }); });
  rows.sort((a, b) => (a.date + a.ref).localeCompare(b.date + b.ref));
  let run = num(p.opening);
  const body = rows.map(r => { run += r.debit - r.credit; return '<tr><td>' + dateStr(r.date) + '</td><td>' + esc(r.ref) + '</td><td>' + esc(r.lbl) + '</td><td class="n">' + (r.debit ? fmt(r.debit) : '—') + '</td><td class="n">' + (r.credit ? fmt(r.credit) : '—') + '</td><td class="n"><b>' + fmt(run) + '</b></td></tr>'; }).join('');
  const html = '<div class="doc-print"><div class="ph"><div><div class="co">' + esc(DB.settings.company || DB.settings.appName) + '</div><div class="hint">' + t('parties.statement') + '</div></div>' +
    '<div class="meta"><b>' + esc(p.name) + '</b><div>' + esc(p.phone || '') + '</div><div>' + dateStr(todayISO()) + '</div></div></div>' +
    '<table><thead><tr><th>' + t('c.date') + '</th><th>' + t('c.ref') + '</th><th>' + t('c.type') + '</th><th class="n">' + t('c.in') + '</th><th class="n">' + t('c.out') + '</th><th class="n">' + t('c.balance') + '</th></tr></thead><tbody>' +
    (num(p.opening) ? '<tr><td>—</td><td>—</td><td>' + t('parties.opening') + '</td><td class="n">' + (num(p.opening) > 0 ? fmt(p.opening) : '—') + '</td><td class="n">' + (num(p.opening) < 0 ? fmt(-p.opening) : '—') + '</td><td class="n"><b>' + fmt(p.opening) + '</b></td></tr>' : '') +
    body + '</tbody></table>' +
    '<p style="margin-top:.8rem;text-align:end;font-size:var(--fs-h)"><b>' + t('c.balance') + ': ' + fmt(run) + ' ' + esc(CUR()) + '</b></p></div>';
  modal({
    title: t('parties.statement') + ' — ' + p.name,
    body: html,
    footer: '<button class="btn" data-close>' + t('c.close') + '</button><button class="btn pri" id="pr">' + icon('print') + t('c.print') + '</button>',
    onMount(el, close) { $('#pr', el).onclick = () => { close(); printHTML(html); }; }
  });
}
