/* ============================================================
   Pages: reports / settings / boot
   ============================================================ */
let repF = { from: monthStart(), to: todayISO() };
PAGES.reports = {
  html() {
    const st = statRange(repF.from, repF.to);
    const inR = DB.invoices.filter(d => d.date >= repF.from && d.date <= repF.to);
    const sold = {}, moved = {};
    inR.forEach(d => {
      (d.lines || []).forEach(l => {
        const it = getItem(l.itemId) || { name: l.name };
        const key = l.itemId || l.name;
        moved[key] = moved[key] || { name: it.name, in: 0, out: 0 };
        if (d.type === 'purchase' || d.type === 'sale_return') moved[key].in += num(l.qty);
        else moved[key].out += num(l.qty);
        if (d.type === 'sale') { sold[key] = sold[key] || { name: it.name, qty: 0, rev: 0, cost: 0 }; sold[key].qty += num(l.qty); sold[key].rev += num(l.qty) * num(l.price) - num(l.disc); sold[key].cost += num(l.qty) * num(l.cost); }
      });
    });
    const top = Object.values(sold).sort((a, b) => b.rev - a.rev).slice(0, 10);
    const mv = Object.values(moved).sort((a, b) => (b.in + b.out) - (a.in + a.out)).slice(0, 20);
    const stockVal = DB.items.reduce((s, i) => s + num(i.qty) * num(i.cost), 0);
    const byVal = DB.items.slice().sort((a, b) => num(b.qty) * num(b.cost) - num(a.qty) * num(a.cost)).slice(0, 10);
    return '<div class="card"><div class="toolbar">' +
        '<div class="field" style="flex:1 1 140px"><label>' + t('c.from') + '</label><input class="inp" type="date" id="rfrom" value="' + esc(repF.from) + '"></div>' +
        '<div class="field" style="flex:1 1 140px"><label>' + t('c.to') + '</label><input class="inp" type="date" id="rto" value="' + esc(repF.to) + '"></div>' +
        '<div class="row"><button class="btn sm" id="rm">' + t('c.month') + '</button><button class="btn sm" id="ry">' + t('c.today') + '</button></div>' +
        '<div class="sp" style="margin-inline-start:auto"><button class="btn pri" id="rcsv">' + icon('down') + 'CSV</button></div></div></div>' +
      '<div class="grid g-2">' +
        '<div class="card"><div class="card-h"><h3>' + t('rep.pl') + '</h3></div>' +
          '<div class="totals">' +
            '<div class="r"><span>' + t('rep.revenue') + '</span><b>' + fmt(st.revenue) + '</b></div>' +
            '<div class="r"><span>' + t('rep.cogs') + '</span><b>-' + fmt(st.cogs) + '</b></div>' +
            '<div class="r"><span>' + t('rep.gross') + '</span><b>' + fmt(st.gross) + '</b></div>' +
            '<div class="r"><span>' + t('rep.exp') + '</span><b>-' + fmt(st.exp) + '</b></div>' +
            '<div class="r grand"><span>' + t('rep.net') + '</span><b>' + fmt(st.net) + '</b></div>' +
          '</div>' +
          '<div class="legend" style="margin-top:.7rem"><span><i style="background:var(--brand)"></i>' + t('c.count') + ': ' + st.count + '</span>' +
          '<span><i style="background:var(--ok)"></i>' + t('inv.sale') + ': ' + st.sold + '</span></div></div>' +
        '<div class="card"><div class="card-h"><h3>' + t('rep.tax') + '</h3></div>' +
          '<div class="totals">' +
            '<div class="r"><span>' + t('rep.tax_out') + '</span><b>' + fmt(st.taxOut) + '</b></div>' +
            '<div class="r"><span>' + t('rep.tax_in') + '</span><b>' + fmt(st.taxIn) + '</b></div>' +
            '<div class="r grand"><span>' + t('rep.tax_net') + '</span><b>' + fmt(st.taxOut - st.taxIn) + '</b></div>' +
          '</div>' +
          '<div class="hr-note" style="margin-top:.7rem">' + (LANG === 'ar' ? 'ضريبة المبيعات ناقص ضريبة المشتريات = المستحق للمصلحة' : 'Output tax minus input tax = tax due') + '</div></div>' +
      '</div>' +
      '<div class="grid g-2">' +
        '<div class="card"><div class="card-h"><h3>' + t('rep.top') + '</h3></div>' +
        (top.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th class="n">' + t('rep.sold') + '</th><th class="n">' + t('rep.revenue') + '</th></tr></thead><tbody>' +
          top.map(x => '<tr><td>' + esc(x.name) + '</td><td class="n">' + fmtq(x.qty) + '</td><td class="n">' + fmt(x.rev) + '</td></tr>').join('') + '</tbody></table></div>' : empty(t('c.empty'), 'chart')) + '</div>' +
        '<div class="card"><div class="card-h"><h3>' + t('rep.stock') + '</h3><div class="sp"><b>' + fmt(stockVal) + ' ' + esc(CUR()) + '</b></div></div>' +
        (byVal.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th class="n">' + t('c.qty') + '</th><th class="n">' + t('c.value') + '</th></tr></thead><tbody>' +
          byVal.map(i => '<tr><td>' + esc(i.name) + '</td><td class="n">' + fmtq(i.qty) + '</td><td class="n">' + fmt(num(i.qty) * num(i.cost)) + '</td></tr>').join('') + '</tbody></table></div>' : empty(t('c.empty'), 'box')) + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('rep.movement') + '</h3></div>' +
      (mv.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th class="n">' + t('c.in') + '</th><th class="n">' + t('c.out') + '</th><th class="n">' + t('c.stock') + '</th></tr></thead><tbody>' +
        mv.map(m => { const it = DB.items.find(i => i.name === m.name) || {}; return '<tr><td>' + esc(m.name) + '</td><td class="n">' + fmtq(m.in) + '</td><td class="n">' + fmtq(m.out) + '</td><td class="n">' + fmtq(it.qty) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : empty(t('c.empty'), 'box')) + '</div>';
  },
  mount(v) {
    $('#rfrom', v).onchange = e => { repF.from = e.target.value; render(); };
    $('#rto', v).onchange = e => { repF.to = e.target.value; render(); };
    $('#rm', v).onclick = () => { repF = { from: monthStart(), to: todayISO() }; render(); };
    $('#ry', v).onclick = () => { repF = { from: todayISO(), to: todayISO() }; render(); };
    $('#rcsv', v).onclick = () => {
      const st = statRange(repF.from, repF.to);
      const rows = [[t('rep.pl')], [t('rep.revenue'), st.revenue], [t('rep.cogs'), st.cogs], [t('rep.gross'), st.gross], [t('rep.exp'), st.exp], [t('rep.net'), st.net], [],
      [t('rep.tax')], [t('rep.tax_out'), st.taxOut], [t('rep.tax_in'), st.taxIn], [t('rep.tax_net'), st.taxOut - st.taxIn], [],
      [t('inv.no'), t('c.date'), t('c.party'), t('c.type'), t('c.total'), t('c.paid')]];
      DB.invoices.filter(d => d.date >= repF.from && d.date <= repF.to).forEach(d => rows.push([d.no, d.date, d.partyName || '', DOC_LABEL(d.type), docTotals(d).total, d.paid]));
      saveFile('report-' + repF.from + '_' + repF.to + '.csv', toCSV(rows), 'text/csv');
    };
  }
};

/* ---------------- settings ---------------- */
PAGES.settings = {
  html() {
    const s = DB.settings, lic = licState();
    const accents = ['#0d7a6f', '#1d4ed8', '#7c3aed', '#b91c1c', '#c2410c', '#0369a1', '#15803d'];
    return '<div class="grid g-2">' +
      '<div class="card"><div class="card-h"><h3>' + t('set.general') + '</h3></div>' +
        '<div class="form-grid">' +
          '<div class="field full"><label>' + t('set.appname') + '</label><input class="inp" id="s_app" value="' + esc(s.appName) + '"></div>' +
          '<div class="field full"><label>' + t('set.company') + '</label><input class="inp" id="s_co" value="' + esc(s.company) + '"></div>' +
          '<div class="field"><label>' + t('c.phone') + '</label><input class="inp" id="s_ph" value="' + esc(s.phone) + '"></div>' +
          '<div class="field"><label>' + t('c.address') + '</label><input class="inp" id="s_ad" value="' + esc(s.address) + '"></div>' +
          '<div class="field full"><label>' + t('set.footer') + '</label><input class="inp" id="s_ft" value="' + esc(s.footer) + '"></div>' +
        '</div>' +
        '<div class="sep"></div>' +
        '<div class="row"><div class="mark" style="width:46px;height:46px;border-radius:12px;overflow:hidden;background:var(--card3);display:grid;place-items:center">' +
          (s.logo ? '<img src="' + s.logo + '" style="width:100%;height:100%;object-fit:contain">' : icon('file')) + '</div>' +
          '<button class="btn sm" id="logo">' + t('set.logo_up') + '</button>' +
          (s.logo ? '<button class="btn sm" id="logod">' + t('set.logo_del') + '</button>' : '') + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.pre') + '</h3></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>' + t('set.theme') + '</label><select class="inp" id="s_theme"><option value="light"' + (s.theme !== 'dark' ? ' selected' : '') + '>' + t('set.light') + '</option><option value="dark"' + (s.theme === 'dark' ? ' selected' : '') + '>' + t('set.dark') + '</option></select></div>' +
          '<div class="field"><label>' + t('set.lang') + '</label><select class="inp" id="s_lang"><option value="ar"' + (LANG === 'ar' ? ' selected' : '') + '>العربية</option><option value="en"' + (LANG === 'en' ? ' selected' : '') + '>English</option></select></div>' +
          '<div class="field full"><label>' + t('set.accent') + '</label><div class="row">' +
            accents.map(a => '<button class="btn" data-acc="' + a + '" style="width:34px;height:34px;padding:0;background:' + a + ';border:2px solid ' + (s.accent === a ? 'var(--text)' : 'transparent') + '"></button>').join('') +
            '<input type="color" id="s_acc" value="' + esc(s.accent) + '" style="width:42px;height:34px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:2px">' +
          '</div></div>' +
        '</div>' +
        '<div class="sep"></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>' + t('c.currency') + '</label><input class="inp" id="s_cur" value="' + esc(s.currency) + '"></div>' +
          '<div class="field"><label>' + t('set.taxt') + '</label><input class="inp num" id="s_tax" inputmode="decimal" value="' + esc(s.taxRate) + '"></div>' +
          '<div class="field"><label>' + t('set.opening_cash') + '</label><input class="inp num" id="s_oc" inputmode="decimal" value="' + esc(s.openingCash) + '"></div>' +
          '<div class="field"><label>' + t('set.inv_prefix') + '</label><input class="inp" id="s_pre" value="' + esc(s.invPrefix) + '"></div>' +
        '</div>' +
        '<div class="row end" style="margin-top:.9rem"><button class="btn pri" id="ssave">' + icon('save') + t('c.save') + '</button></div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.lic') + '</h3><div class="sp"><span class="pill ' + (lic.ok ? 'ok' : lic.reason === 'blocked' || lic.reason === 'expired' ? 'bad' : 'warn') + '">' + esc(licBadge(lic)) + '</span></div></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>' + t('set.dev') + '</label><div class="row" style="gap:.4rem;flex-wrap:nowrap"><input class="inp" id="s_dev" value="' + esc(lic.device || '') + '" readonly style="direction:ltr;font-family:ui-monospace,Consolas,monospace;font-size:.86rem"><button class="btn sm" id="s_devcp" title="' + (LANG === 'ar' ? 'نسخ' : 'Copy') + '">' + icon('file') + '</button></div></div>' +
          '<div class="field"><label>' + t('set.lic_last') + '</label><input class="inp" value="' + esc(licLastTxt()) + '" readonly style="font-size:.86rem"></div>' +
        '</div>' +
        '<div class="row" style="margin-top:.6rem"><button class="btn pri" id="s_licsnc">' + icon('check') + t('set.lic_check') + '</button>' +
        (lic.ok ? '<span class="hint" style="margin:0">' + (LANG === 'ar' ? 'مرخَّص لـ: ' : 'Licensed to: ') + '<b>' + esc(lic.name || '') + '</b></span>' : '') + '</div>' +
        '<div class="sep"></div>' +
        '<div class="form-grid">' +
          '<div class="field full"><label>' + t('set.lic_server') + '</label><input class="inp" id="s_lsv" dir="ltr" placeholder="https://lic.mysite.com" value="' + esc(s.licServer || '') + '"></div>' +
        '</div>' +
        '<div class="row end" style="margin-top:.5rem"><button class="btn" id="s_lsave">' + icon('save') + t('set.lic_save') + '</button></div>' +
        '<div class="hr-note" style="margin-top:.7rem">' + t('set.lic_server_hint') + '</div>' +
        '<div class="sep"></div>' +
        (lic.ok && lic.mode === 'server' ? '' :
          '<div class="overline">' + (LANG === 'ar' ? 'أو مفتاح تفعيل مدى الحياة (بدون إنترنت)' : 'Or an offline lifetime key') + '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>' + t('set.lic_name') + '</label><input class="inp" id="s_ln" value="' + esc(s.license.name) + '"></div>' +
            '<div class="field"><label>' + t('set.lic_key') + '</label><input class="inp" id="s_lk" placeholder="XXXX-XXXX-XXXX" value=""></div>' +
          '</div><div class="row end"><button class="btn pri" id="act">' + icon('key') + t('set.activate') + '</button></div>') +
        '<div class="hr-note" style="margin-top:.7rem">' + (LANG === 'ar' ? 'البرنامج بيفحص السيرفر تلقائياً كل ٢٤ ساعة، ولو النت مقطوع بيشتغل بفترة سماح ٥ أيام.' : 'The app checks the server every 24h; offline it keeps working for a 5-day grace period.') + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.upd') + '</h3><div class="sp"><span class="pill ' + (updAvailable() ? 'warn' : 'ok') + '">v' + APP_VER + '</span></div></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>' + t('set.upd_ver') + '</label><input class="inp" value="v' + APP_VER + '" readonly dir="ltr" style="font-size:.86rem"></div>' +
          '<div class="field"><label>' + t('set.upd_latest') + '</label><input class="inp" value="' + esc(updState().latest || '—') + '" readonly dir="ltr" style="font-size:.86rem"></div>' +
        '</div>' +
        '<div class="row" style="margin-top:.6rem">' +
          '<button class="btn" id="u_chk">' + icon('down') + t('set.upd_check') + '</button>' +
          (updAvailable() ? '<button class="btn pri" id="u_go">' + icon('up') + t('set.upd_now') + '</button>' : '') +
        '</div>' +
        (updState().notes ? '<div class="hr-note" style="margin-top:.6rem;white-space:pre-line">' + esc(updState().notes) + '</div>' : '') +
        '<div class="sep"></div>' +
        '<div class="form-grid"><div class="field full"><label>' + t('set.upd_url') + '</label><input class="inp" id="u_url" dir="ltr" placeholder="https://lic.mysite.com/update.json" value="' + esc(s.updUrl || '') + '"></div></div>' +
        '<div class="row end" style="margin-top:.5rem"><button class="btn" id="u_save">' + icon('save') + t('set.lic_save') + '</button></div>' +
        '<div class="hr-note" style="margin-top:.7rem">' + t('set.upd_hint') + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.data') + '</h3></div>' +
        '<div class="row"><button class="btn" id="bk">' + icon('down') + t('set.export') + '</button>' +
        '<button class="btn" id="rs">' + icon('up') + t('set.import') + '</button>' +
        '<button class="btn dang" id="fl">' + icon('trash') + t('set.reset') + '</button></div>' +
        '<div class="hr-note" style="margin-top:.8rem">' + (LANG === 'ar' ? 'بياناتك محفوظة داخل جهازك فقط، ولا تُرسل إلى أي مكان. اعمل نسخة احتياطية بانتظام.' : 'Your data lives on this device only. Keep regular backups.') + '</div>' +
        '<div class="sep"></div>' +
        '<div class="hint">' + t('set.version') + ': ' + APP_VER + ' · ' + (DB.items.length + DB.invoices.length + DB.parties.length) + ' ' + (LANG === 'ar' ? 'سجل' : 'records') + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.print') + '</h3></div>' +
        '<div class="form-grid">' +
          '<div class="field full"><label>' + t('set.tpl') + '</label><div class="chipset">' +
            Object.keys(TPL).map(k => '<button class="btn sm' + ((s.tpl || 'classic') === k ? ' on' : '') + '" data-tpl="' + k + '">' + tplName(k) + '</button>').join('') + '</div></div>' +
          '<div class="field full"><label>' + t('set.paper') + '</label><div class="chipset">' +
            Object.keys(PAPER).map(k => '<button class="btn sm' + ((s.paper || 'a4') === k ? ' on' : '') + '" data-paper="' + k + '">' + (LANG === 'en' ? PAPER[k].en : PAPER[k].ar) + '</button>').join('') + '</div></div>' +
          '<div class="field"><label>' + t('set.tax_id') + '</label><input class="inp" id="s_tid" value="' + esc(s.taxId || '') + '"></div>' +
          '<div class="field"><label>' + t('set.reg_no') + '</label><input class="inp" id="s_rno" value="' + esc(s.regNo || '') + '"></div>' +
          '<div class="field"><label>' + t('set.signer') + '</label><input class="inp" id="s_sgn" value="' + esc(s.signer || '') + '"></div>' +
          '<div class="field"><label>' + t('set.show_logo') + '</label><label class="row" style="gap:.5rem;align-items:center;cursor:pointer"><input type="checkbox" id="s_sl"' + (s.showLogo !== false ? ' checked' : '') + '><span class="hint">' + (LANG === 'ar' ? 'يظهر في رأس الفاتورة' : 'Shown in the invoice header') + '</span></label></div>' +
          '<div class="field full"><label>' + t('set.terms') + '</label><textarea class="inp" id="s_trm" rows="3">' + esc(s.terms || '') + '</textarea></div>' +
        '</div>' +
        '<div class="row end" style="margin-top:.9rem"><button class="btn pri" id="psave">' + icon('save') + t('c.save') + '</button></div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.users') + '</h3><div class="sp"><button class="btn sm" id="uadd">' + icon('plus') + t('set.user_add') + '</button></div></div>' +
        '<label class="row" style="gap:.55rem;align-items:center;cursor:pointer"><input type="checkbox" id="u_on"' + (s.usersOn ? ' checked' : '') + '><b>' + t('set.users_on') + '</b></label>' +
        '<p class="hint" style="margin-top:.4rem">' + t('set.users_hint') + '</p>' +
        (s.users.length ? '<div class="tw"><table><thead><tr><th>' + t('c.name') + '</th><th>' + t('set.role') + '</th><th>' + t('set.pin') + '</th><th class="n">' + t('c.actions') + '</th></tr></thead><tbody>' +
          s.users.map(u => '<tr><td><b>' + esc(u.name) + '</b></td><td>' + esc(roleName(u.role)) + '</td><td class="hint">' + (u.pin ? '••••' : '—') + '</td>' +
            '<td><div class="t-actions"><button class="btn sm ic" data-eu="' + u.id + '">' + icon('edit') + '</button><button class="btn sm ic" data-du="' + u.id + '">' + icon('trash') + '</button></div></td></tr>').join('') +
          '</tbody></table></div>' : '<div class="hr-note">' + t('login.none') + '</div>') +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.cloud') + '</h3><div class="sp"><span class="pill ' + (syncCfg().gistId ? 'ok' : 'mut') + '">' + (syncCfg().gistId ? t('set.cloud_linked') : t('set.cloud_never')) + '</span></div></div>' +
        '<p class="hint">' + t('set.cloud_hint') + '</p>' +
        '<div class="form-grid">' +
          '<div class="field full"><label>' + t('set.cloud_token') + '</label><input class="inp" id="cl_tok" dir="ltr" type="password" autocomplete="off" spellcheck="false" placeholder="ghp_…" value="' + esc(syncCfg().token || '') + '"></div>' +
          '<div class="field full"><label>' + t('set.cloud_gist') + '</label><input class="inp" id="cl_gid" dir="ltr" autocomplete="off" spellcheck="false" placeholder="https://gist.github.com/…" value="' + esc(syncCfg().gistId || '') + '"></div>' +
        '</div>' +
        '<label class="row" style="gap:.55rem;align-items:center;cursor:pointer;margin-top:.5rem"><input type="checkbox" id="cl_auto"' + (syncCfg().auto ? ' checked' : '') + '><span>' + t('set.cloud_auto') + '</span></label>' +
        '<div class="row" style="margin-top:.7rem;flex-wrap:wrap">' +
          '<button class="btn pri" id="cl_link">' + icon('up') + t('set.cloud_connect') + '</button>' +
          '<button class="btn" id="cl_now">' + icon('check') + t('set.cloud_now') + '</button>' +
          '<button class="btn" id="cl_pull">' + icon('down') + t('set.cloud_pull') + '</button>' +
          (syncCfg().gistId ? '<button class="btn dang" id="cl_off">' + icon('trash') + t('set.cloud_off') + '</button>' : '') +
        '</div>' +
        '<div class="hr-note" style="margin-top:.7rem" id="cl_state">' + t('set.cloud_state') + ': ' +
          (syncCfg().last ? esc(new Date(syncCfg().last).toLocaleString('en-GB')) + (syncCfg().lastDir === 'pull' ? ' · ' + t('set.cloud_got') : ' · ' + t('set.cloud_sent')) : '—') +
          (syncCfg().url ? ' · <a href="' + esc(syncCfg().url) + '" target="_blank" rel="noopener">' + t('set.cloud_open') + '</a>' : '') +
        '</div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.sync') + '</h3></div>' +
        '<p class="hint">' + t('set.sync_hint') + '</p>' +
        '<div class="row" style="margin:.7rem 0;flex-wrap:wrap"><button class="btn pri" id="sy_gen">' + icon('up') + t('set.sync_gen') + '</button>' +
        '<button class="btn" id="sy_copy">' + icon('file') + t('set.sync_copy') + '</button>' +
        '<button class="btn" id="sy_file">' + icon('down') + t('set.sync_save') + '</button></div>' +
        '<textarea class="inp codebox" id="sy_out" readonly placeholder="…"></textarea>' +
        '<div class="sep"></div>' +
        '<div class="overline">' + t('set.sync_apply') + '</div>' +
        '<textarea class="inp codebox" id="sy_in" placeholder="ZKERP1:..."></textarea>' +
        '<div class="row end" style="margin-top:.6rem"><button class="btn pri" id="sy_apply">' + icon('check') + t('set.sync_apply') + '</button></div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.snaps') + '</h3><div class="sp"><button class="btn sm" id="sn_now">' + icon('save') + t('set.snap_now') + '</button></div></div>' +
        (snaps().length ? snaps().slice(0, 6).map(x => '<div class="snap-row"><span style="flex:1">' + new Date(x.at).toLocaleString('en-GB') + ' · ' + (JSON.parse(x.data).invoices || []).length + ' ' + (LANG === 'ar' ? 'فاتورة' : 'inv') + '</span>' +
          '<button class="btn sm" data-sn="' + x.at + '">' + t('set.snap_restore') + '</button></div>').join('') : '<div class="hr-note">' + t('set.snap_none') + '</div>') +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>' + t('set.log') + '</h3></div>' +
        (DB.log.length ? '<div class="log-list">' + DB.log.slice(0, 40).map(x => '<div class="log-row"><time>' + new Date(x.at).toLocaleString('en-GB') + '</time><b>' + esc(x.by) + '</b><span>' + esc(x.act) + '</span></div>').join('') + '</div>' : '<div class="hr-note">' + t('set.log_empty') + '</div>') +
      '</div>' +
    '</div>';
  },
  mount(v) {
    const s = DB.settings;
    $('#s_theme', v).onchange = e => { s.theme = e.target.value; applyLook(); save(); render(); };
    $('#s_lang', v).onchange = e => { s.lang = e.target.value; applyLook(); save(); shell(); render(); };
    $('#s_acc', v).oninput = e => { s.accent = e.target.value; applyLook(); save(); };
    v.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { s.accent = b.dataset.acc; applyLook(); save(); render(); });
    $('#logo', v).onclick = () => pickLogo(d => { s.logo = d; save(); shell(); render(); });
    if ($('#logod', v)) $('#logod', v).onclick = () => { s.logo = ''; save(); shell(); render(); };
    $('#ssave', v).onclick = () => {
      s.appName = $('#s_app', v).value.trim() || 'ERP';
      s.company = $('#s_co', v).value.trim(); s.phone = $('#s_ph', v).value.trim(); s.address = $('#s_ad', v).value.trim();
      s.footer = $('#s_ft', v).value.trim(); s.currency = $('#s_cur', v).value.trim() || 'ج.م';
      s.taxRate = num($('#s_tax', v).value); s.openingCash = num($('#s_oc', v).value); s.invPrefix = $('#s_pre', v).value.trim() || 'INV';
      applyLook(); save(); shell(); render(); toast(t('c.saved'), 'ok');
    };
    if ($('#act', v)) $('#act', v).onclick = () => {
      const nm = $('#s_ln', v).value.trim(), ky = $('#s_lk', v).value.trim().toUpperCase();
      if (!nm || !ky) return toast(t('c.required'), 'bad');
      if (ky === licSign(nm)) { s.license = Object.assign({}, s.license, { name: nm, key: ky, at: Date.now() }); save(); shell(); render(); toast(t('set.ok'), 'ok'); }
      else toast(t('set.bad_key'), 'bad');
    };
    if ($('#s_licsnc', v)) $('#s_licsnc', v).onclick = async () => {
      const b = $('#s_licsnc', v); b.disabled = true;
      const r = await licSync(true);
      b.disabled = false;
      if (r && (r.ok || r.cached)) { toast(LANG === 'ar' ? 'تم الفحص — الحالة محدّثة' : 'Checked', 'ok'); shell(); render(); }
      else toast((LANG === 'ar' ? 'تعذّر الاتصال بالسيرفر' : 'Cannot reach server') + (r && r.error ? ' (' + r.error + ')' : ''), 'bad');
    };
    if ($('#s_devcp', v)) $('#s_devcp', v).onclick = () => {
      const d = $('#s_dev', v).value || '';
      try { navigator.clipboard.writeText(d).then(() => toast(LANG === 'ar' ? 'تم النسخ' : 'Copied', 'ok')).catch(() => toast(d, 'ok')); }
      catch (e) { toast(d, 'ok'); }
    };
    if ($('#s_lsave', v)) $('#s_lsave', v).onclick = () => {
      s.licServer = $('#s_lsv', v).value.trim();
      save(); shell(); toast(t('c.saved'), 'ok');
      licSync(true).then(() => { shell(); render(); });
    };
    if ($('#u_chk', v)) $('#u_chk', v).onclick = async () => {
      const b = $('#u_chk', v); b.disabled = true;
      const r = await checkUpdate(true);
      b.disabled = false;
      if (!r.ok) return toast((LANG === 'ar' ? 'تعذّر الاتصال: ' : 'Cannot reach: ') + (r.error || ''), 'bad');
      if (r.newer) { toast((LANG === 'ar' ? 'فيه تحديث جديد v' : 'Update available v') + r.latest, 'ok'); render(); }
      else toast(LANG === 'ar' ? 'إنت على أحدث نسخة' : 'You are up to date', 'ok');
    };
    if ($('#u_go', v)) $('#u_go', v).onclick = async () => {
      const b = $('#u_go', v); b.disabled = true; b.textContent = (LANG === 'ar' ? 'بنزّل…' : 'Downloading…');
      try {
        const r = await applyUpdate();
        if (r.needRestart) toast(LANG === 'ar' ? 'التحديث اتنزّل. اقفل البرنامج وافتحه تاني — كل بياناتك زي ما هي.' : 'Downloaded. Restart the app — your data is intact.', 'ok');
      } catch (e) {
        b.disabled = false; b.textContent = t('set.upd_now');
        toast(String(e.message || e), 'bad');
      }
    };
    if ($('#u_save', v)) $('#u_save', v).onclick = () => {
      s.updUrl = $('#u_url', v).value.trim();
      save(); toast(t('c.saved'), 'ok');
      checkUpdate(true).then(() => render());
    };
    $('#bk', v).onclick = () => saveFile('erp-backup-' + todayISO() + '.json', JSON.stringify(DB, null, 2), 'application/json');
    $('#rs', v).onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        const fr = new FileReader();
        fr.onload = () => {
          try {
            const o = JSON.parse(fr.result);
            if (!o || !o.settings) throw new Error('bad file');
            confirmBox(LANG === 'ar' ? 'سيتم استبدال كل البيانات الحالية بالنسخة المختارة. متابعة؟' : 'This replaces all current data. Continue?', () => {
              ['items', 'parties', 'invoices', 'payments', 'expenses'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
              DB = o; save(); applyLook(); shell(); render(); toast(t('c.saved'), 'ok');
            }, t('c.confirm'));
          } catch (e) { toast('bad file', 'bad'); }
        };
        fr.readAsText(f);
      };
      inp.click();
    };
    $('#fl', v).onclick = () => confirmBox(t('set.reset_q'), () => {
      DB = blankDB(); save(); applyLook(); shell(); render(); toast(t('c.deleted'), 'ok');
    }, t('c.delete'));

    /* print defaults */
    v.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => {
      s.tpl = b.dataset.tpl; save();
      v.querySelectorAll('[data-tpl]').forEach(x => x.classList.toggle('on', x === b));
    });
    v.querySelectorAll('[data-paper]').forEach(b => b.onclick = () => {
      s.paper = b.dataset.paper; save();
      v.querySelectorAll('[data-paper]').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#psave', v).onclick = () => {
      s.taxId = $('#s_tid', v).value.trim(); s.regNo = $('#s_rno', v).value.trim();
      s.signer = $('#s_sgn', v).value.trim(); s.terms = $('#s_trm', v).value;
      s.showLogo = $('#s_sl', v).checked;
      save(); toast(t('c.saved'), 'ok');
    };

    /* users */
    $('#u_on', v).onchange = e => {
      if (e.target.checked && !(s.users || []).length) {
        const nm = s.company || s.appName || 'Admin';
        s.users = [{ id: uid('us'), name: nm, role: 'admin', pin: '' }];
        s.usersOn = true; setSession(s.users[0].id);
        logAct((LANG === 'ar' ? 'تفعيل تسجيل الدخول — ' : 'sign-in enabled — ') + nm);
        save(); render();
        toast(LANG === 'ar' ? 'اتفعّل — المستخدم الأول: ' + nm + ' (بدون رمز)' : 'Enabled — first user: ' + nm + ' (no PIN)', 'ok');
        return;
      }
      s.usersOn = e.target.checked;
      if (!s.usersOn) setSession('');
      save(); shell(); render();
      toast(LANG === 'ar' ? (s.usersOn ? 'تسجيل الدخول مفعّل' : 'تسجيل الدخول متوقف') : (s.usersOn ? 'Sign-in on' : 'Sign-in off'), 'ok');
    };
    $('#uadd', v).onclick = () => userForm();
    v.querySelectorAll('[data-eu]').forEach(b => b.onclick = () => userForm(b.dataset.eu));
    v.querySelectorAll('[data-du]').forEach(b => b.onclick = () => {
      const u = (s.users || []).find(x => x.id === b.dataset.du); if (!u) return;
      confirmBox((LANG === 'ar' ? 'حذف المستخدم "' + u.name + '"؟' : 'Delete user "' + u.name + '" ?'), () => {
        s.users = s.users.filter(x => x.id !== u.id);
        if (sessionUid() === u.id) setSession('');
        save(); render(); toast(t('c.deleted'), 'ok');
      }, t('c.delete'));
    });

    /* sync */
    const gen = () => { const c = makeSyncCode(); $('#sy_out', v).value = c; return c; };
    $('#sy_gen', v).onclick = () => { gen(); toast(LANG === 'ar' ? 'الكود جاهز — انسخه' : 'Code ready — copy it', 'ok'); };
    $('#sy_copy', v).onclick = () => {
      const c = $('#sy_out', v).value || gen();
      const ta = $('#sy_out', v); ta.removeAttribute('readonly'); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      ta.setAttribute('readonly', 'readonly');
      if (!ok && navigator.clipboard) { navigator.clipboard.writeText(c).catch(() => { }); ok = true; }
      toast(ok ? (LANG === 'ar' ? 'تم النسخ' : 'Copied') : (LANG === 'ar' ? 'حدد الكود وانسخه يدوياً' : 'Select the code and copy manually'), ok ? 'ok' : 'bad');
    };
    $('#sy_file', v).onclick = () => {
      const c = $('#sy_out', v).value || gen();
      saveFile('erp-transfer-' + todayISO() + '.txt', c);
    };
    $('#sy_apply', v).onclick = () => {
      const raw = $('#sy_in', v).value.trim();
      if (!raw) return toast(t('c.required'), 'bad');
      let o;
      try { o = applySyncCode(raw); } catch (e) { return toast(LANG === 'ar' ? 'الكود غير سليم' : 'Invalid code', 'bad'); }
      confirmBox(LANG === 'ar' ? 'هيتم استبدال كل البيانات الحالية ببيانات الكود. متابعة؟' : 'This replaces all current data with the code data. Continue?', () => {
        if (!o.ver) o.ver = 2;
        ['items', 'parties', 'invoices', 'payments', 'expenses', 'log'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
        o.settings = Object.assign(blankDB().settings, o.settings || {});
        if (!Array.isArray(o.settings.users)) o.settings.users = [];
        o.settings.license = Object.assign({ name: '', key: '', at: 0 }, o.settings.license || {});
        DB = o; save(); applyLook(); shell(); render();
        toast(LANG === 'ar' ? 'تم استلام البيانات' : 'Data received', 'ok');
      }, t('c.confirm'));
    };

    /* cloud sync (GitHub) */
    const clTok = $('#cl_tok', v), clGid = $('#cl_gid', v), clAuto = $('#cl_auto', v);
    const readToken = () => { const x = (clTok && clTok.value || '').trim(); if (x) syncCfg().token = x; save(); return syncCfg().token; };
    if (clTok) clTok.onchange = readToken;
    if (clGid) clGid.onchange = () => {
      const raw = clGid.value.trim(), m = raw.match(/([a-f0-9]{20,})/i);
      syncCfg().gistId = m ? m[1] : (/^[a-f0-9]{20,}$/i.test(raw) ? raw : '');
      save();
    };
    if (clAuto) clAuto.onchange = () => { syncCfg().auto = clAuto.checked; save(); syncBoot(); };
    const clFree = b => { if (b && b.disabled) b.disabled = false; };
    const askPull = r => confirmBox(t('set.cloud_ask'), () => {
      syncApplyRemote(r.remote); syncBoot();
      toast(t('set.cloud_got'), 'ok');
    }, t('c.confirm'));

    const clLink = $('#cl_link', v);
    if (clLink) clLink.onclick = async ev => {
      const b = ev.currentTarget, cfg = syncCfg();
      if (!readToken()) return toast(t('set.cloud_need_token'), 'bad');
      const raw = (clGid && clGid.value || '').trim(), m = raw.match(/([a-f0-9]{20,})/i);
      cfg.gistId = m ? m[1] : '';
      save(); b.disabled = true;
      try {
        if (!cfg.gistId) {
          await syncCreate();
          toast(LANG === 'ar' ? 'اتعمل ملف المزامنة واتربط بالجهاز ده' : 'Sync file created & linked', 'ok');
        } else {
          const r = await syncNow(true);
          if (r && r.dir === 'ask') { clFree(b); return askPull(r); }
          toast(t('set.cloud_done'), 'ok');
        }
        render(); syncBoot();
      } catch (err) { toast(syncMsg(err), 'bad'); clFree(b); }
    };

    const clNow = $('#cl_now', v);
    if (clNow) clNow.onclick = async ev => {
      const b = ev.currentTarget, cfg = syncCfg();
      if (!readToken()) return toast(t('set.cloud_need_token'), 'bad');
      b.disabled = true;
      try {
        if (!cfg.gistId) {
          await syncCreate();
          toast(LANG === 'ar' ? 'اتعمل ملف المزامنة واتربط' : 'Sync file created & linked', 'ok');
          render(); syncBoot(); return;
        }
        const r = await syncNow(true);
        if (r && r.dir === 'ask') { clFree(b); return askPull(r); }
        toast(r.dir === 'pull' ? t('set.cloud_got') : t('set.cloud_sent'), 'ok');
        render(); syncBoot();
      } catch (err) { toast(syncMsg(err), 'bad'); clFree(b); }
    };

    const clPull = $('#cl_pull', v);
    if (clPull) clPull.onclick = async ev => {
      const b = ev.currentTarget;
      if (!readToken()) return toast(t('set.cloud_need_token'), 'bad');
      b.disabled = true;
      try {
        const o = await syncFetchRemote();
        clFree(b);
        confirmBox(t('set.cloud_ask'), () => { syncApplyRemote(o); syncBoot(); toast(t('set.cloud_got'), 'ok'); }, t('c.confirm'));
      } catch (err) { toast(syncMsg(err), 'bad'); clFree(b); }
    };

    const clOff = $('#cl_off', v);
    if (clOff) clOff.onclick = () => confirmBox(
      LANG === 'ar' ? 'هيتلغى الربط على الجهاز ده بس — ملف السحابة هيفضل موجود. متابعة؟' : 'This unlinks only this device — the cloud file stays. Continue?',
      () => { const c = syncCfg(); c.gistId = ''; c.url = ''; c.last = 0; save(); clearInterval(_syncT); render(); },
      t('c.confirm'));

    /* snapshots */
    $('#sn_now', v).onclick = () => { pushSnap(true); render(); toast(LANG === 'ar' ? 'اتعملت نسخة' : 'Snapshot taken', 'ok'); };
    v.querySelectorAll('[data-sn]').forEach(b => b.onclick = () => {
      confirmBox(LANG === 'ar' ? 'استعادة النسخة دي؟ البيانات الحالية هتتستبدل.' : 'Restore this snapshot? Current data will be replaced.', () => {
        if (restoreSnap(+b.dataset.sn)) { applyLook(); shell(); render(); toast(t('c.saved'), 'ok'); }
        else toast('failed', 'bad');
      }, t('set.snap_restore'));
    });
  }
};
function userForm(id) {
  const arr = DB.settings.users = DB.settings.users || [];
  const u = id ? arr.find(x => x.id === id) : { name: '', role: 'sales', pin: '' };
  if (!u) return;
  const roleOpts = Object.keys(ROLES).map(k => '<option value="' + k + '"' + (u.role === k ? ' selected' : '') + '>' + roleName(k) + '</option>').join('');
  modal({
    title: id ? t('c.edit') + ' — ' + u.name : t('set.user_add'),
    body: '<div class="form-grid">' +
      '<div class="field full"><label>' + t('c.name') + '</label><input class="inp" id="f_uname" value="' + esc(u.name) + '"></div>' +
      '<div class="field"><label>' + t('set.role') + '</label><select class="inp" id="f_urole">' + roleOpts + '</select></div>' +
      '<div class="field"><label>' + t('set.pin') + '</label><input class="inp num" id="f_upin" inputmode="numeric" autocomplete="off" value="" placeholder="' + (u.pin ? '••••' : '') + '"></div>' +
      '<div class="field full"><span class="hint">' + t('set.pin_hint') + '</span></div>' +
      '</div>',
    footer: '<button class="btn" data-close>' + t('c.cancel') + '</button><button class="btn pri" id="sv">' + icon('save') + t('c.save') + '</button>',
    onMount(el, close) {
      $('#sv', el).onclick = () => {
        const name = $('#f_uname', el).value.trim();
        if (!name) return toast(t('c.required'), 'bad');
        const role = $('#f_urole', el).value;
        const pin = ($('#f_upin', el).value || '').trim();
        if (id) {
          const x = arr.find(y => y.id === id);
          x.name = name; x.role = role;
          if (pin) x.pin = hashPin(pin);
          else if (!x.pin) x.pin = '';
        } else {
          arr.push({ id: uid('us'), name, role, pin: pin ? hashPin(pin) : '' });
        }
        save(); close(); render(); toast(t('c.saved'), 'ok');
      };
    }
  });
}
function pickLogo(cb) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 180 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/png'));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  };
  inp.click();
}

