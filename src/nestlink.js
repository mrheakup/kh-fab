/* ================= Kh International — nesting ↔ material ↔ warehouse ↔ remnant ↔ certificate =================
   One place that ties the cutting program to what is on the shelf:
   · «Материалын хангамж» box in the nest side panel — per material/thickness: need, plates in stock, remnants, heats
   · «Зөвхөн агуулахад байгаа листээр» — nest only on sheet sizes the warehouse has
   · after a run: sheets needed vs. stock, one-click issue (stock out + heat trace + remnants) or PO for the shortage
   · warehouse plate page → «Өрөлтөд ашиглах»
   · animation: live overlay while workers run, then a replay of the best layout being placed part by part */
const NL = { anim: null, lastR: null };
const nlNorm = s => String(s || '').toUpperCase().replace(/[\s\-_]/g, '').replace('HARDOX', 'HX');
const nlMatEq = (a, b) => { a = nlNorm(a); b = nlNorm(b); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); };
function nlSize(it) {
  const m = String((it.size || '') + ' ' + (it.name || '')).match(/(\d+(?:[.,]\d+)?)\s*[×xX*хХ]\s*(\d+(?:[.,]\d+)?)/);
  if (!m) return null; const a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.');
  return a > 50 && b > 50 ? { L: Math.max(a, b), W: Math.min(a, b) } : null;
}
/* plates on the shelf for one material + thickness */
function nlPlates(mat, thk) {
  return (typeof stk === 'function' ? stk() : []).filter(it => it.cat === 'plate' && nlMatEq(it.mat || it.name, mat) && Math.abs(+it.thk - +thk) < 0.01)
    .map(it => ({ it, ...(nlSize(it) || { L: 0, W: 0 }), qty: Math.max(0, +it.qty || 0) })).filter(p => p.L > 0).sort((a, b) => b.L * b.W - a.L * a.W);
}
const nlRems = (mat, thk) => (S.remnants || []).filter(r => r.mat === mat && +r.thk === +thk && r.qty > 0);
const nlCerts = (mat, thk) => (S.certs || []).filter(c => nlMatEq(c.mat, mat) && +c.thk === +thk && (+c.qty || 0) - (+c.used || 0) > 0).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
const nlBySize = L => { const M = new Map(); L.forEach(p => { const k = nlKey(p.L, p.W), o = M.get(k); if (o) { o.qty += p.qty; if (!o.it.qty && p.qty) o.it = p.it; } else M.set(k, { ...p }); }); return [...M.values()]; };
const nlByHeat = L => { const M = new Map(); L.forEach(c => { const o = M.get(c.heat); if (o) { o.qty += +c.qty || 0; o.used += +c.used || 0; } else M.set(c.heat, { ...c, qty: +c.qty || 0, used: +c.used || 0 }); }); return [...M.values()]; };
const nlKey = (L, W) => `${Math.max(L, W)}×${Math.min(L, W)}`;
/* need per material group of the current part list */
function nlGroups() {
  const G = new Map();
  (S.parts || []).forEach(p => {
    if (!(p.qty > 0)) return; const k = p.mat + '|' + p.thk;
    if (!G.has(k)) G.set(k, { key: k, mat: p.mat, thk: +p.thk, n: 0, pcs: 0, area: 0 });
    const g = G.get(k), inf = partInfo(p); g.n++; g.pcs += p.qty; g.area += inf.area * p.qty;
  });
  return [...G.values()].map(g => {
    const plates = nlPlates(g.mat, g.thk), rems = nlRems(g.mat, g.thk), certs = nlCerts(g.mat, g.thk);
    const rho = matOf(g.mat).rho || 7.85, kg = g.area * g.thk * rho / 1e6, eff = 0.78;
    const ref = plates[0] || stockStd()[0] || { L: 6000, W: 1500 };
    const est = Math.max(1, Math.ceil(g.area / (ref.L * ref.W * eff)));
    const haveA = plates.reduce((a, p) => a + p.qty * p.L * p.W, 0) * eff + rems.reduce((a, r) => a + r.qty * r.L * r.W, 0) * 0.6;
    const st = haveA >= g.area ? 'ok' : haveA > 0 ? 'part' : 'none';
    return { ...g, plates, rems, certs, kg, est, ref, st, short: st === 'ok' ? 0 : Math.max(1, Math.ceil((g.area - haveA) / (ref.L * ref.W * eff))) };
  });
}
const NL_ST = { ok: ['✓ Хүрэлцэнэ', 'nl-ok'], part: ['⚠ Дутуу', 'nl-part'], none: ['✕ Агуулахад алга', 'nl-none'] };
function nlSupplyHTML(where) {
  const G = nlGroups();
  const body = !G.length ? '<p class="nl-empty">Парт нэмэхэд материал бүрийн хэрэгцээ, агуулахын лист, үлдэгдэл, гэрчилгээг энд харуулна.</p>'
    : G.map(g => `<div class="nl-g ${NL_ST[g.st][1]}">
      <div class="nl-gt"><b>${esc(g.mat)} ${g.thk}мм</b><span class="nl-pill">${NL_ST[g.st][0]}</span></div>
      <div class="nl-meta">${g.n} парт · ${g.pcs} ш · ${nf(g.area / 1e6, 2)} м² · ${nf(g.kg, 0)} кг · ≈${g.est} лист ${nlKey(g.ref.L, g.ref.W)}</div>
      <div class="nl-chips">${nlBySize(g.plates).map(p => `<button class="nl-chip${p.qty ? '' : ' zero'}" data-nlwh="${p.it.id}" title="Агуулахын бараа нээх">📦 ${nlKey(p.L, p.W)} · <b>${p.qty}</b> ${esc(p.it.unit || 'ш')}</button>`).join('')
        }${g.rems.length ? `<button class="nl-chip" data-nltab="stock" title="Үлдэгдлийн жагсаалт">♻ ${g.rems.reduce((a, r) => a + r.qty, 0)} үлдэгдэл</button>` : ''
        }${nlByHeat(g.certs).slice(0, 3).map(c => `<button class="nl-chip cert" data-nlcert="${c.id}" title="Материалын гэрчилгээ">📜 ${esc(c.heat)} · ${Math.max(0, c.qty - c.used)}</button>`).join('')
        }${!g.plates.length && !g.rems.length ? '<span class="nl-no">Агуулахад энэ материал бүртгэлгүй</span>' : ''}</div>
      <div class="nl-act">${g.plates.length ? `<button class="btn sm" data-nluse="${esc(g.key)}">Агуулахын хэмжээг лист болгох</button>` : ''}${g.st !== 'ok' ? `<button class="btn sm ghost" data-nlpo="${esc(g.key)}">🛒 PO үүсгэх (${g.short} лист)</button>` : ''}</div>
    </div>`).join('');
  return `<div class="nl-box" data-where="${where}"><div class="nl-h"><span>🔗 Материалын хангамж</span><small>агуулах · үлдэгдэл · гэрчилгээ</small></div>${body}
    <label class="check nl-only"><input type="checkbox" data-nlonly ${S.stockOnly ? 'checked' : ''}><span>Зөвхөн агуулахад байгаа листийн хэмжээгээр өрөх</span></label></div>`;
}
function nlMount() {
  const put = (id, before, where) => { let el = document.getElementById(id); const ref = document.querySelector(before); if (!ref) return; if (!el) { el = document.createElement('div'); el.id = id; ref.parentNode.insertBefore(el, ref); } el.innerHTML = nlSupplyHTML(where); };
  put('nlSupplyP', '#tab-parts .hint', 'parts'); put('nlSupplyS', '#sheetNow', 'stock');
}
function nlGo(route) { if (typeof erpOn === 'function' && erpOn()) erpGo(route); else setModule(route.split(':')[0]); }
function nlOpenWh(id) { if (typeof SK !== 'undefined') SK.sel = id; nlGo('stock'); if (typeof renderWh === 'function') renderWh(); }
function nlOpenNestTab(t) { nlGo('nest'); const b = document.querySelector(`#nestSide .tabs button[data-tab="${t}"]`); if (b) b.click(); }
function nlUseSizes(sizes) {
  let first = -1;
  sizes.forEach(z => { let i = S.std.findIndex(s => nlKey(s.L, s.W) === nlKey(z.L, z.W)); if (i < 0) { S.std.push({ L: z.L, W: z.W, on: true }); i = S.std.length - 1; } else S.std[i].on = true; if (first < 0) first = i; });
  if (S.sheetMode === 'fixed' && first >= 0) S.fixedIdx = first;
  save(); renderStock(); nlMount();
}
function nlPO(lines, note) {
  if (typeof newPO !== 'function') { toast('Худалдан авалтын модуль алга'); return; }
  const p = newPO({ lines, note }); toast(`${p.no} ноорог үүслээ`);
  if (typeof poGo === 'function') poGo('po', p.id);
}
const nlPoLine = (mat, thk, z, qty, it, job) => ({ id: uid(), stk: it ? it.id : '', desc: it ? stkName(it) : `Хавтан ${mat} ${thk}мм ${nlKey(z.L, z.W)}`, mat, thk, size: nlKey(z.L, z.W), qty, unit: it ? it.unit || 'ш' : 'ш', price: it ? +it.price || '' : '', recv: 0, job: job || '' });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-nlwh],[data-nltab],[data-nlcert],[data-nluse],[data-nlpo],[data-nlissue],[data-nlrpo],[data-nlnest]'); if (!t) return;
  const d = t.dataset;
  if (d.nlwh) nlOpenWh(d.nlwh);
  else if (d.nltab) nlOpenNestTab(d.nltab);
  else if (d.nlcert) nlGo('docs:certs');
  else if (d.nluse) { const g = nlGroups().find(x => x.key === d.nluse); if (g) { nlUseSizes(g.plates); toast(`Агуулахын ${g.plates.length} хэмжээ листэд нэмэгдлээ`); } }
  else if (d.nlpo) { const g = nlGroups().find(x => x.key === d.nluse || x.key === d.nlpo); if (g) nlPO([nlPoLine(g.mat, g.thk, g.ref, g.short, g.plates[0] && g.plates[0].it, S.activeJob)], `Өрөлтийн хэрэгцээ: ${g.mat} ${g.thk}мм`); }
  else if (d.nlissue) nlIssue();
  else if (d.nlrpo) nlResPO();
  else if (d.nlnest) nlFromWh(d.nlnest);
});
document.addEventListener('change', e => { if (!e.target.matches('[data-nlonly]')) return; S.stockOnly = e.target.checked; save(); nlMount(); toast(S.stockOnly ? 'Агуулахын листийн хэмжээгээр өрнө' : 'Стандарт листээр өрнө'); });

