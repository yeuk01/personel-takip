// ================= GELİR / GİDER (MUHASEBE) =================
(function(){
  const el = id => document.getElementById(id);
  const isExp = f => !!f && f.type === 'gider';
  const current = () => state.firms.find(f => f.id === state.currentFirm);
  let view = 'gelir', newType = 'gelir', full = null;

  // İsim üstte, tutar altta (uzun isimler kesilmez)
  document.head.insertAdjacentHTML('beforeend', '<style>' +
    '.fc-r1,.report-firm-head{flex-direction:column;align-items:flex-start;gap:4px}' +
    '.fc-name,.report-firm-name{flex:none;width:100%;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;line-height:1.3}' +
    '</style>');

  // Görünümü türe göre süz; kayıt sırasında her zaman tüm liste yazılır
  const origSave = save;
  save = function(){ const cur = state.firms; if (full) state.firms = full; origSave(); state.firms = cur; };
  function only(type, fn){
    if (full) return fn();
    full = state.firms; state.firms = full.filter(f => (type === 'gider') === isExp(f));
    try { return fn(); } finally { state.firms = full; full = null; }
  }
  const WORDS = [['Ödeme Al','Ödeme Yap'],['Gelmemişler','Yapılmamışlar'],['Ödeme Yapanlar','Ödeme Yapılanlar'],['Tahsil Edilen','Ödenen'],['Tahsil edilen','Ödenen'],['alacak','borç'],['tahsilat','ödeme']];
  const swap = s => WORDS.reduce((t,[a,b]) => t.split(a).join(b), s);
  function relabel(node){
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) w.currentNode.nodeValue = swap(w.currentNode.nodeValue);
  }

  // Eski basit gider kayıtlarını ödenmiş gider kaydına çevir
  function migrate(){
    if (!state.expenses || !state.expenses.length) return;
    state.expenses.forEach(x => {
      const linked = state.firms.find(f => f.id === x.firmId), tlv = x.tl != null ? x.tl : toTL(x.amount, x.currency);
      state.firms.push({ id: x.id, type: 'gider', name: (linked ? linked.name + ' - ' : '') + x.title, phone: '', currency: x.currency, note: x.category || '', tag: '', notes: [],
        installments: [{ id: uid(), amount: x.amount, paid: x.amount, due: x.date, method: 'nakit', payDate: x.date, hist: [], payments: [{ date: x.date, amount: x.amount, method: 'nakit', tl: tlv }] }] });
    });
    state.expenses = []; save();
  }

  function totals(match){
    const t = { gelir: 0, gider: 0, alacak: 0, borc: 0 };
    (full || state.firms).forEach(f => {
      const e = isExp(f);
      t[e ? 'borc' : 'alacak'] += firmBalanceTL(f);
      (f.installments||[]).forEach(i => {
        const pays = i.payments && i.payments.length ? i.payments : (i.paid > 0 ? [{ date: i.payDate, amount: i.paid, tl: i.tl }] : []);
        pays.forEach(p => { if (!match || match(p.date)) t[e ? 'gider' : 'gelir'] += p.tl || toTL(p.amount, f.currency || 'TRY'); });
      });
    });
    return t;
  }
  window.muhasebe = { isExp, totals, swap };
  const line = (k,v,c) => '<div class="report-total-sub-row"><span>' + k + '</span><strong style="color:var(--' + c + ')">' + tl(v) + '</strong></div>';
  const cash = t => line('Gelir (tahsil edilen)', t.gelir, 'success') + line('Gider (ödenen)', t.gider, 'danger') + line('Net (gelir - gider)', t.gelir - t.gider, t.gelir < t.gider ? 'danger' : 'success');
  const debt = t => line('Alacak (kalan)', t.alacak, 'success') + line('Borç (kalan)', t.borc, 'danger') + line('Alacak - borç durumu', t.alacak - t.borc, t.alacak < t.borc ? 'danger' : 'success');
  const block = h => '<div class="report-total-sub">' + h + '</div>';

  // Ana ekran
  const hero = renderHero;
  renderHero = function(firms){
    hero(firms);
    if (view === 'gider') relabel(el('summary-grid'));
    el('summary-grid').insertAdjacentHTML('afterbegin', block(cash(totals()) + debt(totals())) +
      '<div class="tabs">' + [['gelir','Gelir / Alacak'],['gider','Gider / Borç']].map(([v,n]) => '<button type="button" class="tab' + (view === v ? ' active' : '') + '" data-view="' + v + '">' + n + '</button>').join('') + '</div>');
  };
  el('summary-grid').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) { e.stopPropagation(); view = b.dataset.view; renderHome(); } }, true);
  const home = renderHome;
  renderHome = function(){ migrate(); only(view, home); if (view === 'gider') relabel(el('firm-list')); };

  // + düğmesi: tür seçimi
  const newFirm = openNewFirm, edit = editFirm, saveF = saveFirm;
  function start(type){
    newType = type; newFirm();
    el('new-title').textContent = type === 'gider' ? 'Yeni Gider (borç)' : 'Yeni Gelir (alacak)';
    el('paid-row').style.display = ''; el('f-paid').checked = false;
    el('paid-text').textContent = type === 'gider' ? 'Peşin ödendi' : 'Peşin tahsil edildi';
  }
  openNewFirm = () => showModal({ title: 'Ne eklenecek?', body: 'Gelir: size ödenecek para. Gider: sizin ödeyeceğiniz para.', okText: 'Gelir', cancelText: 'Gider', onOk: () => start('gelir'), onCancel: () => start('gider') });
  editFirm = function(){ edit(); el('paid-row').style.display = 'none'; el('f-paid').checked = false; };
  el('f-note').closest('.card').insertAdjacentHTML('afterend', '<label class="card" id="paid-row" style="display:flex;gap:10px;align-items:center;font-weight:700"><input type="checkbox" id="f-paid" style="width:20px;height:20px"><span id="paid-text"></span></label>');
  saveFirm = function(){
    const count = state.firms.length, adding = !state.editId, paidNow = el('f-paid').checked, type = newType, old = view;
    if (adding) view = type;
    saveF();
    if (!adding || state.firms.length === count) { view = old; return; }
    const f = state.firms[state.firms.length - 1], cur = f.currency || 'TRY';
    f.type = type;
    if (paidNow) f.installments.forEach(i => { i.paid = i.amount; i.method = 'nakit'; i.payDate = today(); i.payments = [{ date: today(), amount: i.amount, method: 'nakit', tl: r2(toTL(i.amount, cur)) }]; });
    save(); autoBackup(); renderHome();
  };

  // Detay ve ödeme ekranı
  const detail = renderDetail;
  renderDetail = function(){
    detail();
    if (!isExp(current())) return;
    const d = el('detail-content');
    d.querySelectorAll('.statement-btn,.act-wa').forEach(b => b.style.display = 'none');
    relabel(d);
  };
  const pay = openPayment;
  const payTexts = [], walker = document.createTreeWalker(el('screen-payment'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) payTexts.push([walker.currentNode, walker.currentNode.nodeValue]);
  openPayment = function(id){
    payTexts.forEach(([n, v]) => n.nodeValue = v);
    pay(id);
    if (isExp(current())) relabel(el('screen-payment'));
  };

  // WhatsApp ve tahsilat hatırlatıcısı yalnızca gelir kayıtları için
  const wa = sendWhatsApp, waFirm = sendWhatsAppFirm, fwa = fcWa;
  const blocked = f => isExp(f) && (toast('Gider kaydında tahsilat mesajı gönderilmez'), true);
  sendWhatsApp = id => { if (!blocked(current())) wa(id); };
  sendWhatsAppFirm = id => { if (!blocked(state.firms.find(f => f.id === id))) waFirm(id); };
  fcWa = id => { if (!blocked(state.firms.find(f => f.id === id))) fwa(id); };
  const queue = buildQueueToday, reminders = renderReminderQueue, widget = renderWidget;
  buildQueueToday = () => only('gelir', queue);
  renderReminderQueue = () => only('gelir', reminders);
  renderWidget = () => only('gelir', widget);

  // Raporlar
  const report = renderReport;
  renderReport = function(){
    const c = el('report-content');
    only('gider', report); relabel(c);
    const expense = c.innerHTML;
    only('gelir', report);
    c.innerHTML = block(cash(totals(inRange)) + debt(totals())) + '<h3 style="margin:8px 0">Gelir / Alacak</h3>' + c.innerHTML + '<h3 style="margin:20px 0 8px">Gider / Borç</h3>' + expense;
  };
  showMonthEnd = function(){
    const m = today().slice(0,7), t = totals(d => !!d && d.slice(0,7) === m);
    showModal({ title: 'Ay Sonu Özeti', body: 'Bu ay gelir: ' + tl(t.gelir) + '\nBu ay gider: ' + tl(t.gider) + '\nNet: ' + tl(t.gelir - t.gider) + '\n\nToplam alacak: ' + tl(t.alacak) + '\nToplam borç: ' + tl(t.borc) + '\nDurum: ' + tl(t.alacak - t.borc), okText: 'Tamam', cancelText: '' });
    el('modal-body').style.whiteSpace = 'pre-line';
  };
  if (authed && currentScreenId() === 'home') renderHome();
})();
