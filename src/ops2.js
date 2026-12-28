/* ================= Kh International — ops 2:
   §13 photos as files (shared folder / this PC) instead of inside the data file
   §3  nesting limited to the sheets actually on the shelf (count, not only size)
   §11 two sites (Үйлдвэр / Оффис): stock, machines, remnants, transfer between sites, «this computer» site
   §8  preventive maintenance plan (by days / meter) → spare parts from the warehouse, PO needs, alerts
   §9  downtime log + OEE (availability × performance × quality)
   §10 job budget ↔ actual by category, remnant credit, final result when a job is finished
   §5  QR sticker per machine → phone inspection with camera photos */

/* ---------- §13 attachments ---------- */
const ATT = { on: !!(window.kh && window.kh.attPut), cache: new Map() };
async function attStore(u) { if (!ATT.on || !/^data:image/.test(String(u || ''))) return u; try { return await window.kh.attPut(uid() + (/^data:image\/png/.test(u) ? '.png' : '.jpg'), u); } catch (e) { return u; } }
async function attData(u) { if (!u || /^data:/.test(u) || !ATT.on) return u; const n = String(u).split('/').pop(); if (ATT.cache.has(n)) return ATT.cache.get(n); const d = (await window.kh.attGet(n).catch(() => '')) || ''; ATT.cache.set(n, d); return d; }
{ const _si = siImg; siImg = async f => attStore(await _si(f)); }
async function attMigrate() {
  if (!ATT.on || S._attMig) return; let n = 0;
  const fix = async arr => { if (!Array.isArray(arr)) return; for (let i = 0; i < arr.length; i++) if (/^data:image/.test(arr[i] || '')) { arr[i] = await attStore(arr[i]); n++; } };
  try {
    for (const c of S.certs || []) await fix(c.photos);
    const I = IS(); for (const m of I.machines) { for (const s of m.svc || []) await fix(s.photos); for (const b of m.buys || []) await fix(b.photos); }
    for (const w of I.wk || []) await fix(w.photos); for (const r of I.recs || []) await fix(r.photos);
    S._attMig = 1; save(); if (n) console.log('attachments moved to files:', n);
  } catch (e) { console.error(e); }
}
setTimeout(attMigrate, 6000);

