/* ================= Kh International — quote → purchase → warehouse → job
   «🛒 Худалдан авах» on the job / quote: every material & consumable line of the costing (× units), no stock check,
   confirm → PO is started (Илгээсэн). «✓ Худалдан авсан» → goods received into the warehouse (with photos);
   «📦 Ажилд олгох» → issued to the job (stock goes down, job cost goes up). */
const plParse = s => { s = String(s || ''); const m = s.match(/(Q\d{3}[A-Z]?|Hardox\s?\d{3}|NM\s?\d{3}|SS\s?3\d{2}|S\d{3}\w*|AISI\s?\d{3}|Хөнгөнцагаан\s?\d+)\s*[,·]?\s*(\d+(?:[.,]\d+)?)\s*мм/i), z = s.match(/(\d{3,5})\s*[x×*]\s*(\d{3,5})/); return { mat: m ? m[1] : '', thk: m ? +m[2].replace(',', '.') : '', size: z ? `${Math.max(+z[1], +z[2])}×${Math.min(+z[1], +z[2])}` : '' }; };
const buyMatch = (name) => { const n = lc(String(name || '').trim()); return stk().find(x => !x.rem && (lc(x.name) === n || lc(stkName(x)) === n)); };
const jobPOs = job => pos().filter(p => p.status !== 'cancel' && (p.srcJob === job.id || (p.lines || []).some(l => l.srcJob === job.id || l.job === job.id)));
function buyLines(job) {
  jx(job); const q = job.quote || {}, N = job.parent ? 1 : Math.max(1, Math.round(+q.units || 1)), L = [];
  [['mats', 'Материал'], ['cons', 'Consumable']].forEach(([k, g]) => (q[k] || []).forEach((r, i) => { if (!(+r.qty > 0) || !String(r.name || '').trim()) return; const P = plParse(r.name), it = buyMatch(r.name);
    L.push({ key: k + i, grp: g, name: String(r.name).trim(), qty: Math.round((+r.qty) * N * 1000) / 1000, unit: r.unit || 'ш', price: +r.price || 0, mat: P.mat || (it && it.mat) || '', thk: P.thk || (it && +it.thk) || '', size: P.size || (it && it.size) || '', it, on: true }); }));
  return L;
}
function buyDlg(job) {
  const L = buyLines(job); if (!L.length) { toast('Үнийн саналд материал, consumable мөр алга'); return; }
  const ex = jobPOs(job);
  const d = document.createElement('div'); d.className = 'skdlg';
  const sups = [...new Set(pos().map(p => p.sup).filter(Boolean))];
  d.innerHTML = `<div class="skbox buy-box"><div class="si-hd"><h3>🛒 Худалдан авах — ${esc(job.no)}</h3><button class="btn ghost sm" data-bx>✕</button></div>
    <p class="muted">Үнийн саналын тооцооны бүх материал, consumable (агуулахын үлдэгдлийг шалгахгүй). Тоо, үнийг засаад, хэрэггүй мөрийн чагтыг авна.</p>
    ${ex.length ? `<div class="warnbox wb-warn">Энэ ажилд аль хэдийн ${ex.length} PO байна: ${ex.map(p => esc(p.no)).join(', ')}. Дахин үүсгэвэл давхар захиална.</div>` : ''}
    <div class="tblwrap"><table class="dt buy-t"><thead><tr><th style="width:28px"><input type="checkbox" id="bxAll" checked></th><th>Бараа</th><th style="width:90px">Тоо</th><th style="width:60px">Нэгж</th><th style="width:110px">Нэгж үнэ, ₮</th><th class="r" style="width:120px">Дүн, ₮</th><th style="width:110px">Агуулахад</th></tr></thead><tbody>
    ${L.map((r, i) => `<tr data-bi="${i}"><td><input type="checkbox" data-bk="on" checked></td><td><input data-bk="name" value="${esc(r.name)}"><small class="muted">${r.grp}${r.mat ? ` · ${esc(r.mat)} ${r.thk}мм` : ''}${r.size ? ' · ' + esc(r.size) : ''}</small></td><td><input type="number" step="any" class="mono" data-bk="qty" value="${r.qty}"></td><td><input data-bk="unit" value="${esc(r.unit)}"></td><td><input type="number" step="any" class="mono" data-bk="price" value="${r.price}"></td><td class="r num" data-bs="${i}">${money(r.qty * r.price)}</td><td class="muted">${r.it ? `${r.it.qty} ${esc(r.it.unit)}` : 'шинэ бараа'}</td></tr>`).join('')}
    </tbody><tfoot><tr class="tot"><td colspan="5">Нийт (НӨАТ-гүй)</td><td class="r num" id="bxTot"></td><td></td></tr></tfoot></table></div>
    <div class="jgrid"><label class="fld">Нийлүүлэгч<input id="bxSup" list="bxSupL" placeholder="ж: Эрдэнэт трейд"></label><datalist id="bxSupL">${sups.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <label class="fld">Хэрэгтэй огноо<input id="bxNeed" type="date" value="${addDays(today(), 7)}"></label><label class="fld">PR хүсэлтийн №<input id="bxPr" placeholder="заавал биш"></label></div>
    <label class="check"><input type="checkbox" id="bxDirect"><span>Ирмэгц ажилд шууд олгох (агуулахад орлогоод тэр даруй зарлагадна)</span></label>
    <div class="addrow"><button class="btn primary" id="bxOk">✓ Баталгаажуулж худалдан авалт эхлүүлэх</button><button class="btn ghost" data-bx>Болих</button></div></div>`;
  document.body.appendChild(d);
  const rows = () => [...d.querySelectorAll('[data-bi]')].map(tr => { const r = L[+tr.dataset.bi], g = k => tr.querySelector(`[data-bk="${k}"]`); return { ...r, on: g('on').checked, name: g('name').value.trim(), qty: +g('qty').value || 0, unit: g('unit').value.trim(), price: +g('price').value || 0 }; });
  const tot = () => { const R = rows(); R.forEach((r, i) => { const c = d.querySelector(`[data-bs="${i}"]`); if (c) c.textContent = money(r.qty * r.price); }); d.querySelector('#bxTot').textContent = money(R.filter(r => r.on).reduce((a, r) => a + r.qty * r.price, 0)); };
  d.addEventListener('input', tot); d.addEventListener('change', tot); tot();
  d.querySelector('#bxAll').onchange = e => { d.querySelectorAll('[data-bk="on"]').forEach(c => c.checked = e.target.checked); tot(); };
  d.querySelectorAll('[data-bx]').forEach(b => b.onclick = () => d.remove());
  d.querySelector('#bxOk').onclick = () => {
    const R = rows().filter(r => r.on && r.qty > 0); if (!R.length) { toast('Мөр сонгоогүй байна'); return; }
    const direct = d.querySelector('#bxDirect').checked, pr = d.querySelector('#bxPr').value.trim();
    const lines = R.map(r => { const it = buyMatch(r.name); return { id: uid(), stk: it ? it.id : '', desc: r.name, mat: r.mat, thk: r.thk, size: r.size, qty: r.qty, unit: r.unit || 'ш', price: r.price, recv: 0, job: direct ? job.id : '', srcJob: job.id, iss: 0 }; });
    const p = newPO({ sup: d.querySelector('#bxSup').value.trim(), need: d.querySelector('#bxNeed').value || addDays(today(), 7), lines, srcJob: job.id, pr, note: `${job.no} — үнийн саналын тооцооноос${pr ? ' · PR ' + pr : ''}` });
    p.status = 'sent'; mfLog(p, `Баталгаажуулж захиалсан (${job.no})`); jobLog(`🛒 Худалдан авалт эхэлсэн: ${p.no} · ${lines.length} мөр · ${money(poSum(p))} ₮`, job);
    save(); d.remove(); toast(`${p.no} үүслээ — «✓ Худалдан авсан» дарахад агуулахад орно`); try { renderJobMain(); } catch (e) { }
  };
}
/* receive: reuse the PO receiving dialog (stock in, heat, VIR) + photos of the goods */
function buyRecv(p, after) {
  poRecvDlg(p); const dlg = $$('.po-dlg').pop(); if (!dlg) return; const ph = [];
  const box = document.createElement('div'); box.className = 'buy-ph'; box.innerHTML = `<label class="fld">📷 Барааны зураг (баримт, шошго, ачаа)<input type="file" accept="image/*" multiple id="rvPh"></label><div class="si-imgs" id="rvPhs"></div>`;
  const c = dlg.querySelector('.po-dlgc'); if (c) c.appendChild(box);
  box.querySelector('#rvPh').onchange = async e => { for (const f of [...e.target.files].slice(0, 8)) { const u = await siImg(f); if (u) ph.push(u); } e.target.value = ''; box.querySelector('#rvPhs').innerHTML = ph.map(u => `<span><img src="${u}" data-eqzoom alt=""></span>`).join(''); };
  const n0 = (p.recvs || []).length, ok = dlg.querySelector('#rv_ok');
  ok.addEventListener('click', () => setTimeout(() => { const R = p.recvs || []; if (R.length > n0) { const rec = R[R.length - 1]; if (ph.length) { rec.photos = ph.slice(); rec.lines.forEach(x => { const l = p.lines.find(y => y.id === x.lid), it = l && (stkFind(l.stk) || buyMatch(l.desc)); if (l && it && !l.stk) l.stk = it.id; if (it) it.photos = (it.photos || []).concat(ph).slice(-24); }); }
      p.lines.forEach(l => { if (!l.stk) { const it = buyMatch(l.desc); if (it) l.stk = it.id; } });
      p.lines.forEach(l => { const it = l.stk && stkFind(l.stk); if (it && it.cat === 'plate' && +it.thk && new RegExp(`\\s*${String(it.thk).replace('.', '\\.')}\\s*мм`).test(it.name)) it.name = it.name.replace(new RegExp(`\\s*${String(it.thk).replace('.', '\\.')}\\s*мм`), '').trim(); }); if (p.srcJob) { const j = findJob(p.srcJob); if (j) jobLog(`✓ Худалдан авсан: ${p.no} · ${rec.lines.length} мөр агуулахад орлоо`, j); } save(); }
      if (after) after(); }, 0));
}
/* issue what came in for this job (only lines not already issued on receipt) */
function buyIssue(p, job) {
  let n = 0;
  (p.lines || []).forEach(l => { if (l.job) return; const it = l.stk ? stkFind(l.stk) : buyMatch(l.desc); if (!it) return; const q = Math.min(Math.max(0, (+l.recv || 0) - (+l.iss || 0)), Math.max(0, +it.qty || 0)); if (!(q > 0)) return;
    stkMove(it, 'out', q, { job: job.id, note: `${p.no} → ${job.no}` }); l.iss = Math.round(((+l.iss || 0) + q) * 1000) / 1000; n++; });
  if (!n) { toast('Олгох бараа алга (эхлээд «Худалдан авсан»)'); return; }
  jobLog(`📦 ${p.no}-ийн ${n} мөр ажилд олгогдлоо (агуулахаас хасагдсан)`, job); save(); toast(`📦 ${n} мөр ажилд олгогдлоо`);
}
function buyCard(job) {
  const P = jobPOs(job), L = buyLines(job);
  if (!P.length && !L.length) return '';
  const row = p => { const st = stOf(PO_ST, p.status), left = (p.lines || []).some(l => poLeft(l) > 0), iss = (p.lines || []).some(l => !l.job && (+l.recv || 0) > (+l.iss || 0)), ph = (p.recvs || []).flatMap(r => r.photos || []);
    return `<tr><td><button class="linkbtn" data-bopen="${p.id}"><b class="mono">${esc(p.no)}</b></button><div class="sub">${esc(p.sup || 'нийлүүлэгч —')} · ${esc(p.need || '')}</div></td><td>${mfB(st[2], st[1])}</td><td class="r num">${money(poSum(p))}</td>
      <td>${(p.lines || []).map(l => `<div class="buy-l"><span>${esc(l.desc)}</span><small class="num">${nf(+l.recv || 0)}/${nf(+l.qty)} ${esc(l.unit || '')}${!l.job && +l.iss ? ` · олгосон ${nf(+l.iss)}` : l.job && +l.recv ? ' · шууд олгосон' : ''}</small></div>`).join('')}${ph.length ? `<div class="si-imgs">${ph.slice(0, 6).map(u => `<span><img src="${u}" data-eqzoom alt=""></span>`).join('')}</div>` : ''}</td>
      <td class="buy-act">${left ? `<button class="btn primary sm" data-brecv="${p.id}">✓ Худалдан авсан</button>` : ''}${iss ? `<button class="btn sm" data-biss="${p.id}">📦 Ажилд олгох</button>` : ''}</td></tr>`; };
  return `<div class="jcard buy-card"><div class="bcard-h">🛒 Худалдан авалт <span class="sp"></span>${L.length ? `<button class="btn sm${P.length ? '' : ' primary'}" data-bnew="${job.id}">🛒 Худалдан авах (${L.length} мөр)</button>` : ''}</div>
    ${P.length ? `<div class="tblwrap" style="border:0"><table class="dt"><thead><tr><th>PO</th><th>Төлөв</th><th class="r">Дүн, ₮</th><th>Бараа (ирсэн/захиалсан)</th><th></th></tr></thead><tbody>${P.map(row).join('')}</tbody></table></div>` : '<div class="jbody"><p class="note">Үнийн саналын тооцооноос худалдан авах жагсаалт гаргаж, баталгаажуулаад PO эхлүүлнэ. Ирсэн бараа агуулахад орж, ажилд олгоход агуулахаас хасагдана.</p></div>'}</div>`;
}
{ const _jm = jobMoneyHTML; jobMoneyHTML = function (job) { const h = _jm.apply(this, arguments); try { return h + buyCard(job); } catch (e) { return h; } }; }
/* button on the quote page too */
{ const _rq = renderJQuote; renderJQuote = function (el, job) { const r = _rq.apply(this, arguments); try { const ex = el.querySelector('.exports'); if (ex && !ex.querySelector('[data-bnew]') && buyLines(job).length) ex.insertAdjacentHTML('afterbegin', `<button class="btn primary" data-bnew="${job.id}">🛒 Худалдан авах</button>`); } catch (e) { } return r; }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bnew],[data-brecv],[data-biss],[data-bopen]'); if (!t) return;
  const d = t.dataset, re = () => { try { renderJobMain(); } catch (x) { } };
  if (d.bnew) { const j = findJob(d.bnew); if (j) buyDlg(j); }
  else if (d.brecv) { const p = pos().find(x => x.id === d.brecv); if (p) buyRecv(p, re); }
  else if (d.biss) { const p = pos().find(x => x.id === d.biss), j = p && findJob(p.srcJob || (p.lines.find(l => l.srcJob) || {}).srcJob); if (p && j) { buyIssue(p, j); re(); } }
  else if (d.bopen) poGo('po', d.bopen);
});
/* PO page receiving gets photos too */
{ const el0 = () => $('#poMain'); document.addEventListener('click', e => { const b = e.target.closest('#poRecv'); if (!b || !el0() || !el0().contains(b)) return; e.stopImmediatePropagation(); const p = pos().find(x => x.id === PV.sel); if (p) buyRecv(p, () => { try { renderPo(); } catch (x) { } }); }, true); }
/* warehouse item: photos of the goods */
{ const _wm = renderWhMain;
  renderWhMain = function (el) {
    const r = _wm.apply(this, arguments); const it = el && stkFind(SK.sel); if (!it) return r;
    const card = document.createElement('div'); card.className = 'jcard'; card.innerHTML = `<div class="bcard-h">📷 Барааны зураг <span class="sp"></span><span class="muted" style="font-weight:400;font-size:12px">${(it.photos || []).length}</span></div><div class="jbody"><div class="si-imgs">${(it.photos || []).map((u, i) => `<span><img src="${u}" data-eqzoom alt=""><button data-itpdel="${i}">×</button></span>`).join('')}<label class="eq-add">📷<input type="file" accept="image/*" multiple hidden id="itPh"></label></div></div>`;
    const h = el.querySelector('.op-sitebar') || el.querySelector('.dhead'); if (h) h.after(card);
    card.querySelector('#itPh').onchange = async e => { for (const f of [...e.target.files].slice(0, 8)) { const u = await siImg(f); if (u) (it.photos = it.photos || []).push(u); } save(); renderWh(); };
    card.querySelectorAll('[data-itpdel]').forEach(b => b.onclick = () => { it.photos.splice(+b.dataset.itpdel, 1); save(); renderWh(); });
    return r;
  };
}