/* ---------- nest only on what the shelf has ---------- */
{ const _bj = buildJob;
  buildJob = function () {
    if (!S.stockOnly) return _bj.apply(this, arguments);
    const keys = new Set((S.parts || []).filter(p => p.qty > 0).map(p => p.mat + '|' + p.thk)), per = {}, all = new Map();
    keys.forEach(k => { const [m, t] = [k.slice(0, k.lastIndexOf('|')), k.slice(k.lastIndexOf('|') + 1)]; per[k] = nlPlates(m, t).filter(p => p.qty > 0).map(p => ({ L: p.L, W: p.W })); per[k].forEach(z => all.set(nlKey(z.L, z.W), z)); });
    if (!all.size) { toast('Агуулахад тохирох лист алга — стандарт листээр өрлөө'); return _bj.apply(this, arguments); }
    const _ss = stockStd; stockStd = () => [...all.values()].map(z => ({ L: z.L, W: z.W }));
    let out; try { out = _bj.apply(this, arguments); } finally { stockStd = _ss; }
    out.job.groups.forEach(g => { if (per[g.key] && per[g.key].length) g.stock.std = per[g.key].map(z => ({ L: z.L, W: z.W })); });
    return out;
  };
}

/* ---------- after a run: sheets needed vs. the shelf ---------- */
function nlResRows() {
  if (!R || !R.groups) return [];
  return R.groups.map(g => {
    const plates = nlPlates(g.mat, g.thk), need = {};
    g.sheets.filter(s => s.kind !== 'rem').forEach(s => { const k = nlKey(s.L, s.W); need[k] = need[k] || { L: Math.max(s.L, s.W), W: Math.min(s.L, s.W), n: 0 }; need[k].n++; });
    const rem = g.sheets.filter(s => s.kind === 'rem').length;
    const rows = Object.entries(need).map(([k, z]) => { const its = plates.filter(x => nlKey(x.L, x.W) === k), have = its.reduce((a, p) => a + p.qty, 0), p = its.find(x => x.qty) || its[0]; return { k, z, n: z.n, its, it: p && p.it, have, short: Math.max(0, z.n - have) }; });
    return { g, rows, rem, certs: nlCerts(g.mat, g.thk), newRem: g.sheets.filter(s => s.remOk).length };
  });
}
const nlJobId = () => { if (!R || !R.parts) return S.activeJob || ''; for (const p of R.parts.values()) if (p.jobId) return p.jobId; return S.activeJob || ''; };
function nlResHTML() {
  const G = nlResRows(); if (!G.length) return '';
  const job = typeof findJob === 'function' ? findJob(nlJobId()) : null, short = G.some(x => x.rows.some(r => r.short)), can = G.some(x => x.rows.some(r => r.it && r.have));
  return `<div class="nl-res"><div class="nl-h"><span>📦 Агуулахын холбоос</span><small>${job ? `ажил <b>${esc(job.no || '')}</b>` : 'ажилд холбогдоогүй'} · ${R._issued ? '<b class="nl-okt">агуулахаас олгосон</b>' : 'олгоогүй'}</small></div>
    <div class="tblwrap"><table class="dt"><thead><tr><th>Материал</th><th>Лист, мм</th><th class="r">Хэрэгтэй</th><th class="r">Агуулахад</th><th class="r">Үлдэх</th><th>Хайлалт / гэрчилгээ</th><th></th></tr></thead><tbody>
    ${G.map(x => x.rows.map((r, i) => `<tr class="${r.short ? 'nl-short' : ''}"><td>${i ? '' : `<b>${esc(x.g.mat)} ${x.g.thk}мм</b>`}</td><td class="num">${r.k}</td><td class="r num">${r.n}</td>
      <td class="r num">${r.it ? `<button class="linkbtn" data-nlwh="${r.it.id}">${r.have}</button>` : '—'}</td><td class="r num ${r.short ? 'late' : ''}">${r.it ? (r.short ? '−' + r.short : r.have - r.n) : '—'}</td>
      <td>${i ? '' : x.certs.length ? nlByHeat(x.certs).slice(0, 2).map(c => `<button class="nl-chip cert" data-nlcert="${c.id}">📜 ${esc(c.heat)} · ${Math.max(0, c.qty - c.used)}</button>`).join(' ') : '<span class="muted">гэрчилгээгүй</span>'}</td>
      <td>${r.short ? '<span class="nl-pill nl-part">дутуу</span>' : '<span class="nl-pill nl-ok">✓</span>'}</td></tr>`).join('')
      + (x.rem || x.newRem ? `<tr class="nl-remrow"><td></td><td colspan="6">♻ Үлдэгдэл: ${x.rem} ашиглана · ${x.newRem} шинээр гарна</td></tr>` : '')).join('')}
    </tbody></table></div>
    <div class="nl-act">${can && !R._issued ? '<button class="btn primary sm" data-nlissue="1">📦 Агуулахаас олгох + хайлалт бүртгэх</button>' : ''}${short ? '<button class="btn sm" data-nlrpo="1">🛒 Дутууг PO болгох</button>' : ''}
      <span class="note">Олгоход: лист агуулахаас хасагдаж ажлын зардалд орно, хайлалтын дугаар зүсэлтийн бүртгэлд, үлдэгдэл бүртгэлд тусна.</span></div></div>`;
}
function nlIssue() {
  if (!R || R._issued) return;
  const G = nlResRows(), jid = nlJobId(), job = typeof findJob === 'function' ? findJob(jid) : null;
  const n = G.reduce((a, x) => a + x.rows.reduce((b, r) => b + (r.it ? Math.min(r.n, r.have) : 0), 0), 0);
  if (!n) { toast('Агуулахаас олгох лист алга'); return; }
  if (!confirm(`${n} лист агуулахаас ${job ? job.no + ' ажилд ' : ''}олгох уу?\nХайлалтын дугаар автоматаар (эхэлж ирснээс) оноогдоно.`)) return;
  let lines = 0;
  G.forEach(x => {
    x.rows.forEach(r => { let left = Math.min(r.n, r.have); r.its.forEach(p => { const q = Math.min(left, +p.it.qty || 0); if (q > 0) { stkMove(p.it, 'out', q, { job: job ? job.id : '', note: `Өрөлт ${S.jobName || ''} · ${x.g.mat} ${x.g.thk}мм` }); left -= q; } }); });
    /* heats: first in, first out, one trace row per layout */
    const certs = nlCerts(x.g.mat, x.g.thk);
    x.g.lays.forEach(l => {
      let left = l.count || l.sheets.length;
      const remTxt = l.sheet.kind === 'rem' ? ' (' + (((S.remnants || []).find(r => r.id === l.sheet.remId) || {}).no || 'үлдэгдэл') + ')' : '';
      while (left > 0) {
        const c = certs.find(c => (+c.qty || 0) - (+c.used || 0) > 0), q = c ? Math.min(left, c.qty - c.used) : left;
        if (job) { job.trace = job.trace || []; job.trace.push({ date: today(), lay: `Лист ${l.no}${remTxt}`, size: `${l.sheet.L}×${l.sheet.W}`, mat: x.g.mat, thk: x.g.thk, count: q, heat: c ? c.heat : l.sheet.kind === 'rem' ? 'үлдэгдэл' : '—', cert: c ? c.cert : '', op: '' }); lines++; }
        if (c) c.used = (+c.used || 0) + q; left -= q;
      }
    });
    /* remnants: used ones off the list, new offcuts on */
    const used = {}; x.g.sheets.filter(s => s.kind === 'rem').forEach(s => used[s.remId] = (used[s.remId] || 0) + 1);
    for (const [id, k] of Object.entries(used)) { const r = S.remnants.find(z => z.id === id); if (r) r.qty = Math.max(0, r.qty - k); }
    x.g.sheets.filter(s => s.remOk).forEach(s => S.remnants.push({ id: uid(), no: remNo(), loc: '', date: today(), src: S.jobName, mat: x.g.mat, thk: x.g.thk, L: Math.max(s.left, s.W), W: Math.min(s.left, s.W), qty: 1 }));
  });
  S.remnants = S.remnants.filter(r => r.qty > 0);
  if (job) { if (['new', 'nest'].includes(job.status)) job.status = 'cut'; jobLog(`Өрөлтөөс агуулахаас ${n} лист олгосон, ${lines} хайлалтын мөр`, job); }
  R._issued = true; save(); renderStock(); nlMount(); nlResMount();
  toast(`${n} лист олгосон${lines ? ` · ${lines} хайлалт бүртгэгдлээ` : ''}`);
}
function nlResPO() {
  const jid = nlJobId(), L = [];
  nlResRows().forEach(x => x.rows.filter(r => r.short).forEach(r => L.push(nlPoLine(x.g.mat, x.g.thk, r.z, r.short, r.it, jid))));
  if (!L.length) { toast('Дутуу лист алга'); return; }
  nlPO(L, `Өрөлт ${S.jobName || ''}: дутуу лист`);
}
function nlResMount() {
  const ref = $('#rtable'); if (!ref) return; let el = $('#nlRes');
  if (!el) { el = document.createElement('div'); el.id = 'nlRes'; ref.parentNode.insertBefore(el, ref.nextSibling); }
  el.innerHTML = R && R.groups && R.groups.length ? nlResHTML() : '';
}

