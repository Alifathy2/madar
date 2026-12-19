/* ============================================================
   Pages: payments / cash & expenses
   ============================================================ */
PAGES.pay = {
  html() {
    const list = DB.payments.slice().sort((a, b) => (b.date).localeCompare(a.date));
    const tin = DB.payments.filter(p => p.dir === 'in').reduce((s, p) => s + num(p.amount), 0);
    const tout = DB.payments.filter(p => p.dir === 'out').reduce((s, p) => s + num(p.amount), 0);
    return '<div class="grid g-kpi">' +
        kpi('cash.inflow', tin, '', 'ok', 'down') +
        kpi('cash.outflow', tout, '', 'bad', 'up') +
        kpi('cash.balance', cashBalance(), '', 'info', 'wallet') +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('pay.title') + '</h3><div class="sp">' +
        '<button class="btn" id="pin">' + icon('down') + t('pay.in') + '</button>' +
        '<button class="btn" id="pout">' + icon('up') + t('pay.out') + '</button></div></div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>' + t('c.date') + '</th><th>' + t('c.type') + '</th><th>' + t('c.party') + '</th>' +
        '<th class="n">' + t('c.amount') + '</th><th>' + t('c.method') + '</th><th>' + t('c.ref') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
        list.map(p => '<tr><td>' + dateStr(p.date) + '</td>' +
          '<td><span class="pill ' + (p.dir === 'in' ? 'ok' : 'bad') + '">' + (p.dir === 'in' ? t('pay.in') : t('pay.out')) + '</span></td>' +
          '<td>' + esc(p.partyName || '—') + '</td><td class="n"><b>' + fmt(p.amount) + '</b></td>' +
          '<td>' + esc(p.method || '—') + '</td><td class="hint">' + esc(p.ref || '—') + '</td>' +
          '<td><div class="t-actions"><button class="btn sm ic" data-dpay="' + p.id + '">' + icon('trash') + '</button></div></td></tr>').join('') +
        '</tbody></table></div>' : empty(t('c.empty'), 'cash')) + '</div>';
  },
  mount(v) {
    $('#pin', v).onclick = () => payForm('in');
    $('#pout', v).onclick = () => payForm('out');
    v.querySelectorAll('[data-dpay]').forEach(b => b.onclick = () => {
      confirmBox(LANG === 'ar' ? 'حذف السند؟' : 'Delete voucher?', () => {
        DB.payments = DB.payments.filter(x => x.id !== b.dataset.dpay); save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });
  }
};
function payForm(dir) {
  if (!guard()) return;
  const opts = DB.parties.map(p => '<option value="' + p.id + '">' + esc(p.name) + ' — ' + PARTY_LABEL(p) + '</option>').join('');
  modal({
    title: dir === 'in' ? t('pay.in') : t('pay.out'),
    body: '<div class="form-grid">' +
      '<div class="field"><label>' + t('c.party') + '</label><select class="inp" id="f_pp"><option value="">— ' + t('c.none') + ' —</option>' + opts + '</select></div>' +
      f('pamt', 'c.amount', '', 'number') + f('pdate', 'c.date', todayISO(), 'date') +
      '<div class="field"><label>' + t('c.method') + '</label><select class="inp" id="f_pm"><option>' + (LANG === 'ar' ? 'نقدي' : 'Cash') + '</option><option>' + (LANG === 'ar' ? 'تحويل بنكي' : 'Bank') + '</option><option>' + (LANG === 'ar' ? 'محفظة إلكترونية' : 'Wallet') + '</option><option>' + (LANG === 'ar' ? 'شيك' : 'Cheque') + '</option></select></div>' +
      f('pref', 'c.ref', '') + '<div class="field full"><label>' + t('c.note') + '</label><input class="inp" id="f_pnote2"></div>' +
    '</div>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + icon('save') + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => {
        const amt = num($('#f_pamt', el).value);
        if (amt <= 0) return toast(t('c.required'), 'bad');
        const pid = $('#f_pp', el).value;
        DB.payments.push({ id: uid('py'), dir, partyId: pid, partyName: (getParty(pid) || {}).name || '', amount: amt, date: $('#f_pdate', el).value || todayISO(), method: $('#f_pm', el).value, ref: $('#f_pref', el).value.trim(), note: $('#f_pnote2', el).value.trim() });
        logAct((dir === 'in' ? t('pay.in') : t('pay.out')) + ' · ' + fmt(amt) + ' ' + (DB.settings.currency || ''));
        save(); close(); render(); toast(t('c.saved'), 'ok');
      };
    }
  });
}

