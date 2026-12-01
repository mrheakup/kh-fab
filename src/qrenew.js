/* ================= Kh International — quotation validity renewal =================
   A quotation's validity (date + valid days) can be renewed: new date and days, optional revision number
   (SQ-…-R1, R2…), optional price refresh from the current price library and rates. Every renewal is kept in
   q.renew[] and the job log, and the old/new totals are shown before saving. Expired quotations are flagged in
   the quotation info card, the ERP quotation list and the bell; several can be renewed at once. */
const qUntil = q => q && q.date ? addDays(q.date, +q.valid || 0) : '';
const qExpired = job => { const u = qUntil(job.quote); return !!u && u < today() && isQ(job) && ['draft', 'sent'].includes(job.qst || 'draft'); };
const qLeft = q => { const u = qUntil(q); return u ? Math.round((Date.parse(u) - Date.parse(today())) / 864e5) : null; };
const QR_ROWS = [['mats', 'Материал'], ['cons', 'Consumable'], ['equipRows', 'Тоног, үйлчилгээ'], ['other', 'Бусад']];
/* price changes from the library: [{arr, i, name, old, nw}] (only rows found in the library with the same unit) */
function qrPriceDiff(job) {
  const q = job.quote, out = [];
  QR_ROWS.forEach(([a]) => (q[a] || []).forEach((r, i) => {
    if (!r || !r.name || r.auto) return;
    const c = (r.catId && CAT().find(x => x.id === r.catId)) || catFindExact(r.name); if (!c || !(+c.price > 0)) return;
    if (r.unit && c.unit && String(r.unit).toLowerCase() !== String(c.unit).toLowerCase()) return;
    const nw = netPrice(c, q); if (Math.abs(nw - (+r.price || 0)) >= 1) out.push({ a, i, name: r.name, old: +r.price || 0, nw });
  }));
  return out;
}
const qrRateDiff = job => { const q = job.quote, cd = costDef(); return [['rate', 'Цагийн тариф'], ['rateK', 'Коэффициент'], ['equipPct', 'Тоног төхөөрөмж, %'], ['scrapPct', 'Хаягдал, %']].filter(([k]) => cd[k] != null && +cd[k] !== +q[k]).map(([k, n]) => ({ k, n, old: q[k], nw: cd[k] })); };
const qrNet = job => { try { return quoteCalc(job).net; } catch (e) { return 0; } };
const qrBase = no => String(no || '').replace(/[-\s]?R\d+$/i, '');
/* apply one renewal (used by the dialog and the bulk action) */
function qRenew(job, o) {
  const q = job.quote, from = { date: q.date, valid: q.valid, until: qUntil(q), no: q.no }, net0 = qrNet(job);
  let np = 0, nr = 0;
  if (o.prices) qrPriceDiff(job).forEach(d => { q[d.a][d.i].price = d.nw; np++; });
  if (o.rates) qrRateDiff(job).forEach(d => { q[d.k] = d.nw; nr++; });
  q.date = o.date || today(); q.valid = Math.max(1, +o.valid || +q.valid || 14);
  if (o.rev) { q.rev = (+q.rev || 0) + 1; q.no = `${qrBase(q.no || job.no)}-R${q.rev}`; }
  const net1 = qrNet(job), by = S.me ? pName(S.me) || S.me : '';
  (q.renew = q.renew || []).push({ t: new Date().toISOString(), by, from, to: { date: q.date, valid: q.valid, until: qUntil(q), no: q.no }, net0, net1, np, nr, note: o.note || '' });
  jobLog(`↻ Үнийн саналын хугацаа шинэчлэгдсэн: ${from.until || '—'} → ${qUntil(q)}${o.rev ? ` · ${from.no} → ${q.no}` : ''}${np ? ` · ${np} үнэ шинэчлэгдсэн` : ''}${nr ? ' · тариф шинэчлэгдсэн' : ''}${Math.round(net1) !== Math.round(net0) ? ` · ${money(net0)} → ${money(net1)} ₮` : ''}${o.note ? ' · ' + o.note : ''}`, job);
  return { net0, net1, np, nr };
}
function qRenewDlg(job) {
  jx(job); const q = job.quote, u = qUntil(q), left = qLeft(q), PD = qrPriceDiff(job), RD = qrRateDiff(job), fixed = +q.fixedNet > 0 || q.imported;
  const d = document.createElement('div'); d.className = 'skdlg';
  d.innerHTML = `<div class="skbox jsu-box"><div class="si-hd"><h3>↻ Үнийн саналын хугацаа шинэчлэх — ${esc(q.no || job.no)}</h3><button class="btn ghost sm" data-x>✕</button></div>
    <p class="muted">${esc(job.customer || '')}${job.title ? ' · ' + esc(job.title) : ''} · одоо: ${esc(q.date || '—')} + ${+q.valid || 0} хоног → <b class="${left != null && left < 0 ? 'qr-bad' : ''}">${esc(u || '—')}</b>${left != null ? (left < 0 ? ` (${-left} хоногийн өмнө дууссан)` : ` (${left} хоног үлдсэн)`) : ''}</p>
    <div class="jgrid qr-g">
      <label class="fld">Шинэ огноо<input type="date" id="qr_date" class="inp mono" value="${today()}"></label>
      <label class="fld">Хүчинтэй хугацаа, хоног<input type="number" id="qr_valid" class="inp mono" min="1" value="${+q.valid || 14}"></label>
      <label class="fld">Хүчинтэй хүртэл<input id="qr_until" class="inp mono" readonly></label></div>
    <div class="qr-quick">${[7, 14, 30, 60].map(n => `<button class="btn sm ghost" data-qrv="${n}">${n} хоног</button>`).join('')}</div>
    <div class="jsu-l">
      <label class="jsu-r"><input type="checkbox" id="qr_rev"${job.qst === 'sent' ? ' checked' : ''}><span><b>Шинэ хувилбар (Rev)</b><small>${esc(q.no || job.no)} → ${esc(qrBase(q.no || job.no))}-R${(+q.rev || 0) + 1} · захиалагчид илгээсэн бол хувилбар нэмэхийг зөвлөж байна</small></span></label>
      <label class="jsu-r${PD.length && !fixed ? '' : ' dis'}"><input type="checkbox" id="qr_pr"${PD.length && !fixed ? ' checked' : ' disabled'}><span><b>Материалын үнийг үнийн сангаас шинэчлэх</b><small>${fixed ? 'Excel-ээс оруулсан / үнэ түгжигдсэн санал — үнэ өөрчлөгдөхгүй' : PD.length ? `${PD.length} мөрийн үнэ өөрчлөгдсөн:` : 'Бүх үнэ одоогийн сантай ижил'}</small>
        ${PD.length && !fixed ? `<table class="dt qr-t"><tbody>${PD.slice(0, 12).map(x => `<tr><td>${esc(x.name)}</td><td class="r num">${money(x.old)}</td><td>→</td><td class="r num ${x.nw > x.old ? 'qr-bad' : 'qr-ok'}">${money(x.nw)}</td><td class="r num">${x.old ? (x.nw > x.old ? '+' : '') + nf((x.nw - x.old) / x.old * 100, 1) + '%' : ''}</td></tr>`).join('')}${PD.length > 12 ? `<tr><td colspan="5" class="muted">… дахиад ${PD.length - 12}</td></tr>` : ''}</tbody></table>` : ''}</span></label>
      <label class="jsu-r${RD.length && !fixed ? '' : ' dis'}"><input type="checkbox" id="qr_rt"${RD.length && !fixed ? '' : ' disabled'}><span><b>Цагийн тариф, хувь хэмжээг одоогийн тохиргоогоор</b><small>${RD.length ? RD.map(x => `${x.n}: ${nf(+x.old, 2)} → ${nf(+x.nw, 2)}`).join(' · ') : 'Тохиргоотой ижил'}</small></span></label>
    </div>
    <label class="fld">Тэмдэглэл (шалтгаан)<input id="qr_note" class="inp" placeholder="ж: захиалагч хугацаа сунгахыг хүссэн"></label>
    <p class="qr-sum" id="qr_sum"></p>
    ${(q.renew || []).length ? `<details class="qr-hist"><summary>Өмнөх шинэчлэлт (${q.renew.length})</summary><table class="dt"><tbody>${q.renew.slice().reverse().map(r => `<tr><td class="num">${esc(String(r.t).slice(0, 10))}</td><td>${esc(r.from.until || '—')} → ${esc(r.to.until)}</td><td>${esc(r.to.no || '')}</td><td class="r num">${money(r.net1)}</td><td>${esc(r.by || '')}${r.note ? ' · ' + esc(r.note) : ''}</td></tr>`).join('')}</tbody></table></details>` : ''}
    <div class="si-ft"><button class="btn ghost" data-x>Болих</button><button class="btn primary" id="qr_go">↻ Шинэчлэх</button></div></div>`;
  document.body.appendChild(d); const $d = s => d.querySelector(s), close = () => d.remove();
  d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', close)); d.addEventListener('click', e => { if (e.target === d) close(); });
  const upd = () => {
    $d('#qr_until').value = addDays($d('#qr_date').value || today(), Math.max(1, +$d('#qr_valid').value || 1));
    const n0 = qrNet(job); let n1 = n0;
    if (($d('#qr_pr') && $d('#qr_pr').checked) || ($d('#qr_rt') && $d('#qr_rt').checked)) { /* preview on a copy */
      const c = JSON.parse(JSON.stringify(job)); if ($d('#qr_pr').checked) qrPriceDiff(c).forEach(x => { c.quote[x.a][x.i].price = x.nw; }); if ($d('#qr_rt').checked) qrRateDiff(c).forEach(x => { c.quote[x.k] = x.nw; }); n1 = qrNet(c); }
    $d('#qr_sum').innerHTML = `Саналын дүн (НӨАТ-гүй): <b class="num">${money(n0)}</b>${Math.round(n1) !== Math.round(n0) ? ` → <b class="num ${n1 > n0 ? 'qr-bad' : 'qr-ok'}">${money(n1)}</b> ₮ (${n1 > n0 ? '+' : ''}${n0 ? nf((n1 - n0) / n0 * 100, 1) : 0}%)` : ' ₮ — өөрчлөгдөхгүй'}`;
  };
  ['#qr_date', '#qr_valid'].forEach(s => $d(s).addEventListener('input', upd)); d.querySelectorAll('#qr_pr,#qr_rt').forEach(x => x.addEventListener('change', upd));
  d.querySelectorAll('[data-qrv]').forEach(b => b.addEventListener('click', () => { $d('#qr_valid').value = b.dataset.qrv; upd(); }));
  upd();
  $d('#qr_go').addEventListener('click', () => {
    const r = qRenew(job, { date: $d('#qr_date').value, valid: $d('#qr_valid').value, rev: $d('#qr_rev').checked, prices: $d('#qr_pr').checked && !$d('#qr_pr').disabled, rates: $d('#qr_rt').checked && !$d('#qr_rt').disabled, note: $d('#qr_note').value.trim() });
    save(); close(); toast(`↻ ${job.quote.no || job.no} — ${qUntil(job.quote)} хүртэл хүчинтэй${r.np ? ` · ${r.np} үнэ шинэчлэгдсэн` : ''}`, 4000);
    if (typeof renderJobMain === 'function' && J.sel === job.id) renderJobMain();
  });
}
/* bulk: renew all selected / all expired quotations with today's date and their own validity */
function qRenewBulk(L) {
  if (!L.length) { toast('Хугацаа дууссан нээлттэй санал алга'); return; }
  const v = prompt(`${L.length} үнийн саналын хугацааг өнөөдрөөс эхлэн шинэчлэх. Хүчинтэй хугацаа, хоног (хоосон бол санал бүр өөрийн хугацаагаар):`, '');
  if (v == null) return; const pr = confirm('Материалын үнийг үнийн сангаас шинэчлэх үү? (Болих = үнэ хэвээр)');
  L.forEach(j => { jx(j); qRenew(j, { date: today(), valid: +v || +j.quote.valid || 14, prices: pr && !(+j.quote.fixedNet > 0 || j.quote.imported), note: 'Бөөнөөр шинэчилсэн' }); });
  save(); toast(`↻ ${L.length} үнийн саналын хугацаа шинэчлэгдлээ`, 4000);
}
/* quotation info card: validity line + renew button */
{ const _rjm = renderJobMain;
  renderJobMain = function () {
    const r = _rjm.apply(this, arguments);
    try {
      const job = findJob(J.sel), f = $('#q_valid'); if (!job || !f || $('#qrLine')) return r;
      const q = job.quote, left = qLeft(q), ex = qExpired(job), u = qUntil(q);
      const line = document.createElement('div'); line.id = 'qrLine'; line.className = 'qr-line' + (ex ? ' bad' : left != null && left <= 3 ? ' warn' : '');
      line.innerHTML = `<span>${u ? `Хүчинтэй хүртэл <b class="num">${esc(u)}</b> · ${left < 0 ? `${-left} хоногийн өмнө дууссан` : left === 0 ? 'өнөөдөр дуусна' : `${left} хоног үлдсэн`}` : 'Огноо оруулаагүй'}${q.rev ? ` · хувилбар R${q.rev}` : ''}${(q.renew || []).length ? ` · ${q.renew.length} удаа шинэчилсэн` : ''}</span><button class="btn sm${ex ? ' primary' : ''}" id="qrBtn">↻ Хугацаа шинэчлэх</button>`;
      const grid = f.closest('.jgrid'); (grid || f.closest('label')).after(line);
      line.querySelector('#qrBtn').addEventListener('click', () => qRenewDlg(job));
      $('#q_date') && $('#q_date').addEventListener('change', () => setTimeout(() => { const l = $('#qrLine'); if (l) { l.remove(); renderJobMain(); } }, 0));
    } catch (e) { console.error(e); }
    return r;
  };
}
/* ERP quotation list: "renew expired" button next to the import button */
{ const _el = erpList; erpList = function (el, v) { const r = _el.apply(this, arguments); try {
  if (v !== 'quotes') return r; const L = topJobs().filter(qExpired), imp = el.querySelector('#erpImp'); if (!L.length || !imp) return r;
  const b = document.createElement('button'); b.className = 'btn'; b.id = 'qrBulk'; b.title = 'Хугацаа дууссан нээлттэй саналуудыг өнөөдрөөс эхлэн шинэчлэх'; b.textContent = `↻ Хугацаа дууссан ${L.length} санал`;
  b.addEventListener('click', () => { qRenewBulk(topJobs().filter(qExpired)); erpList(el, v); }); imp.after(b);
} catch (e) { console.error(e); } return r; }; }
/* bell: quotations expiring within 2 days or expired in the last 3 days (more than 4 → one summary line) */
if (typeof tbAlerts === 'function') { const _ta = tbAlerts; tbAlerts = function () { const A = _ta.apply(this, arguments); try {
  const L = topJobs().filter(j => isQ(j) && ['draft', 'sent'].includes(j.qst || 'draft')).map(j => [j, qLeft(j.quote)]).filter(([, l]) => l != null && l <= 2 && l >= -3).sort((a, b) => a[1] - b[1]);
  const open = j => () => { erpGo('quotes'); J.sel = j.id; J.sub = 'quote'; renderJobs(); erpNav(); setTimeout(() => qRenewDlg(j), 200); };
  if (L.length > 4) A.push({ c: 'warn', ic: '↻', t: `${L.length} үнийн саналын хугацаа дууссан / дуусах гэж байна`, s: 'Үнийн санал → «Хугацаа дууссан» шүүлтүүр', go: () => { erpGo('quotes'); try { EV.quotes.f = ['exp']; } catch (e) { } erpNav(); renderJobs(); } });
  else L.forEach(([j, l]) => A.push({ c: l < 0 ? 'bad' : 'warn', ic: '↻', t: `${j.quote.no || j.no} · ${l < 0 ? 'үнийн саналын хугацаа дууссан' : l === 0 ? 'үнийн санал өнөөдөр дуусна' : 'үнийн санал ' + l + ' хоногт дуусна'}`, s: `${j.customer || ''} · ${qUntil(j.quote)}`, go: open(j) }));
} catch (e) { } return A; }; }