/* ---------- §11 sites ---------- */
const SITES = () => (Array.isArray(S.sites) && S.sites.length ? S.sites : (S.sites = ['Үйлдвэр', 'Оффис']));
const mySite = () => localStorage.getItem('kh-site') || '';
const siteOf = it => (it && it.site) || SITES()[0];
const siteSel = (v, attr, all) => `<select ${attr}>${all ? `<option value="">${all}</option>` : ''}${SITES().map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
/* nesting sees only this computer's site (when set) */
{ const _np = nlPlates; nlPlates = function (mat, thk) { const L = _np(mat, thk), my = mySite(); return my ? L.filter(p => siteOf(p.it) === my) : L; }; }
/* warehouse side: site filter + «this computer» */
{ const _ws = renderWhSide;
  renderWhSide = function () {
    const r = _ws.apply(this, arguments);
    const side = $('#stockSide') || ($$('[data-sk]')[0] || {}).closest?.('aside'); const list = $$('[data-sk]');
    if (SK.site) list.forEach(e => { const it = stkFind(e.dataset.sk); if (it && siteOf(it) !== SK.site) e.style.display = 'none'; });
    const anchor = list[0] && list[0].parentNode; if (anchor && !$('#skSite')) anchor.insertAdjacentHTML('beforebegin', `<div class="op-site" id="skSite"><label>📍 ${siteSel(SK.site || '', 'id="skSiteSel"', 'Бүх байршил')}</label><label title="Энэ компьютер хаана байрладаг вэ — өрөлт, өглөөний үзлэгт ашиглана">💻 ${siteSel(mySite(), 'id="skMy"', '— энэ компьютер —')}</label></div>`);
    const s1 = $('#skSiteSel'), s2 = $('#skMy'); if (s1) s1.onchange = () => { SK.site = s1.value; renderWh(); }; if (s2) s2.onchange = () => { localStorage.setItem('kh-site', s2.value); toast(s2.value ? `Энэ компьютер: ${s2.value}` : 'Байршил арилгалаа'); renderWh(); };
    return r;
  };
}
/* item page: site + transfer between sites */
{ const _wm = renderWhMain;
  renderWhMain = function (el) {
    const r = _wm.apply(this, arguments); const it = el && stkFind(SK.sel); if (!it) return r;
    const h = el.querySelector('.dhead'); if (!h) return r;
    h.insertAdjacentHTML('afterend', `<div class="op-sitebar">📍 Байршил: ${siteSel(siteOf(it), 'id="opItSite"')} <button class="btn sm" id="opXfer">⇄ Нөгөө байршил руу шилжүүлэх</button><span class="muted">${SITES().filter(x => x !== siteOf(it)).map(x => { const tw = opTwin(it, x); return tw ? `${esc(x)}: ${tw.qty} ${esc(tw.unit)}` : ''; }).filter(Boolean).join(' · ')}</span></div>`);
    el.querySelector('#opItSite').onchange = e => { it.site = e.target.value; if (it.rem) { const rm = S.remnants.find(z => z.id === it.rem); if (rm) rm.site = it.site; } save(); renderWh(); };
    el.querySelector('#opXfer').onclick = () => opXfer(it);
    return r;
  };
}
const opTwin = (it, site) => stk().find(x => x !== it && !x.rem && x.cat === it.cat && x.name === it.name && String(x.mat) === String(it.mat) && +x.thk === +it.thk && String(x.size) === String(it.size) && siteOf(x) === site);
function opXfer(it) {
  const from = siteOf(it), others = SITES().filter(x => x !== from); if (!others.length) return;
  const d = document.createElement('div'); d.className = 'skdlg';
  d.innerHTML = `<div class="skbox"><h3>⇄ Байршил шилжүүлэх</h3><p class="muted">${esc(stkName(it))} · ${esc(from)}-д ${it.qty} ${esc(it.unit)}</p>
    <div class="jgrid"><label class="fld">Хаашаа${siteSel(others[0], 'id="opxTo"')}</label><label class="fld">Тоо<input id="opxQ" type="number" step="any" class="mono" value="${it.rem ? 1 : it.qty}"${it.rem ? ' disabled' : ''}></label></div>
    <label class="fld">Тайлбар<input id="opxN" placeholder="Машин, жолооч…"></label><div class="addrow"><button class="btn primary" id="opxOk">Шилжүүлэх</button><button class="btn ghost" id="opxX">Болих</button></div></div>`;
  document.body.appendChild(d);
  d.querySelector('#opxX').onclick = () => d.remove();
  d.querySelector('#opxOk').onclick = () => {
    const to = d.querySelector('#opxTo').value, q = +d.querySelector('#opxQ').value, note = d.querySelector('#opxN').value.trim();
    if (it.rem) { it.site = to; const rm = S.remnants.find(z => z.id === it.rem); if (rm) rm.site = to; stkMoves().unshift({ id: uid(), date: today(), item: it.id, type: 'adj', qty: 0, after: it.qty, price: +it.price || 0, job: '', note: `Шилжүүлэг ${from} → ${to}${note ? ' · ' + note : ''}` }); }
    else {
      if (!(q > 0) || q > +it.qty) { toast('Тоо буруу'); return; }
      let tw = opTwin(it, to); if (!tw) { const c = JSON.parse(JSON.stringify(it)); delete c.id; c.qty = 0; c.site = to; c.min = 0; tw = stkNew(c); }
      stkMove(it, 'out', q, { note: `Шилжүүлэг → ${to}${note ? ' · ' + note : ''}` }); stkMove(tw, 'in', q, { price: +it.price || 0, note: `Шилжүүлэг ← ${from}${note ? ' · ' + note : ''}` });
    }
    save(); d.remove(); renderWh(); toast(`${from} → ${to} шилжүүллээ`);
  };
}
/* inspection side list: filter by site */
{ const _is = renderInspSide;
  renderInspSide = function () {
    const r = _is.apply(this, arguments); const el = $('#iList'); if (!el) return r;
    if (IN2.site) el.querySelectorAll('.jitem[data-id]').forEach(e => { const m = imach(e.dataset.id); if (m && (eqI(m).info.site || SITES()[0]) !== IN2.site) e.style.display = 'none'; });
    if (!$('#iSite')) el.insertAdjacentHTML('beforebegin', `<div class="op-site" id="iSite"><label>📍 ${siteSel(IN2.site || '', 'id="iSiteSel"', 'Бүх байршил')}</label><label title="Өглөөний 09:00 асуулга зөвхөн энэ байршлын тоногийг асууна">💻 ${siteSel(mySite(), 'id="iMy"', '— энэ компьютер —')}</label></div>`);
    const a = $('#iSiteSel'), b = $('#iMy'); if (a) a.onchange = () => { IN2.site = a.value; renderInsp(); }; if (b) b.onchange = () => { localStorage.setItem('kh-site', b.value); toast(b.value ? `Энэ компьютер: ${b.value}` : 'Байршил арилгалаа'); renderInsp(); };
    return r;
  };
}

/* ---------- §3 nesting limited to the shelf ---------- */
{ const _bj = buildJob;
  buildJob = function () {
    const out = _bj.apply(this, arguments); if (!S.stockOnly) return out;
    out.job.groups.forEach(g => {
      const pl = nlPlates(g.mat, g.thk).filter(p => p.qty >= 1); if (!pl.length) return;
      const keep = (g.stock.rems || []).filter(r => !String(r.id).startsWith('STK:'));
      g.stock.rems = keep.concat(pl.map(p => ({ id: 'STK:' + p.it.id, L: p.L, W: p.W, qty: Math.floor(p.qty), shape: null })));
      g.stock.std = [];
    });
    return out;
  };
}
{ const _eb = explodeBlocks;
  explodeBlocks = function (only) {
    const r = _eb.apply(this, arguments);
    (only ? [only] : (R && R.raw) || []).forEach(g => (g.sheets || []).forEach(s => { if (String(s.remId || '').startsWith('STK:')) { s.stk = s.remId.slice(4); s.kind = 'std'; delete s.remId; } }));
    return r;
  };
}
/* parts that did not fit (shelf ran out) → extra sheets to order */
{ const _rr = nlResRows;
  nlResRows = function () {
    const G = _rr.apply(this, arguments);
    G.forEach(x => { const un = Object.entries(x.g.unplaced || {}).filter(([, n]) => n > 0); if (!un.length) return;
      const area = un.reduce((a, [id, n]) => a + ((R.parts.get(id) || {}).info || { area: 0 }).area * n, 0), pl = nlPlates(x.g.mat, x.g.thk), z = pl[0] || stockStd()[0] || { L: 6000, W: 1500 };
      x.extra = { n: un.reduce((a, [, n]) => a + n, 0), sheets: Math.max(1, Math.ceil(area / (z.L * z.W * 0.75))), z: { L: z.L, W: z.W }, it: pl[0] && pl[0].it }; });
    return G;
  };
}
{ const _rh = nlResHTML;
  nlResHTML = function () {
    const h = _rh.apply(this, arguments); if (!h) return h;
    const X = nlResRows().filter(x => x.extra); if (!X.length) return h;
    const msg = `<div class="warnbox wb-warn op-extra">📦 Агуулахын лист хүрэлцсэнгүй: ${X.map(x => `<b>${esc(x.g.mat)} ${x.g.thk}мм</b> — ${x.extra.n} парт багтаагүй, ≈${x.extra.sheets} лист ${nlKey(x.extra.z.L, x.extra.z.W)} нэмж захиална`).join('; ')} <button class="btn sm" data-nlrpo="1">🛒 PO үүсгэх</button></div>`;
    return h.replace('<div class="tblwrap">', msg + '<div class="tblwrap">');
  };
}
{ const _rp = nlResPO;
  nlResPO = function () {
    const X = nlResRows().filter(x => x.extra || x.rows.some(r => r.short)); if (!X.length) return _rp.apply(this, arguments);
    const jid = nlJobId(), L = [];
    X.forEach(x => { x.rows.filter(r => r.short).forEach(r => L.push(nlPoLine(x.g.mat, x.g.thk, r.z, r.short, r.it, jid))); if (x.extra) L.push(nlPoLine(x.g.mat, x.g.thk, x.extra.z, x.extra.sheets, x.extra.it, jid)); });
    nlPO(L, `Өрөлт ${S.jobName || ''}: дутуу лист`);
  };
}

/* ---------- §8 preventive maintenance ---------- */
const PM_TPL = [['Хөдөлгүүрийн тос солих', 0, 250], ['Тосны шүүр солих', 0, 250], ['Түлшний шүүр солих', 0, 500], ['Агаар шүүр солих', 0, 500], ['Гидравлик тос солих', 0, 2000], ['Гидравлик шүүр солих', 0, 1000], ['Редукторын тос солих', 180, 0], ['Тосолгоо (смазка)', 7, 0], ['Тросс, дэгээ шалгах', 30, 0], ['Тоормос шалгах', 30, 0], ['Цахилгаан самбар цэвэрлэх', 90, 0], ['Лазерын линз, хошуу шалгах', 7, 0], ['Чиллерийн ус солих', 90, 0], ['Дугуйн даралт, элэгдэл', 30, 0]];
const pmL = m => (eqI(m).pm = Array.isArray(m.pm) ? m.pm : []);
function pmDue(m, t) {
  const f = eqI(m).info, nD = +t.days > 0 ? (t.lastD ? addDays(t.lastD, +t.days) : today()) : null, nH = +t.hours > 0 ? (+t.lastH || 0) + (+t.hours) : null;
  const dl = nD ? dDiff(nD, today()) : null, hl = nH != null ? nH - (+f.meter || 0) : null;
  const st = (dl != null && dl < 0) || (hl != null && hl < 0) ? 'over' : (dl != null && dl <= Math.max(2, (+t.days) * 0.15)) || (hl != null && hl <= Math.max(10, (+t.hours) * 0.1)) ? 'soon' : 'ok';
  return { nD, nH, dl, hl, st };
}
const pmTxt = (m, d) => [d.nD ? `${d.nD}${d.dl != null ? ` (${d.dl < 0 ? Math.abs(d.dl) + ' хоног хэтэрсэн' : d.dl + ' хоног'})` : ''}` : '', d.nH != null ? `${nf(d.nH)} ${eqI(m).info.unit || 'мото цаг'} (${d.hl < 0 ? nf(-d.hl) + ' хэтэрсэн' : nf(d.hl) + ' үлдсэн'})` : ''].filter(Boolean).join(' · ');
function pmCard(m) {
  const P = pmL(m), parts = stk().filter(it => ['part', 'cons', 'other'].includes(it.cat) || /шүүр|тос|подшипник|холхивч|сэлбэг|filter|oil/i.test(it.name));
  return `<div class="jcard op-pm"><div class="bcard-h">🗓 Урьдчилсан засвар үйлчилгээ (PM) <span class="sp"></span><button class="btn sm" id="pmAdd">+ Ажил</button></div><div class="jbody">
    <div class="e2-tpl"><small>Загвар:</small>${PM_TPL.map((t, i) => `<button class="nl-chip" data-pmt="${i}">${esc(t[0])}</button>`).join('')}</div>
    ${P.length ? `<div class="tblwrap"><table class="dt eq-t"><thead><tr><th>Ажил</th><th style="width:70px">Хоног</th><th style="width:80px">Заалт</th><th style="width:130px">Сүүлд</th><th style="width:80px">Сүүлийн заалт</th><th style="width:170px">Сэлбэг (агуулах)</th><th style="width:56px">Тоо</th><th>Дараагийн</th><th style="width:96px"></th></tr></thead><tbody>
      ${P.map((t, i) => { const d = pmDue(m, t), it = t.stk && stkFind(t.stk); return `<tr class="pm-${d.st}"><td><input data-pmk="${i}.task" value="${esc(t.task)}"></td><td><input type="number" data-pmk="${i}.days" value="${esc(t.days || '')}"></td><td><input type="number" data-pmk="${i}.hours" value="${esc(t.hours || '')}"></td><td><input type="date" data-pmk="${i}.lastD" value="${esc(t.lastD || '')}"></td><td><input type="number" data-pmk="${i}.lastH" value="${esc(t.lastH || '')}"></td>
        <td><select data-pmk="${i}.stk"><option value="">—</option>${parts.map(p => `<option value="${p.id}"${p.id === t.stk ? ' selected' : ''}>${esc(stkName(p))} (${p.qty})</option>`).join('')}</select></td><td><input type="number" step="any" data-pmk="${i}.qty" value="${esc(t.qty || '')}"></td>
        <td><span class="pill ${d.st === 'over' ? 'late' : d.st === 'soon' ? 'qst-sent' : 'st-done'}">${d.st === 'over' ? 'хэтэрсэн' : d.st === 'soon' ? 'ойртсон' : 'хэвийн'}</span> <small>${esc(pmTxt(m, d))}</small>${it && +t.qty > +it.qty ? ' <small class="late">сэлбэг дутуу</small>' : ''}</td>
        <td><button class="btn sm" data-pmdone="${i}">✓ Хийсэн</button><button class="x" data-pmdel="${i}">×</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">Тос, шүүр солих, тосолгоо зэрэг давтамжтай ажлуудаа загвараас нэмнэ. Сэлбэгийг агуулахын бараатай холбовол «Хийсэн» дарахад агуулахаас хасагдаж, дуусах гэж буй сэлбэг худалдан авалтын хэрэгцээнд орно.</p>'}</div></div>`;
}
function pmDone(m, i) {
  const t = pmL(m)[i], f = m.info, it = t.stk && stkFind(t.stk), q = +t.qty || 0;
  if (it && q > 0) { if (+it.qty < q && !confirm(`${stkName(it)} агуулахад ${it.qty} байна (${q} хэрэгтэй). Үргэлжлүүлэх үү?`)) return; stkMove(it, 'out', Math.min(q, Math.max(0, +it.qty)), { note: `ТҮ: ${m.name} — ${t.task}` }); }
  const s = { id: uid(), type: 'svc', date: today(), meter: +f.meter || '', by: S.me || '', cost: it ? Math.round(q * (+it.price || 0)) : 0, desc: t.task + ' (PM)', parts: it ? `${stkName(it)} × ${q}` : '', photos: [] };
  m.svc.push(s); IS().logs.push({ mid: m.id, date: s.date, next: +t.days ? addDays(s.date, +t.days) : '', desc: `Үйлчилгээ: ${s.desc}${s.parts ? ' · ' + s.parts : ''}`, by: s.by, eq: s.id });
  t.lastD = today(); if (+f.meter) t.lastH = +f.meter; save(); toast(`✓ ${t.task} — бүртгэгдлээ`);
}
/* PM parts due in 30 days → purchasing needs */
{ const _pn = poNeeds;
  poNeeds = function () {
    const R0 = _pn.apply(this, arguments), add = {};
    IS().machines.forEach(m => pmL(m).forEach(t => { if (!t.stk || !(+t.qty > 0)) return; const d = pmDue(m, t); if (d.st === 'ok' && !((d.dl != null && d.dl <= 30) || (d.hl != null && d.hl <= Math.max(50, (+t.hours) * 0.2)))) return; const a = add[t.stk] = add[t.stk] || { q: 0, why: [] }; a.q += +t.qty; a.why.push(`PM: ${m.name} — ${t.task}`); }));
    const oo = typeof poOnOrder === 'function' ? poOnOrder() : {};
    Object.entries(add).forEach(([id, a]) => { const it = stkFind(id); if (!it) return; let r = R0.find(x => x.it.id === id);
      if (r) { r.req += a.q; r.why = r.why.concat(a.why); r.short = Math.max(0, Math.round((r.req + r.min - r.have - r.ord) * 1000) / 1000); r.sug = Math.max(r.sug, r.short); }
      else { const have = +it.qty || 0, ord = oo[id] || 0, short = Math.max(0, a.q + (+it.min || 0) - have - ord); if (short > 0) R0.push({ it, have, ord, req: a.q, min: +it.min || 0, short, sug: short, why: a.why }); } });
    return R0;
  };
}