/* ---------- warehouse plate page → nesting ---------- */
function nlFromWh(id) {
  const it = stkFind(id); if (!it) return; const z = nlSize(it);
  const m = (S.materials || []).find(x => nlMatEq(x.name, it.mat || it.name));
  if (m) S.defMat = m.name; if (+it.thk > 0) S.defThk = +it.thk;
  if (z) nlUseSizes([z]); else save();
  nlOpenNestTab('stock');
  const dm = $('#defMat'), dt = $('#defThk'); if (dm && m) dm.value = m.name; if (dt && +it.thk) dt.value = it.thk;
  toast(`${stkName(it)}${z ? ' ' + nlKey(z.L, z.W) : ''} өрөлтөд сонгогдлоо`);
}
function nlWhCard(it) {
  const z = nlSize(it), parts = (S.parts || []).filter(p => nlMatEq(p.mat, it.mat || it.name) && +p.thk === +it.thk);
  const rems = (S.remnants || []).filter(r => nlMatEq(r.mat, it.mat || it.name) && +r.thk === +it.thk && r.qty > 0), certs = nlCerts(it.mat || it.name, it.thk);
  return `<div class="jcard nl-wh"><div class="bcard-h">✂ Өрөлттэй холбоо</div><div class="jbody">
    <div class="nl-chips">${z ? `<span class="nl-chip">Лист ${nlKey(z.L, z.W)}</span>` : '<span class="nl-no">Хэмжээ (жишээ 1500×6000) оруулбал өрөлтөд шууд ашиглана</span>'}
      <span class="nl-chip">Өрөлтөд ${parts.length} парт</span><button class="nl-chip" data-nltab="stock">♻ ${rems.reduce((a, r) => a + r.qty, 0)} үлдэгдэл</button>
      ${nlByHeat(certs).map(c => `<button class="nl-chip cert" data-nlcert="${c.id}">📜 ${esc(c.heat)} · ${Math.max(0, c.qty - c.used)}</button>`).join('')}</div>
    <div class="nl-act"><button class="btn primary sm" data-nlnest="${it.id}">✂ Өрөлтөд ашиглах</button></div></div></div>`;
}
{ const _wh = renderWhMain;
  renderWhMain = function (el) {
    _wh.apply(this, arguments);
    const it = el && stkFind(SK.sel); if (!it || it.cat !== 'plate') return;
    const h = el.querySelector('.dhead'); if (h) h.insertAdjacentHTML('afterend', nlWhCard(it));
  };
}

