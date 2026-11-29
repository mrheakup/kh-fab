/* ================= Kh International — будаг, грунт, шингэлэгчийн тооцоо (Tikkurila, SP Samhwa, Нитро эмаль)
   Area (m² or from steel weight) × paint system (coats: product, DFT, count) → litres of mixed paint with losses,
   base / hardener split for 2K, packs (kits), thinner (thinning + cleaning), kg, cost → quote lines, PO, PDF.
   Product values from the makers' data sheets (TDS); where a value was not found it is marked «шалгана». */
ENG_TOOLS.push(['paint', 'Будаг, грунт, шингэлэгч', 'Талбай → будгийн систем → литр, иж, шингэлэгч, зардал']);
EV0.paint = { tab: 'calc', amode: 'm2', area: 50, kg: 1000, t: 8, method: 'airless', extra: 0, blast: 1, clean: 5, coats: null, job: '' };
const PAINT_SEED = [   // brand, name, role, 1K/2K, VS %, density kg/l, DFT µm, mix base:hardener, thinner, thinning %, pack (l), note
  ['Tikkurila', 'Temaprime EE', 'primer', '1K', 47, 1.3, 50, '', 'Thinner 1006', 5, 20, 'Алкид грунт, хурдан хатаалттай'],
  ['Tikkurila', 'Temalac FD 50', 'top', '1K', 47, 1.1, 40, '', 'Thinner 1006', 10, 20, 'Алкид өнгөлгөө, хагас гялгар; шингэлэлт — шалгана'],
  ['Tikkurila', 'Temacoat GS 50', 'primer', '2K', 57, 1.35, 80, '4:1', 'Thinner 1031 (шалгана)', 10, 20, 'Эпокси, airless 5–25% шингэлнэ'],
  ['Tikkurila', 'Temadur Primer', 'primer', '2K', 56, 1.3, 60, '7:1', 'Thinner 1048', 10, 20, 'Полиуретан грунт'],
  ['Tikkurila', 'Temadur 90', 'top', '2K', 55, 1.2, 50, '5:1', 'Thinner 1048', 10, 20, 'PU гялгар өнгөлгөө'],
  ['Tikkurila', 'Temathane 50', 'top', '2K', 55, 1.2, 50, '9:1', 'Thinner 1048 (шалгана)', 10, 20, 'PU хагас гялгар'],
  ['Tikkurila', 'Temadur SC-F 50', 'top', '2K', 65, 1.4, 80, '4:1', 'Thinner 1048', 5, 20, 'PU high-solid, нэг давхраат'],
  ['SP Samhwa', 'EPOCOAT TOP', 'top', '2K', 50, 1.3, 60, '2.7:1', 'Epocoat 1000 / Thinner 395', 5, 14, 'Полиамид эпокси; иж 10.2+3.8 л; нягт — шалгана'],
  ['SP Samhwa', 'SPIROLLTAN', 'top', '2K', 46, 1.2, 40, '5:1', 'Uni-all thinner', 10, 16, 'Акрил полиуретан; нягт, сав — шалгана'],
  ['Nitra', 'Нитро эмаль (NC)', 'top', '1K', 30, 1.0, 25, '', 'Шингэлэгч 646', 25, 2.7, 'Ойролцоо утга — савны шошгоор засна']];