/* ---------- §9 downtime + OEE ---------- */
const DOWN_R = ['Эвдрэл', 'Төлөвлөгөөт засвар', 'Материалгүй', 'Оператор байхгүй', 'Цахилгаан тасалдсан', 'Тохируулга / бэлтгэл', 'Бусад'];
const downL = m => (eqI(m).down = Array.isArray(m.down) ? m.down : []);
const nowLocal = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const tms = s => new Date(s).getTime();
function oeeOf(m, month) {
  const sh = +(S.insp && S.insp.shiftH) || 8, st = +(S.insp && S.insp.shiftS) || 9, [y, mo] = month.split('-').map(Number), nd = new Date(y, mo, 0).getDate(), cur = today().slice(0, 7);
  let plan = 0, down = 0; const D = downL(m);
  for (let d = 1; d <= nd; d++) { const ds = `${month}-${String(d).padStart(2, '0')}`; if (month === cur && ds > today()) break; if (typeof mfOff === 'function' && mfOff(ds)) continue;
    const a = new Date(y, mo - 1, d, st).getTime(), b = a + sh * 3.6e6; plan += sh;
    D.forEach(x => { const f = tms(x.from), t = x.to ? tms(x.to) : Date.now(); const o = Math.min(b, t) - Math.max(a, f); if (o > 0) down += o / 3.6e6; }); }
  const sv = eqI(m).svc.filter(s => (s.date || '').startsWith(month) && +s.down > 0 && !D.some(x => (x.from || '').startsWith(s.date))).reduce((a, s) => a + (+s.down), 0); down += sv;
  const A = plan ? Math.max(0, 1 - down / plan) : null, wc = eqI(m).info.wc;
  let pP = 0, pA = 0, qOk = 0, qN = 0;
  if (wc && typeof mos === 'function') mos().forEach(mo => (mo.ops || []).forEach(o => { if (o.mach !== wc || !(o.done || '').startsWith(month)) return; pP += opPlanH(o, mo); pA += opActH(o);
    (typeof qcs === 'function' ? qcs() : []).filter(q => q.mo === mo.id && q.op === o.id && q.res).forEach(q => { qN++; if (['pass', 'cond'].includes(q.res)) qOk++; }); }));
  const P = pA > 0 ? Math.min(1, pP / pA) : null, Q = qN ? qOk / qN : null, OEE = A == null ? null : A * (P ?? 1) * (Q ?? 1);
  return { plan, down, A, P, Q, OEE, pP, pA, qN, qOk, days: D.filter(x => (x.from || '').startsWith(month)).length };
}
const pc = v => v == null ? '—' : nf(v * 100, 1) + '%';
function oeeCard(m) {
  const mon = EQ.omon || today().slice(0, 7), o = oeeOf(m, mon), D = downL(m), open = D.find(x => !x.to), wcs = machines();
  const rows = D.filter(x => (x.from || '').startsWith(mon) || !x.to).sort((a, b) => b.from.localeCompare(a.from));
  return `<div class="jcard op-oee"><div class="bcard-h">⏱ Зогсолт ба OEE <span class="sp"></span><input type="month" id="oeeMon" value="${mon}" class="inp" style="width:auto"></div><div class="jbody">
    <div class="op-run ${open ? 'down' : 'up'}">${open ? `⛔ ЗОГССОН — ${esc(open.reason)} · ${esc(open.from.replace('T', ' '))}-аас <button class="btn primary sm" id="dnEnd">▶ Ажиллаж эхэллээ</button>` : `✅ Ажиллаж байна <select id="dnR">${DOWN_R.map(r => `<option>${r}</option>`).join('')}</select><button class="btn sm" id="dnStart">⛔ Зогслоо</button>`}</div>
    <div class="op-oeek">${[['OEE', o.OEE], ['Бэлэн байдал', o.A], ['Гүйцэтгэл', o.P], ['Чанар', o.Q]].map(([k, v], i) => `<div class="${i ? '' : 'big'}"><b>${pc(v)}</b><small>${k}</small><i style="width:${v == null ? 0 : Math.round(v * 100)}%"></i></div>`).join('')}</div>
    ${engRes([['Төлөвлөсөн ажлын цаг', `${nf(o.plan, 0)} цаг`], ['Зогсолт', `${nf(o.down, 1)} цаг · ${o.days} удаа`], ['Үйлдвэрлэлийн гүйцэтгэл (төл./бодит)', o.pA ? `${nf(o.pP, 1)} / ${nf(o.pA, 1)} цаг` : 'холбосон ажлын байраар MO алга'], ['Чанарын шалгалт', o.qN ? `${o.qOk}/${o.qN} тэнцсэн` : '—']])}
    <div class="jgrid"><label class="fld">Үйлдвэрлэлийн ажлын байр<select id="oeeWc"><option value="">— холбоогүй —</option>${wcs.map(w => `<option value="${w.id}"${w.id === m.info.wc ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label><label class="fld">Ээлжийн эхлэх цаг<input id="oeeS" type="number" value="${+(S.insp && S.insp.shiftS) || 9}" class="mono"></label><label class="fld">Ээлжийн урт, цаг<input id="oeeH" type="number" value="${+(S.insp && S.insp.shiftH) || 8}" class="mono"></label></div>
    ${rows.length ? `<div class="tblwrap"><table class="dt eq-t"><thead><tr><th>Эхэлсэн</th><th>Дууссан</th><th>Шалтгаан</th><th>Тэмдэглэл</th><th class="r">Цаг</th><th></th></tr></thead><tbody>${rows.map(x => `<tr><td><input type="datetime-local" data-dnk="${x.id}.from" value="${esc(x.from)}"></td><td><input type="datetime-local" data-dnk="${x.id}.to" value="${esc(x.to || '')}"></td><td><select data-dnk="${x.id}.reason">${DOWN_R.map(r => `<option${r === x.reason ? ' selected' : ''}>${r}</option>`).join('')}</select></td><td><input data-dnk="${x.id}.note" value="${esc(x.note || '')}"></td><td class="r num">${nf(((x.to ? tms(x.to) : Date.now()) - tms(x.from)) / 3.6e6, 1)}</td><td><button class="x" data-dndel="${x.id}">×</button></td></tr>`).join('')}</tbody></table></div>` : ''}
    <p class="note">OEE = Бэлэн байдал (зогсолтгүй цаг) × Гүйцэтгэл (MO-ийн төлөвлөсөн/бодит цаг) × Чанар (тэнцсэн шалгалт). Ням гараг амралт. Дэлхийн жишиг ≈ 85%.</p></div></div>`;
}
{ const _ib = eqInfoBody; eqInfoBody = function (m) { return _ib.apply(this, arguments) + `<div class="op-stack">${pmCard(m)}<div class="eq-grid">${oeeCard(m)}${qrCard(m)}</div></div>`; }; }
{ const _bi = eqBindInfo;
  eqBindInfo = function (el, m) {
    _bi.apply(this, arguments); const re = () => renderInspMain();
    el.querySelectorAll('[data-pmt]').forEach(b => b.onclick = () => { const t = PM_TPL[+b.dataset.pmt]; pmL(m).push({ id: uid(), task: t[0], days: t[1] || '', hours: t[2] || '', lastD: today(), lastH: +m.info.meter || '', stk: '', qty: '' }); save(); re(); });
    const pa = el.querySelector('#pmAdd'); if (pa) pa.onclick = () => { pmL(m).push({ id: uid(), task: '', days: 30, hours: '', lastD: today(), lastH: +m.info.meter || '' }); save(); re(); };
    el.querySelectorAll('[data-pmk]').forEach(i => i.onchange = () => { const [k, f] = i.dataset.pmk.split('.'); pmL(m)[+k][f] = i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value; save(); if (f !== 'task') re(); });
    el.querySelectorAll('[data-pmdone]').forEach(b => b.onclick = () => { pmDone(m, +b.dataset.pmdone); re(); });
    el.querySelectorAll('[data-pmdel]').forEach(b => b.onclick = () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '?'; return; } pmL(m).splice(+b.dataset.pmdel, 1); save(); re(); });
    const om = el.querySelector('#oeeMon'); if (om) om.onchange = () => { EQ.omon = om.value; re(); };
    const ds = el.querySelector('#dnStart'); if (ds) ds.onclick = () => { downL(m).push({ id: uid(), from: nowLocal(), to: '', reason: el.querySelector('#dnR').value, note: '' }); save(); re(); toast(`${m.name} — зогсолт бүртгэгдлээ`); };
    const de = el.querySelector('#dnEnd'); if (de) de.onclick = () => { const o = downL(m).find(x => !x.to); if (o) o.to = nowLocal(); save(); re(); };
    el.querySelectorAll('[data-dnk]').forEach(i => i.onchange = () => { const [id, f] = i.dataset.dnk.split('.'); const x = downL(m).find(z => z.id === id); if (x) { x[f] = i.value; save(); re(); } });
    el.querySelectorAll('[data-dndel]').forEach(b => b.onclick = () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '?'; return; } m.down = downL(m).filter(x => x.id !== b.dataset.dndel); save(); re(); });
    const wc = el.querySelector('#oeeWc'); if (wc) wc.onchange = () => { m.info.wc = wc.value; save(); re(); };
    [['#oeeS', 'shiftS'], ['#oeeH', 'shiftH']].forEach(([s, k]) => { const i = el.querySelector(s); if (i) i.onchange = () => { IS()[k] = +i.value || (k === 'shiftH' ? 8 : 9); save(); re(); }; });
    qrBind(el, m);
  };
}
/* alerts: PM due, machine stopped */
{ const _ta = tbAlerts; tbAlerts = function () { const A = _ta.apply(this, arguments); try {
  IS().machines.forEach(m => { pmL(m).forEach(t => { const d = pmDue(m, t); if (d.st !== 'ok') A.push({ c: d.st === 'over' ? 'bad' : 'warn', ic: '🗓', t: `${m.name} — ${t.task}`, s: pmTxt(m, d), go: () => eqOpen(m.id, 'info') }); });
    const o = downL(m).find(x => !x.to); if (o) A.push({ c: 'bad', ic: '⛔', t: `${m.name} зогссон`, s: `${o.reason} · ${o.from.replace('T', ' ')}-аас`, go: () => eqOpen(m.id, 'info') }); });
} catch (e) { } return A; }; }
/* OEE in the inspection report (month / week) */
{ const _er = eqReport;
  eqReport = async function (mode, o, arch) {
    const _k = kdoc; let hooked = false;
    kdoc = async function (opt) { const D = await _k.apply(this, arguments); if (!hooked && /ҮЗЛЭГ, ЗАСВАРЫН ТАЙЛАН/.test(opt.title || '')) { hooked = true; const _sigs = D.sigs; D.sigs = function () { try { const ms = o.all ? IS().machines : [imach(o.mid)].filter(Boolean), mon = o.from.slice(0, 7);
      D.h2(`Зогсолт ба OEE — ${mon}`); D.table([{ t: 'Тоног' }, { t: 'Зогсолт, цаг', w: 26, a: 'r' }, { t: 'Бэлэн байдал', w: 26, a: 'r' }, { t: 'Гүйцэтгэл', w: 24, a: 'r' }, { t: 'Чанар', w: 20, a: 'r' }, { t: 'OEE', w: 20, a: 'r' }], ms.map(m => { const x = oeeOf(m, mon); return [m.name, nf(x.down, 1), pc(x.A), pc(x.P), pc(x.Q), pc(x.OEE)]; }));
      const pm = ms.flatMap(m => pmL(m).map(t => ({ m, t, d: pmDue(m, t) }))).filter(x => x.d.st !== 'ok'); if (pm.length) { D.h2('Хугацаа болсон урьдчилсан засвар үйлчилгээ'); D.table([{ t: 'Тоног', w: 50 }, { t: 'Ажил' }, { t: 'Дараагийн', w: 60 }], pm.map(x => [x.m.name, x.t.task, pmTxt(x.m, x.d)])); }
    } catch (e) { console.error(e); } return _sigs.apply(this, arguments); }; } return D; };
    try { return await _er.apply(this, arguments); } finally { kdoc = _k; }
  };
}

/* ---------- §10 job budget ↔ actual ---------- */
const BV_CAT = [['mat', 'Материал (+тээвэр)'], ['cons', 'Consumable'], ['labor', 'Ажиллах хүч'], ['equip', 'Тоног, үйлчилгээ'], ['other', 'Бусад']];
function jobBV(job) {
  let c = null, P = null, m = null; try { c = quoteCalc(job); P = progCalc(job); m = jobMoney(job); } catch (e) { return null; }
  const act = {}; XCATS.forEach(([k]) => act[k] = 0); job.prog.exp.forEach(e => { act[e.cat] = (act[e.cat] || 0) + expAmt(job, e); });
  const rows = BV_CAT.map(([k, n]) => { const pl = +(c.cat && c.cat[k]) || 0, ac = k === 'mat' ? act.mat + (act.trans || 0) : +act[k] || 0; return { k, n, pl, ac, d: ac - pl }; });
  const rem = job.prog.exp.filter(e => /^Үлдэгдэл буцаалт/.test(e.desc || '')).reduce((a, e) => a + expAmt(job, e), 0);
  const price = +m.price || 0, plan = +c.cost || 0, AC = +P.AC || 0, EAC = +P.EAC || Math.max(plan, AC), pct = (P.pct || 0);
  return { rows, rem, price, plan, AC, EAC, pct, profNow: price - Math.max(AC, plan * pct), profEnd: price - EAC, mEnd: price ? (price - EAC) / price : null, mPlan: price ? (price - plan) / price : null };
}
{ const _jm = jobMoneyHTML;
  jobMoneyHTML = function (job) {
    const h = _jm.apply(this, arguments); if (!h) return h; const B = jobBV(job); if (!B || !(B.plan || B.AC)) return h; const mx = Math.max(1, ...B.rows.map(r => Math.max(r.pl, r.ac)));
    return h + `<div class="jcard op-bv"><div class="bcard-h">💰 Төсөв ↔ гүйцэтгэл <span class="sp"></span><span class="pill ${B.mEnd != null && B.mEnd < 0 ? 'late' : B.mEnd != null && B.mPlan != null && B.mEnd < B.mPlan - 0.05 ? 'qst-sent' : 'st-done'}">эцсийн таамаг ${B.mEnd == null ? '—' : nf(B.mEnd * 100, 1) + '%'}</span></div><div class="jbody">
      <div class="op-bvrows">${B.rows.filter(r => r.pl || r.ac).map(r => `<div class="op-bvr"><span>${r.n}</span><div class="op-bvb"><i class="pl" style="width:${r.pl / mx * 100}%"></i><i class="ac ${r.ac > r.pl * 1.05 && r.pl ? 'over' : ''}" style="width:${r.ac / mx * 100}%"></i></div><b class="num">${money(r.ac)}</b><small class="num ${r.d > 0 && r.pl ? 'late' : ''}">/ ${money(r.pl)}${r.pl ? ` (${r.d > 0 ? '+' : ''}${nf(r.d / r.pl * 100, 0)}%)` : ''}</small></div>`).join('')}</div>
      ${engRes([['Гүйцэтгэл', `${nf(B.pct * 100, 0)}%`], ['Бодит зардал / төсөв', `${money(B.AC)} / ${money(B.plan)} ₮`], ['Дуусахад гарах зардал (EAC)', `${money(B.EAC)} ₮`], ['Эцсийн ашиг (таамаг)', `<b class="${B.profEnd < 0 ? 'late' : ''}">${money(B.profEnd)} ₮</b>`], ...(B.rem ? [['Үлдэгдэл буцаалт (материалаас хасагдсан)', `${money(B.rem)} ₮`]] : [])])}
      <p class="note">Зураасны саарал — төсөв, өнгөтэй — бодит. Бодит зардал: агуулахын олголт, MO-ийн ажлын цаг, бусад зардал автоматаар орно.</p></div></div>`;
  };
}
/* remnants saved from a job lower its material cost */
{ const _sr = siSaveRems;
  siSaveRems = function (g, job) {
    const saved = _sr.apply(this, arguments);
    if (job && saved.length) { jx(job); saved.forEach(r => { const it = r.stk && stkFind(r.stk), v = it ? Math.round(+it.price || 0) : 0; if (v > 0) job.prog.exp.push({ date: today(), cat: 'mat', stage: '', desc: `Үлдэгдэл буцаалт ${r.no} (${r.L}×${r.W})`, hours: '', amount: -v }); }); }
    return saved;
  };
}
/* finished job → final result in the log */
{ const _jl = jobLog;
  jobLog = function (msg, job) {
    const r = _jl.apply(this, arguments);
    try { if (/→ Дууссан/.test(String(msg))) { const j = job || findJob(S.activeJob); const B = j && jobBV(j); if (B && B.price) { const prof = B.price - (B.AC || B.plan); _jl(`💰 Эцсийн дүн: гэрээ ${money(B.price)} ₮ · зардал ${money(B.AC || B.plan)} ₮ (төсөв ${money(B.plan)}) · ашиг ${money(prof)} ₮ (${nf(prof / B.price * 100, 1)}%)`, j); toast(`${j.no}: ашиг ${money(prof)} ₮ (${nf(prof / B.price * 100, 1)}%)`, 6000); } } } catch (e) { }
    return r;
  };
}

/* ---------- §5 QR sticker per machine → phone inspection ---------- */
async function eqQrUrl(m) {
  try { if (!(window.kh && window.kh.linkInfo)) return ''; const I = await window.kh.linkInfo(); if (!I.mobile || !I.token || !(I.ips || []).length) return ''; if (!window.qrcode) { try { await loadScript('vendor/qrcode.js'); } catch (e) { } }
    return `http://${I.ips[0]}:${I.port}/m?t=${encodeURIComponent(I.token)}&mid=${encodeURIComponent(m.id)}`; } catch (e) { return ''; }
}
function qrCard(m) { return `<div class="jcard op-qr"><div class="bcard-h">📱 QR — утсаар үзлэг</div><div class="jbody"><div class="op-qrb"><canvas id="qrCv" width="300" height="300"></canvas><div><p>Тоног дээр наасан QR-ыг утсаар уншуулахад энэ тоногийн өдөр тутмын үзлэг шууд нээгдэж, камераар зураг авч хавсаргана.</p><p class="muted" id="qrMsg">Ачаалж байна…</p><div class="addrow"><button class="btn primary sm" id="qrOne">Энэ тоногийн шошго PDF</button><button class="btn sm" id="qrAll">Бүх тоногийн шошго PDF</button></div></div></div></div></div>`; }
function qrBind(el, m) {
  const cv = el.querySelector('#qrCv'); if (!cv) return;
  eqQrUrl(m).then(u => { const msg = el.querySelector('#qrMsg'); if (!u || !window.qrcode) { msg.innerHTML = 'Утасны холболт асаагүй байна — <b>Холболт → Утсаар нэвтрэх</b> хэсгээс асаана уу (утас, компьютер нэг Wi-Fi сүлжээнд).'; cv.style.display = 'none'; return; } const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 300); drawQR(x, u, 10, 10, 280); msg.textContent = u.replace(/t=[^&]+/, 't=•••'); });
  el.querySelector('#qrOne').onclick = () => qrPdf([m]); el.querySelector('#qrAll').onclick = () => qrPdf(IS().machines);
}
async function qrPdf(ms) {
  const urls = []; for (const m of ms) urls.push(await eqQrUrl(m)); if (!urls[0] || !window.qrcode) { toast('Утасны холболтыг асаана уу (Холболт → Утсаар нэвтрэх)', 5000); return; }
  await logoImg(); const per = 6, imgs = [];
  for (let p = 0; p < ms.length; p += per) imgs.push({ url: await pageImg(false, x => { ms.slice(p, p + per).forEach((m, i) => { const c = i % 2, r = Math.floor(i / 2), X = 12 + c * 96, Y = 12 + r * 92, W = 90, H = 86;
    x.strokeStyle = '#94a3b8'; x.setLineDash([1.5, 1.5]); x.lineWidth = 0.2; x.strokeRect(X, Y, W, H); x.setLineDash([]); x.fillStyle = '#e0650f'; x.fillRect(X, Y, W, 9);
    x.fillStyle = '#fff'; x.font = `700 4px ${DF}`; x.fillText('ӨДӨР ТУТМЫН ҮЗЛЭГ', X + 3, Y + 6); x.fillStyle = '#141a20'; x.font = `700 4.4px ${DF}`; x.fillText(`${m.no} · ${m.name}`.slice(0, 30), X + 3, Y + 15); x.font = `3px ${DF}`; x.fillStyle = '#5c6773'; x.fillText(String(m.model || '').slice(0, 40), X + 3, Y + 19.5);
    drawQR(x, urls[p + i], X + 3, Y + 22, 52); x.fillStyle = '#141a20'; x.font = `3px ${DF}`; ['Утасны камераар', 'уншуулна.', '', 'Ажил эхлэхийн', 'өмнө бөглөнө.', '', 'Kh International'].forEach((t, k) => x.fillText(t, X + 58, Y + 28 + k * 4.4)); }); }), alias: 'q' + p });
  pdfImgs(imgs, false, ms.length > 1 ? 'Тоног_QR_шошго' : `${ms[0].no}_QR_шошго`);
}
/* phone inspection: photos come along */
{ const _mi = MOB.insp;
  MOB.insp = async function (b) { const ph = []; for (const u of (b.photos || []).slice(0, 6)) ph.push(await attStore(u)); const r = _mi.call(this, b); const I = IS(), rec = I.recs.find(x => x.id === r.id); if (ph.length && rec) { rec.photos = (rec.photos || []).concat(ph).slice(-12); save(); } return r; };
}