/* ---------------- boot ---------------- */
function gate() {
  const L = licState(); if (L.ok || L.left > 0) return;
  if (document.querySelector('.ov.gate-ov')) return;
  const GTXT = {
    blocked: ['الجهاز ده موقوف من الإدارة. كلّم المورّد، أو فعّله بمفتاح مدى الحياة.', 'This device is blocked by the vendor. Contact them, or activate with a lifetime key.'],
    grace: ['عدّت مدة السماح (٥ أيام) من غير اتصال بالسيرفر. وصّل النت وافتح البرنامج، أو فعّله بمفتاح مدى الحياة.', 'The 5-day offline grace period is over. Connect to the internet and reopen, or activate with a lifetime key.'],
    expired: ['انتهت مدة التجربة (30 يوماً) — ١. الترخيص يفتح كل الوظائف  ٢. أو متابعة العرض فقط', 'The 30-day trial has ended — activate to keep adding data, or continue view-only.'],
    never: ['محتاج أول اتصال بالسيرفر لتفعيل التجربة. وصّل النت، أو استخدم مفتاح مدى الحياة.', 'A first online check is needed to start the trial. Connect to the internet, or use a lifetime key.']
  };
  const gtxt = GTXT[L.reason] || GTXT.expired;
  const ov = document.createElement('div');
  ov.className = 'ov gate-ov';
  ov.style.zIndex = 300;
  ov.innerHTML =
    '<div class="gate" style="min-height:0;padding:0;position:fixed;inset:0"><div class="box">' +
      '<div class="mark">' + icon('shield') + '</div>' +
      '<h2>' + t('lic.trial') + '</h2>' +
      '<p>' + (LANG === 'ar' ? gtxt[0] : gtxt[1]) + '</p>' +
      '<div class="field"><label>' + t('set.lic_name') + '</label><input class="inp" id="g_n" value="' + esc(DB.settings.license.name || '') + '"></div>' +
      '<div class="field"><label>' + t('set.lic_key') + '</label><input class="inp" id="g_k" placeholder="XXXX-XXXX-XXXX"></div>' +
      '<div class="row"><button class="btn pri" id="g_ok">' + icon('key') + t('set.activate') + '</button>' +
      '<button class="btn" id="g_rt">' + (LANG === 'ar' ? 'إعادة الفحص' : 'Re-check') + '</button>' +
      '<button class="btn" id="g_ro">' + (LANG === 'ar' ? 'متابعة للعرض فقط' : 'View only') + '</button></div>' +
    '</div></div>';
  document.body.appendChild(ov);
  $('#g_rt', ov).onclick = async () => {
    const b = $('#g_rt', ov); b.disabled = true;
    await licSync(true);
    b.disabled = false;
    if (licState().ok || licState().left > 0) { ov.remove(); shell(); render(); toast(LANG === 'ar' ? 'تم التفعيل' : 'Activated', 'ok'); }
    else toast(LANG === 'ar' ? 'لسه مش مفعّل' : 'Still not active', 'bad');
  };
  $('#g_ok', ov).onclick = () => {
    const n = $('#g_n', ov).value.trim(), k = $('#g_k', ov).value.trim().toUpperCase();
    if (k && k === licSign(n)) { DB.settings.license = Object.assign({}, DB.settings.license, { name: n, key: k, at: Date.now() }); save(); ov.remove(); shell(); render(); toast(t('set.ok'), 'ok'); }
    else toast(t('set.bad_key'), 'bad');
  };
  $('#g_ro', ov).onclick = () => ov.remove();
}
function boot() {
  loadDB();
  applyLook();
  if (DB.settings.usersOn && !curUser()) { licBoot(); updBoot(); syncBoot(); loginGate(); return; }
  shell(); render();
  gate();
  licBoot();
  updBoot();
  syncBoot();
}
window.addEventListener('DOMContentLoaded', boot);