/* ---------- animation 1: live overlay while the workers search ---------- */
function nlAnimSVG() {
  const P = []; let s = 7;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) { const w = 22 + rnd() * 52, h = 14 + rnd() * 34; P.push({ x: 8 + (i % 7) * 50 + rnd() * 6, y: 8 + Math.floor(i / 7) * 46 + rnd() * 4, w: Math.min(w, 46), h: Math.min(h, 42), d: (i * 0.11).toFixed(2), c: i % 5 }); }
  return `<svg viewBox="0 0 360 200" class="nl-svg" aria-hidden="true">
    <defs><pattern id="nlGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="currentColor" stroke-opacity=".08"/></pattern>
    <radialGradient id="nlGlow"><stop offset="0" stop-color="#ffd27a"/><stop offset=".4" stop-color="#ff7a1a" stop-opacity=".8"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient></defs>
    <rect x="2" y="2" width="356" height="196" rx="3" class="nl-sheet"/><rect x="2" y="2" width="356" height="196" fill="url(#nlGrid)"/>
    ${P.map(p => `<rect class="nl-pp c${p.c}" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" rx="3" style="animation-delay:${p.d}s"/>`).join('')}
    <g class="nl-head"><line x1="0" y1="-200" x2="0" y2="0" class="nl-beam"/><circle r="9" fill="url(#nlGlow)"/><circle r="2.4" fill="#fff"/>
      <g class="nl-sparks"><i></i>${[0, 1, 2, 3, 4].map(i => `<line x1="0" y1="0" x2="${(i - 2) * 4}" y2="${7 + i % 2 * 3}" style="animation-delay:${i * 0.07}s"/>`).join('')}</g></g>
  </svg>`;
}
function nlLiveStart() {
  const w = $('#cwrap'); if (!w) return; nlStopReplay(true);
  let o = $('#nlLive'); if (!o) { o = document.createElement('div'); o.id = 'nlLive'; w.appendChild(o); }
  const n = (S.parts || []).filter(p => p.qty > 0).reduce((a, p) => a + p.qty, 0), G = new Set((S.parts || []).filter(p => p.qty > 0).map(p => p.mat + '|' + p.thk)).size;
  o.innerHTML = `<div class="nl-card">${nlAnimSVG()}<div class="nl-pc"><b id="nlPct">0</b><small>%</small></div>
    <div class="nl-msg" id="nlMsg">Эхэлж байна…</div><div class="nl-sub"><span>🧩 ${n} парт</span><span>▦ ${G} материал</span><span>⏱ <b id="nlT">0.0</b> сек</span>${S.stockOnly ? '<span>📦 агуулахын лист</span>' : ''}</div>
    <div class="nl-bar"><i id="nlBar"></i></div></div>`;
  o.hidden = false; o.classList.remove('out');
  const t0 = performance.now(), sync = () => {
    const pb = $('#progBar'), pm = $('#progMsg'), pc = Math.max(0, Math.min(100, parseFloat(pb && pb.style.width) || 0));
    const a = $('#nlPct'), b = $('#nlBar'), m = $('#nlMsg'), t = $('#nlT');
    if (a) a.textContent = Math.round(pc); if (b) b.style.width = pc + '%'; if (m && pm) m.textContent = pm.textContent || 'Тооцоолж байна…'; if (t) t.textContent = nf((performance.now() - t0) / 1000, 1);
  };
  clearInterval(NL.live); NL.live = setInterval(sync, 120); sync();
}
function nlLiveStop() {
  clearInterval(NL.live); NL.live = null; const o = $('#nlLive'); if (!o || o.hidden) return;
  const a = $('#nlPct'), b = $('#nlBar'); if (a) a.textContent = '100'; if (b) b.style.width = '100%';
  o.classList.add('out'); setTimeout(() => { o.hidden = true; o.classList.remove('out'); }, 380);
}
/* ---------- animation 2: replay — the chosen layout is placed part by part ---------- */
function nlStopReplay(silent) {
  const A = NL.anim; if (!A) return; NL.anim = null; cancelAnimationFrame(A.raf);
  A.l._paths = A.full; V.path = A.path; const h = $('#nlHud'); if (h) h.remove(); if (!silent) drawView();
}
function nlReplay() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || V.edit) return;
  const l = typeof curL === 'function' && curL(); if (!l || !l.sheet || !l.sheet.pl.length) return;
  nlStopReplay(true);
  l._paths = null; const full = layPaths(l), ord = full.slice().sort((a, b) => (a.bb.x0 - b.bb.x0) || (a.bb.y0 - b.bb.y0)), n = ord.length;
  const dur = Math.min(2600, 700 + n * 28), util = l.sheet.util || 0, t0 = performance.now();
  const A = NL.anim = { l, full, path: V.path, raf: 0 }; V.path = false;
  const w = $('#cwrap'); let h = $('#nlHud'); if (!h) { h = document.createElement('div'); h.id = 'nlHud'; w.appendChild(h); }
  const step = now => {
    if (NL.anim !== A) return;
    const f = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - f, 2), k = Math.max(1, Math.ceil(e * n));
    l._paths = ord.slice(0, k); drawView();
    const P = ord[k - 1], T = viewT(l), x = cv.getContext('2d'), cx = T.ox + ((P.bb.x0 + P.bb.x1) / 2) * T.sc, cy = T.oy - ((P.bb.y0 + P.bb.y1) / 2) * T.sc;
    x.save(); x.beginPath(); P.outer.forEach((p, i) => { const a = T.ox + p[0] * T.sc, b = T.oy - p[1] * T.sc; i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
    x.shadowColor = '#ff8a1a'; x.shadowBlur = 16; x.strokeStyle = '#ff8a1a'; x.lineWidth = 2.4; x.stroke();
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, 16); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.35, 'rgba(255,138,26,.7)'); g.addColorStop(1, 'rgba(255,138,26,0)');
    x.shadowBlur = 0; x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.fill(); x.restore();
    h.innerHTML = `<b>${f < 1 ? 'Байрлуулж байна' : 'Бэлэн'}</b> ${k}/${n} парт · ашиглалт <b>${nf(util * 100 * k / n, 1)}%</b><i style="width:${(f * 100).toFixed(1)}%"></i>`;
    if (f < 1) A.raf = requestAnimationFrame(step);
    else { setTimeout(() => { if (NL.anim === A) { nlStopReplay(); } }, 650); }
  };
  A.raf = requestAnimationFrame(step);
}
{ const cw = $('#cwrap'); if (cw) ['pointerdown', 'wheel'].forEach(ev => cw.addEventListener(ev, () => nlStopReplay(), { passive: true, capture: true })); }

/* ---------- hooks ---------- */
{ const _run = runNesting;
  runNesting = function () { const r = _run.apply(this, arguments); if ($('#btnRun') && $('#btnRun').disabled) { NL.lastR = R; nlLiveStart(); } return r; };
  const _fin = finishRun;
  finishRun = function () { const r = _fin.apply(this, arguments); nlLiveStop(); setTimeout(() => { if (R && R !== NL.lastR) { NL.lastR = R; nlReplay(); } }, 0); return r; };
  const _rs = renderResults; renderResults = function () { const r = _rs.apply(this, arguments); nlResMount(); return r; };
  const _rp = renderParts; renderParts = function () { const r = _rp.apply(this, arguments); nlMount(); return r; };
  const _st = renderStock; renderStock = function () { const r = _st.apply(this, arguments); nlMount(); return r; };
}
/* changing the sheet in the viewer replays that sheet */
document.addEventListener('click', e => { if (e.target.closest('#sheetStrip [data-l], #sheetStrip button, #groupChips [data-g]')) setTimeout(() => { if (R) nlReplay(); }, 30); }, true);
try { nlMount(); } catch (e) { }