/* ---------------- cash & expenses ---------------- */
function cashLedger() {
  const rows = [];
  DB.invoices.forEach(d => { const v = cashSign(d.type) * num(d.paid); if (Math.abs(v) > .001) rows.push({ date: d.date, ref: d.no, lbl: DOC_LABEL(d.type) + ' · ' + (d.partyName || ''), val: v }); });
  DB.payments.forEach(x => rows.push({ date: x.date, ref: x.ref || '—', lbl: (x.dir === 'in' ? t('pay.in') : t('pay.out')) + ' · ' + (x.partyName || ''), val: x.dir === 'in' ? num(x.amount) : -num(x.amount) }));
  DB.expenses.forEach(e => rows.push({ date: e.date, ref: e.cat || '—', lbl: t('rep.exp') + ' · ' + (e.note || ''), val: -num(e.amount) }));
  return rows.sort((a, b) => (b.date).localeCompare(a.date));
}
PAGES.cash = {
  html() {
    const rows = cashLedger();
    const tin = rows.filter(r => r.val > 0).reduce((s, r) => s + r.val, 0);
    const tout = rows.filter(r => r.val < 0).reduce((s, r) => s + -r.val, 0);
    const expMonth = DB.expenses.filter(e => e.date >= monthStart()).reduce((s, e) => s + num(e.amount), 0);
    return '<div class="grid g-kpi">' +
        kpi('cash.balance', cashBalance(), t('set.opening_cash') + ': ' + fmt(DB.settings.openingCash), 'info', 'wallet') +
        kpi('cash.inflow', tin, '', 'ok', 'down') +
        kpi('cash.outflow', tout, '', 'bad', 'up') +
        kpi('rep.exp', expMonth, t('c.month') || '', 'warn', 'cash') +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('cash.expenses') + '</h3><div class="sp"><button class="btn pri sm" id="eax">' + icon('plus') + t('cash.add_exp') + '</button></div></div>' +
      (DB.expenses.length ? '<div class="tw"><table><thead><tr><th>' + t('c.date') + '</th><th>' + t('c.category') + '</th><th class="n">' + t('c.amount') + '</th><th>' + t('c.note') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
        DB.expenses.slice().sort((a, b) => b.date.localeCompare(a.date)).map(e => '<tr><td>' + dateStr(e.date) + '</td><td>' + esc(e.cat || '—') + '</td><td class="n"><b>' + fmt(e.amount) + '</b></td><td class="hint">' + esc(e.note || '') + '</td>' +
          '<td><div class="t-actions"><button class="btn sm ic" data-dex="' + e.id + '">' + icon('trash') + '</button></div></td></tr>').join('') +
        '</tbody></table></div>' : empty(t('c.empty'), 'cash')) + '</div>' +
      '<div class="card"><div class="card-h"><h3>' + (LANG === 'ar' ? 'حركة الخزينة' : 'Cash movements') + '</h3></div>' +
      (rows.length ? '<div class="tw"><table><thead><tr><th>' + t('c.date') + '</th><th>' + t('c.ref') + '</th><th>' + t('c.type') + '</th><th class="n">' + t('c.amount') + '</th></tr></thead><tbody>' +
        rows.slice(0, 60).map(r => '<tr><td>' + dateStr(r.date) + '</td><td class="hint">' + esc(r.ref) + '</td><td>' + esc(r.lbl) + '</td>' +
          '<td class="n"><b style="color:' + (r.val >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (r.val >= 0 ? '+' : '') + fmt(r.val) + '</b></td></tr>').join('') +
        '</tbody></table></div>' : empty(t('c.empty'), 'wallet')) + '</div>';
  },
  mount(v) {
    $('#eax', v).onclick = () => expForm();
    v.querySelectorAll('[data-dex]').forEach(b => b.onclick = () => {
      confirmBox(LANG === 'ar' ? 'حذف المصروف؟' : 'Delete expense?', () => {
        DB.expenses = DB.expenses.filter(x => x.id !== b.dataset.dex); save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });
  }
};
function expForm() {
  if (!guard()) return;
  const cats = ['إيجار', 'رواتب', 'كهرباء ومياه', 'نقل وشحن', 'صيانة', 'مصاريف إدارية', 'أخرى'];
  const catsEn = ['Rent', 'Salaries', 'Utilities', 'Shipping', 'Maintenance', 'Admin', 'Other'];
  modal({
    title: t('cash.add_exp'),
    body: '<div class="form-grid">' +
      f('examt', 'c.amount', '', 'number') + f('exdate', 'c.date', todayISO(), 'date') +
      '<div class="field"><label>' + t('c.category') + '</label><select class="inp" id="f_excat">' + (LANG === 'ar' ? cats : catsEn).map(c => '<option>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field full"><label>' + t('c.note') + '</label><input class="inp" id="f_exnote"></div></div>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + icon('save') + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => {
        const amt = num($('#f_examt', el).value);
        if (amt <= 0) return toast(t('c.required'), 'bad');
        DB.expenses.push({ id: uid('ex'), amount: amt, date: $('#f_exdate', el).value || todayISO(), cat: $('#f_excat', el).value, note: $('#f_exnote', el).value.trim() });
        logAct(t('cash.add_exp') + ' · ' + fmt(amt) + ' ' + (DB.settings.currency || ''));
        save(); close(); render(); toast(t('c.saved'), 'ok');
      };
    }
  });
}