const PAINT_ROLE = { primer: 'Грунт', mid: 'Завсрын', top: 'Өнгөлгөө' };
const PAINT_METHOD = [['airless', 'Airless шүршигч', 30], ['spray', 'Агаарын шүршигч', 45], ['brush', 'Бийр / өнхрүүш', 15], ['mix', 'Холимог (бийр + шүршигч)', 30]];
const paints = () => { if (!Array.isArray(S.paints)) { S.paints = PAINT_SEED.map(r => ({ id: uid(), brand: r[0], name: r[1], role: r[2], kind: r[3], vs: r[4], rho: r[5], dft: r[6], mix: r[7], thin: r[8], thinPct: r[9], pack: r[10], note: r[11], price: 0, thinPrice: 0 })); save(); } return S.paints; };
const paintOf = id => paints().find(p => p.id === id);
const mixParts = m => { const x = String(m || '').split(/[:/]/).map(v => +String(v).replace(',', '.')); return x.length === 2 && x[0] > 0 && x[1] > 0 ? x : null; };
function paintCalc(o) {
  const P = paints(), loss = ((PAINT_METHOD.find(m => m[0] === o.method) || PAINT_METHOD[0])[2] + (+o.extra || 0)) / 100;
  const area = o.amode === 'kg' ? 2 * (+o.kg || 0) / (7.85 * Math.max(0.5, +o.t || 1)) : +o.area || 0;
  if (!Array.isArray(o.coats)) { const pr = P.find(p => p.name === 'Temaprime EE') || P[0], tp = P.find(p => p.name === 'Temalac FD 50') || P[1] || P[0]; o.coats = [{ pid: pr.id, dft: pr.dft, n: 1 }, { pid: tp.id, dft: tp.dft, n: 2 }]; }
  const rows = o.coats.map((c, i) => {
    const p = paintOf(c.pid); if (!p) return null; const vs = (+p.vs || 1) / 100, dft = +c.dft || +p.dft || 0, n = Math.max(1, +c.n || 1);
    const th = dft ? 10 * (+p.vs) / dft : 0, prac = th * (1 - loss);
    let L = th ? area * n / th / (1 - loss) : 0; if (i === 0 && o.blast) L += area * 10 / 1000 / vs / (1 - loss);   // Sa 2½ profile ≈ +10 µm on the first coat
    const mp = p.kind === '2K' ? mixParts(p.mix) : null, base = mp ? L * mp[0] / (mp[0] + mp[1]) : L, hard = mp ? L * mp[1] / (mp[0] + mp[1]) : 0;
    const packs = +p.pack > 0 ? Math.ceil(L / +p.pack - 1e-9) : 0, buyL = packs ? packs * +p.pack : L, thinL = L * (+p.thinPct || 0) / 100;
    return { i, p, dft, n, wft: dft / vs * (1 + (+p.thinPct || 0) / 100), wft0: dft / vs, th, prac, L, base, hard, mp, packs, buyL, thinL, kg: L * (+p.rho || 1.2), cost: buyL * (+p.price || 0) + thinL * (+p.thinPrice || 0) };
  }).filter(Boolean);
  const totL = rows.reduce((a, r) => a + r.L, 0), clean = totL * (+o.clean || 0) / 100, thin = {};
  rows.forEach(r => { thin[r.p.thin || 'Шингэлэгч'] = (thin[r.p.thin || 'Шингэлэгч'] || 0) + r.thinL; });
  if (rows[0] && clean) thin[rows[0].p.thin || 'Шингэлэгч'] = (thin[rows[0].p.thin || 'Шингэлэгч'] || 0) + clean;
  const thinCost = Object.entries(thin).reduce((a, [k, v]) => { const p = rows.find(r => (r.p.thin || 'Шингэлэгч') === k); return a + v * (p ? +p.p.thinPrice || 0 : 0); }, 0);
  return { area, loss, rows, totL, clean, thin, dftTot: rows.reduce((a, r) => a + r.dft * r.n, 0), kg: rows.reduce((a, r) => a + r.kg, 0), cost: rows.reduce((a, r) => a + r.buyL * (+r.p.price || 0), 0) + thinCost };
}
/* lines for the quote / purchase: base, hardener, thinner */
function paintLines(R) {
  const L = [];
  R.rows.forEach(r => { const nm = `${r.p.brand} ${r.p.name}`; const q = r.packs ? r.buyL : Math.ceil(r.L * 10) / 10;
    if (r.mp) { L.push({ name: `${nm} — суурь (A)`, qty: Math.round(q * r.mp[0] / (r.mp[0] + r.mp[1]) * 10) / 10, unit: 'л', price: +r.p.price || 0 }); L.push({ name: `${nm} — хатууруулагч (B)`, qty: Math.round(q * r.mp[1] / (r.mp[0] + r.mp[1]) * 10) / 10, unit: 'л', price: +r.p.price || 0 }); }
    else L.push({ name: nm, qty: Math.round(q * 10) / 10, unit: 'л', price: +r.p.price || 0 }); });
  Object.entries(R.thin).forEach(([k, v]) => { if (v > 0) { const r = R.rows.find(x => (x.p.thin || 'Шингэлэгч') === k); L.push({ name: k, qty: Math.ceil(v * 10) / 10, unit: 'л', price: r ? +r.p.thinPrice || 0 : 0 }); } });
  return L;
}
function paintRender(el) {
  const o = ev('paint'), P = paints();
  const tabs = `<div class="si-seg">${[['calc', '🧮 Тооцоо'], ['lib', '🎨 Будгийн сан (' + P.length + ')']].map(([k, n]) => `<button data-ptab="${k}" class="${o.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (o.tab === 'lib') {
    el.innerHTML = `<div class="dhead"><div><h2>Будаг, грунт, шингэлэгч</h2><p class="muted">Будгийн сан — TDS-ийн утгуудыг засаж, шинэ будаг нэмнэ. Үнийг ₮/л-ээр оруулна.</p></div><span class="sp" style="flex:1"></span><button class="btn" id="pAdd">+ Будаг нэмэх</button></div>${tabs}
      <div class="tblwrap"><table class="dt pnt-lib"><thead><tr><th>Брэнд</th><th>Нэр</th><th>Төрөл</th><th>1K/2K</th><th>VS, %</th><th>Нягт, кг/л</th><th>DFT, µм</th><th>Холих (A:B)</th><th>Шингэлэгч</th><th>Шинг., %</th><th>Сав, л</th><th>Үнэ ₮/л</th><th>Шинг. ₮/л</th><th>Тайлбар</th><th></th></tr></thead><tbody>
      ${P.map((p, i) => `<tr>${[['brand'], ['name'], ['role', 'sel'], ['kind', 'k'], ['vs', 'n'], ['rho', 'n'], ['dft', 'n'], ['mix'], ['thin'], ['thinPct', 'n'], ['pack', 'n'], ['price', 'n'], ['thinPrice', 'n'], ['note']].map(([k, t]) => `<td>${t === 'sel' ? `<select data-pl="${i}.${k}">${Object.entries(PAINT_ROLE).map(([a, b]) => `<option value="${a}"${p[k] === a ? ' selected' : ''}>${b}</option>`).join('')}</select>` : t === 'k' ? `<select data-pl="${i}.${k}"><option${p.kind === '1K' ? ' selected' : ''}>1K</option><option${p.kind === '2K' ? ' selected' : ''}>2K</option></select>` : `<input data-pl="${i}.${k}" ${t === 'n' ? 'type="number" step="any" class="mono"' : ''} value="${esc(p[k] ?? '')}">`}</td>`).join('')}<td><button class="x" data-pdel="${i}">×</button></td></tr>`).join('')}</tbody></table></div>
      <p class="note">VS — хуурай бодисын эзлэхүүний хувь (ISO 3233). Онолын хамралт = 10 × VS% / DFT (м²/л). «шалгана» гэсэн утгыг савны шошго, TDS-ээр засна.</p>`;
    el.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { o.tab = b.dataset.ptab; engSave(); renderEng(); });
    el.querySelectorAll('[data-pl]').forEach(i => i.onchange = () => { const [r, k] = i.dataset.pl.split('.'); P[+r][k] = i.type === 'number' ? +i.value : i.value; save(); });
    el.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '?'; return; } P.splice(+b.dataset.pdel, 1); save(); renderEng(); });
    el.querySelector('#pAdd').onclick = () => { P.push({ id: uid(), brand: '', name: 'Шинэ будаг', role: 'top', kind: '1K', vs: 50, rho: 1.2, dft: 50, mix: '', thin: '', thinPct: 10, pack: 20, note: '', price: 0, thinPrice: 0 }); save(); renderEng(); };
    return;
  }
  const R = paintCalc(o), jobs = (S.jobs || []).filter(j => !['given'].includes(j.status)).slice(0, 300);
  const pOpt = sel => ['primer', 'mid', 'top'].map(rl => `<optgroup label="${PAINT_ROLE[rl]}">${P.filter(p => p.role === rl).map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.brand)} ${esc(p.name)} (${p.kind}, VS ${p.vs}%)</option>`).join('')}</optgroup>`).join('');
  const SYS = [['Алкид C2 — EE 50 + FD 50 ×2', [['Temaprime EE', 50, 1], ['Temalac FD 50', 40, 2]]], ['Эпокси + PU C3 — GS 50 80 + Temadur 90 50', [['Temacoat GS 50', 80, 1], ['Temadur 90', 50, 1]]], ['PU — Temadur Primer 60 + Temadur 90 50', [['Temadur Primer', 60, 1], ['Temadur 90', 50, 1]]], ['Samhwa — EPOCOAT TOP 60 ×2', [['EPOCOAT TOP', 60, 2]]], ['Samhwa — EPOCOAT 60 + SPIROLLTAN 40', [['EPOCOAT TOP', 60, 1], ['SPIROLLTAN', 40, 1]]], ['Нитро эмаль 25 ×2', [['Нитро эмаль (NC)', 25, 2]]]];
  el.innerHTML = `<div class="dhead"><div><h2>Будаг, грунт, шингэлэгч</h2><p class="muted">Талбай → будгийн систем → литр, иж, шингэлэгч, жин, зардал</p></div><span class="sp" style="flex:1"></span><button class="btn" id="pPdf">PDF</button></div>${tabs}
  <div class="enggrid pnt-grid"><div class="jcard"><div class="bcard-h">Оролт</div><div class="jbody">
    <div class="si-seg">${[['m2', 'Талбай, м²'], ['kg', 'Гангийн жингээс']].map(([k, n]) => `<button data-am="${k}" class="${o.amode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="jgrid">${o.amode === 'kg' ? `${engIn('paint', 'kg', 'Гангийн жин, кг')}${engIn('paint', 't', 'Дундаж зузаан, мм')}` : engIn('paint', 'area', 'Будах талбай, м²')}
      ${engIn('paint', 'method', 'Будах арга', { sel: PAINT_METHOD.map(m => [m[0], `${m[1]} · алдагдал ${m[2]}%`]) })}${engIn('paint', 'extra', 'Нэмэлт алдагдал, % (нарийн хийц, салхи)')}${engIn('paint', 'clean', 'Багаж угаах шингэлэгч, % ')}${engIn('paint', 'blast', 'Зүлгүүрдсэн гадаргуу Sa 2½ (+10 µм)', { chk: 1 })}</div>
    <h4 style="margin:10px 0 4px">Будгийн систем</h4><div class="e2-tpl">${SYS.map((s, i) => `<button class="nl-chip" data-psys="${i}">${esc(s[0])}</button>`).join('')}</div>
    <div class="pnt-coats">${o.coats.map((c, i) => `<div class="pnt-coat"><span class="e2-n">${i + 1}</span><select data-pc="${i}.pid">${pOpt(c.pid)}</select><label>DFT, µм<input type="number" data-pc="${i}.dft" value="${esc(c.dft)}" class="mono"></label><label>Давхарга<input type="number" min="1" data-pc="${i}.n" value="${esc(c.n)}" class="mono"></label><button class="x" data-pcd="${i}">×</button></div>`).join('')}</div>
    <button class="btn sm" id="pCoat">+ Давхарга</button></div></div>
  <div class="jcard"><div class="bcard-h">Үр дүн</div><div class="jbody" id="pRes">${paintResHTML(R)}</div></div></div>
  <div class="jcard"><div class="jbody"><div class="addrow"><label class="fld si-inl">Ажил<select id="pJob"><option value="">— ажил сонгох —</option>${jobs.map(j => `<option value="${j.id}"${j.id === (o.job || J.sel) ? ' selected' : ''}>${esc(j.no || '')} ${esc((j.title || '').slice(0, 40))}</option>`).join('')}</select></label>
    <button class="btn primary" id="pToQ">→ Үнийн саналд нэмэх</button><button class="btn" id="pBuy">🛒 Худалдан авах (PO)</button><span class="note">Суурь, хатууруулагч, шингэлэгч тус тусдаа мөр болно.</span></div></div></div>
  <p class="note">Литр = талбай × давхарга / онолын хамралт / (1 − алдагдал). Онолын хамралт = 10 × VS% / DFT. Нойтон зузаан (WFT) = DFT / VS × (1 + шингэлэлт). Утгууд Tikkurila, SP Samhwa-гийн TDS-ээс; «Будгийн сан»-д засна.</p>`;
  const re = () => renderEng(), upd = () => { const x = el.querySelector('#pRes'); if (x) x.innerHTML = paintResHTML(paintCalc(o)); };
  el.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { o.tab = b.dataset.ptab; engSave(); re(); });
  el.querySelectorAll('[data-am]').forEach(b => b.onclick = () => { o.amode = b.dataset.am; engSave(); re(); });
  el.querySelectorAll('[data-ek]').forEach(i => i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input', () => { o[i.dataset.ek] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value; engSave(); upd(); }));
  el.querySelectorAll('[data-pc]').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { const [k, f] = i.dataset.pc.split('.'); o.coats[+k][f] = f === 'pid' ? i.value : +i.value; if (f === 'pid') { const p = paintOf(i.value); if (p) o.coats[+k].dft = p.dft; engSave(); re(); return; } engSave(); upd(); }));
  el.querySelectorAll('[data-pcd]').forEach(b => b.onclick = () => { o.coats.splice(+b.dataset.pcd, 1); engSave(); re(); });
  el.querySelector('#pCoat').onclick = () => { const p = P.find(x => x.role === 'top') || P[0]; o.coats.push({ pid: p.id, dft: p.dft, n: 1 }); engSave(); re(); };
  el.querySelectorAll('[data-psys]').forEach(b => b.onclick = () => { const s = SYS[+b.dataset.psys]; o.coats = s[1].map(([n, d, c]) => { const p = P.find(x => x.name === n) || P[0]; return { pid: p.id, dft: d, n: c }; }); engSave(); re(); });
  el.querySelector('#pJob').onchange = e => { o.job = e.target.value; engSave(); };
  const job = () => findJob(el.querySelector('#pJob').value);
  el.querySelector('#pToQ').onclick = () => { const j = job(); if (!j) { toast('Ажил сонгоно уу'); return; } jx(j); const L = paintLines(paintCalc(o)); L.forEach(l => j.quote.cons.push({ ...l, note: `будгийн тооцоо ${nf(paintCalc(o).area, 1)} м²`, auto: 3 })); jobLog(`🎨 Будгийн тооцоо үнийн саналд: ${L.length} мөр`, j); save(); toast(`${j.no}: ${L.length} мөр үнийн саналд нэмэгдлээ`); };
  el.querySelector('#pBuy').onclick = () => { const j = job(), L = paintLines(paintCalc(o)).filter(l => l.qty > 0); if (!L.length) return; const p = newPO({ lines: L.map(l => { const it = typeof buyMatch === 'function' ? buyMatch(l.name) : null; return { id: uid(), stk: it ? it.id : '', desc: l.name, qty: l.qty, unit: 'л', price: l.price, recv: 0, job: '', srcJob: j ? j.id : '', iss: 0 }; }), srcJob: j ? j.id : '', note: `Будгийн тооцоо${j ? ' · ' + j.no : ''}` }); if (j) jobLog(`🛒 Будаг худалдан авах: ${p.no}`, j); save(); toast(`${p.no} үүслээ`); poGo('po', p.id); };
  el.querySelector('#pPdf').onclick = () => docOut('pdf', () => paintDoc(o), 'Будгийн_тооцоо');
}
function paintResHTML(R) {
  return `<div class="pnt-kpi"><div><b>${nf(R.area, 1)}</b><small>м²</small></div><div><b>${nf(R.totL, 1)}</b><small>л будаг (холимог)</small></div><div><b>${nf(Object.values(R.thin).reduce((a, b) => a + b, 0), 1)}</b><small>л шингэлэгч</small></div><div><b>${R.dftTot}</b><small>µм нийт DFT</small></div></div>
  <div class="tblwrap"><table class="dt"><thead><tr><th>Давхарга</th><th class="r">DFT×n</th><th class="r">WFT</th><th class="r">Хамралт м²/л<br><small>онол / бодит</small></th><th class="r">Литр</th><th class="r">A / B, л</th><th class="r">Сав</th><th class="r">Шинг., л</th><th class="r">Кг</th></tr></thead><tbody>
  ${R.rows.map(r => `<tr><td><b>${esc(r.p.name)}</b><br><small class="muted">${esc(r.p.brand)} · ${r.p.kind}${r.p.mix ? ' ' + esc(r.p.mix) : ''}</small></td><td class="r num">${r.dft}×${r.n}</td><td class="r num">${nf(r.wft, 0)}</td><td class="r num">${nf(r.th, 1)} / ${nf(r.prac, 1)}</td><td class="r num"><b>${nf(r.L, 1)}</b></td><td class="r num">${r.mp ? `${nf(r.base, 1)} / ${nf(r.hard, 1)}` : '—'}</td><td class="r num">${r.packs ? `${r.packs}×${r.p.pack}л` : '—'}</td><td class="r num">${nf(r.thinL, 1)}</td><td class="r num">${nf(r.kg, 1)}</td></tr>`).join('')}</tbody></table></div>
  <h4 style="margin:8px 0 4px">Шингэлэгч (шингэлэх + ${nf(R.clean, 1)} л угаалга)</h4>${engRes(Object.entries(R.thin).map(([k, v]) => [esc(k), `${nf(v, 1)} л`]))}
  ${engRes([['Алдагдал', `${nf(R.loss * 100, 0)}%`], ['Будгийн жин (холимог)', `${nf(R.kg, 1)} кг`], ['Зардал (сав, шингэлэгчээр)', R.cost ? `<b>${money(R.cost)} ₮</b> · ${money(R.cost / Math.max(1, R.area))} ₮/м²` : '«Будгийн сан»-д үнэ оруулна уу']])}`;
}
async function paintDoc(o) {
  const R = paintCalc(o), D = await kdoc({ title: 'БУДАГ, ГРУНТ, ШИНГЭЛЭГЧИЙН ТООЦОО', sub: `${nf(R.area, 1)} м² · ${today()}`, code: 'KH-PT-F01' });
  const j = findJob(o.job || ''); D.kv([['Ажил', j ? `${j.no} ${j.title || ''}` : '—'], ['Талбай', `${nf(R.area, 1)} м²`], ['Будах арга', (PAINT_METHOD.find(m => m[0] === o.method) || [, ''])[1] + ` · алдагдал ${nf(R.loss * 100, 0)}%`], ['Гадаргуу', o.blast ? 'Зүлгүүрдсэн Sa 2½' : 'Цэвэрлэсэн'], ['Нийт DFT', `${R.dftTot} µм`]]);
  D.h2('Будгийн систем'); D.table([{ t: 'Давхарга' }, { t: 'Брэнд', w: 24 }, { t: 'DFT×n', w: 18, a: 'r' }, { t: 'WFT', w: 14, a: 'r' }, { t: 'м²/л', w: 16, a: 'r' }, { t: 'Литр', w: 16, a: 'r' }, { t: 'A / B', w: 24, a: 'r' }, { t: 'Сав', w: 18, a: 'r' }, { t: 'Шинг. л', w: 16, a: 'r' }],
    R.rows.map(r => [r.p.name, r.p.brand, `${r.dft}×${r.n}`, nf(r.wft, 0), nf(r.prac, 1), nf(r.L, 1), r.mp ? `${nf(r.base, 1)} / ${nf(r.hard, 1)}` : '—', r.packs ? `${r.packs}×${r.p.pack}` : '—', nf(r.thinL, 1)]));
  D.h2('Худалдан авах'); D.table([{ t: 'Бараа' }, { t: 'Тоо', w: 22, a: 'r' }, { t: 'Нэгж', w: 14 }, { t: 'Үнэ, ₮', w: 26, a: 'r' }, { t: 'Дүн, ₮', w: 30, a: 'r' }], paintLines(R).map(l => [l.name, nf(l.qty, 1), l.unit, money(l.price), money(l.qty * l.price)]));
  D.box('Тэмдэглэл', ['Тооцоо нь TDS-ийн хуурай бодисын хувь (VS), сонгосон зузаан, будах аргын алдагдал дээр үндэслэсэн.', 'Холимог будгийн ашиглах хугацаа (pot life), давхарга хоорондын хугацааг тухайн будгийн TDS-ээр мөрдөнө.']);
  D.sigs(['Тооцоо хийсэн', 'Хянасан']); return D;
}
{ const _re = renderEng; renderEng = function () { if (ENG.tool !== 'paint') return _re.apply(this, arguments); renderEngSide(); const el = $('#engMain'); if (!el) return; paintRender(el); if (typeof erpOn === 'function' && erpOn() && typeof erpNav === 'function') erpNav(); }; }
