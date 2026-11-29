/* ================= Kh International — sheet intake + cutting remnants =================
   · materials: NM400/450, SS304/316 (нерж), aluminium added; a new grade can be typed in right in the intake dialog
   · «📥 Лист бүртгэх»: rectangle, AutoCAD/DXF outline or drawn with lines (AutoCAD-like: @len<ang, @dx,dy, ortho)
     + ordered / received dates, supplier, PR №, PO, heat, certificate, price, photos
     → warehouse receipt + material lot (traceable heat) + nest sheet list / shaped sheet
   · remnants: after a run every sheet's leftover is measured as a stepped outline (real size and shape),
     saved to the remnant stock (and the warehouse) automatically when the sheets are issued, or with one button */
const SI = { pts: [], closed: false, ortho: true, snap: 10, view: null, cur: null, done: null };
/* ---------- materials ---------- */
(() => { try { if (Array.isArray(S.materials) && !S._matKH2) {
  [['Q235B', 7.85, 3800, 'cs'], ['Q345B', 7.85, 4300, 'cs'], ['NM400', 7.85, 9500, 'hx'], ['NM450', 7.85, 10500, 'hx'], ['Hardox 400', 7.85, 13000, 'hx'], ['Hardox 500', 7.85, 15000, 'hx'],
   ['SS304 (нерж)', 7.93, 14000, 'ss'], ['SS316 (нерж)', 7.98, 21000, 'ss'], ['Хөнгөнцагаан 5052', 2.68, 18000, 'al'], ['Хөнгөнцагаан 6061', 2.70, 19000, 'al']]
    .forEach(([name, rho, price, cls]) => { if (!S.materials.some(m => nlNorm(m.name) === nlNorm(name))) S.materials.push({ name, rho, price, cls, rm: cls === 'al' ? 200 : cls === 'ss' ? 520 : cls === 'hx' ? 1250 : 420 }); });
  S._matKH2 = 1; save(); } } catch (e) { } })();
const SI_CLS = [['cs', 'Хар ган', 7.85], ['hx', 'Элэгдэлд тэсвэртэй (NM, Hardox)', 7.85], ['ss', 'Нерж (зэвэрдэггүй)', 7.93], ['al', 'Хөнгөнцагаан', 2.70]];
const lots = () => (S.certs = Array.isArray(S.certs) ? S.certs : []);
function siImg(file) {
  return new Promise(res => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72)); }; im.onerror = () => res(null); im.src = fr.result; }; fr.onerror = () => res(null); fr.readAsDataURL(file); });
}
function siPhoto(src) { const d = document.createElement('div'); d.className = 'skdlg si-ph'; d.innerHTML = `<img src="${src}" alt="">`; d.addEventListener('click', () => d.remove()); document.body.appendChild(d); }
const siSvg = (outer, w = 120, h = 64, cls = '') => {
  const P = (outer || []).map(v => Array.isArray(v) ? v : [v.x, v.y]); if (!P.length) return '';
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sw = Math.max(1, Math.max(...xs) - x0), sh = Math.max(1, Math.max(...ys) - y0), k = Math.min((w - 6) / sw, (h - 6) / sh);
  return `<svg class="si-thumb ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polygon points="${P.map(p => `${(3 + (p[0] - x0) * k).toFixed(1)},${(h - 3 - (p[1] - y0) * k).toFixed(1)}`).join(' ')}"/></svg>`;
};
const siRect = (L, W) => [{ x: 0, y: 0, b: 0 }, { x: L, y: 0, b: 0 }, { x: L, y: W, b: 0 }, { x: 0, y: W, b: 0 }];
const siIsRect = (outer, holes) => { if (holes && holes.length) return false; const f = flattenLoop(outer, 0.1), bb = bboxPts(f), a = Math.abs(loopArea(outer)); return Math.abs(a - (bb.x1 - bb.x0) * (bb.y1 - bb.y0)) < 0.004 * a; };

/* ---------- intake dialog ---------- */
function siIntake(o = {}) {
  const d = document.createElement('div'); d.className = 'skdlg';
  const mode = o.mode || 'rect', poNos = (typeof pos === 'function' ? pos() : []).map(p => p.no);
  const sh = { outer: null, holes: [] };
  d.innerHTML = `<div class="skbox si-box"><div class="si-hd"><h3>📥 Лист / материал бүртгэх</h3><button class="btn ghost sm" data-x>✕</button></div>
    <div class="si-seg" role="tablist">${[['rect', '▭ Хэмжээгээр'], ['dxf', '📐 AutoCAD / DXF'], ['draw', '✏ Шугамаар зурах']].map(([k, n]) => `<button data-mode="${k}" class="${k === mode ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="si-cols"><div>
      <div class="si-shape" data-pane="rect"><div class="jgrid"><label class="fld">Урт, мм<input id="si_L" type="number" value="${o.L || 6000}"></label><label class="fld">Өргөн, мм<input id="si_W" type="number" value="${o.W || 1500}"></label></div>
        <div class="si-quick">${[[6000, 1500], [6000, 2000], [3000, 1500], [2500, 1250], [2000, 1000], [12000, 2000]].map(([a, b]) => `<button class="nl-chip" data-qs="${a}x${b}">${a}×${b}</button>`).join('')}</div></div>
      <div class="si-shape" data-pane="dxf" hidden><label class="btn" for="si_file">AutoCAD (DXF/DWG) файл сонгох</label><input type="file" id="si_file" accept=".dxf,.dwg,.svg,.pdf,.ai,.plt" hidden>
        <p class="note">Хамгийн том хаалттай контур листийн хэлбэр болно; доторх контурууд нь гэмтэлтэй / ашиглахгүй хэсэг. Тэгш өнцөгт бол стандарт лист болно.</p></div>
      <div class="si-shape" data-pane="draw" hidden><button class="btn" id="si_draw">✏ Зураг зурах цонх нээх</button><p class="note">AutoCAD шиг: дарж цэг тавина, эсвэл <b>1500</b> (чиглэлээр урт), <b>@1500&lt;90</b>, <b>@0,800</b> гэж бичнэ. <b>C</b> — хаах, <b>U</b> — буцаах.</p></div>
      <div class="si-prev" id="si_prev"></div>
      <div class="jgrid"><label class="fld">Материал<select id="si_mat">${matOptions(o.mat || S.defMat)}<option value="__new">+ Шинэ материал…</option></select></label>
        <label class="fld">Зузаан, мм<input id="si_thk" type="number" step="0.1" value="${o.thk || S.defThk}"></label></div>
      <div class="si-new" id="si_newm" hidden><div class="jgrid"><label class="fld">Шинэ материалын нэр<input id="si_mn" placeholder="ж: NM500, SS430, AL5083"></label>
        <label class="fld">Төрөл<select id="si_mc">${SI_CLS.map(([k, n, r]) => `<option value="${k}" data-rho="${r}">${n}</option>`).join('')}</select></label>
        <label class="fld">Нягт, г/см³<input id="si_mr" type="number" step="0.01" value="7.85"></label><label class="fld">Үнэ, ₮/кг<input id="si_mp" type="number" step="10" value=""></label></div></div>
      <div class="jgrid"><label class="fld">Тоо, ш<input id="si_q" type="number" min="1" value="${o.qty || 1}"></label><label class="fld">Нэгж үнэ, ₮/ш<input id="si_p" type="number" step="1000" placeholder="заавал биш"></label></div>
    </div><div>
      <div class="jgrid"><label class="fld">Захиалсан огноо<input id="si_od" type="date"></label><label class="fld">Ирсэн огноо<input id="si_rd" type="date" value="${today()}"></label></div>
      <label class="fld">Нийлүүлэгч (хаанаас)<input id="si_sup" list="si_supl" placeholder="ж: Baotou Steel, Эрдэнэт трейд"></label><datalist id="si_supl">${[...new Set(lots().map(c => c.sup).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <div class="jgrid"><label class="fld">PR хүсэлтийн №<input id="si_pr" placeholder="PR-2026-…"></label><label class="fld">PO №<input id="si_po" list="si_pol" placeholder="PO-…"></label></div><datalist id="si_pol">${poNos.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="jgrid"><label class="fld">Хайлалт (heat) №<input id="si_heat"></label><label class="fld">Гэрчилгээ №<input id="si_cert" placeholder="MTC-…"></label></div>
      <label class="fld">Байршил<input id="si_loc" placeholder="ж: A тавиур"></label><label class="fld">Тэмдэглэл<input id="si_note"></label>
      <label class="fld">Зураг (лист, шошго, гэрчилгээ)<input id="si_img" type="file" accept="image/*" multiple></label><div class="si-imgs" id="si_imgs"></div>
    </div></div>
    <div class="si-to"><label class="check"><input type="checkbox" id="si_stk" checked><span>Агуулахад орлогодох</span></label><label class="check"><input type="checkbox" id="si_nest" checked><span>Өрөлтийн листэд нэмэх</span></label></div>
    <div class="addrow"><button class="btn primary" id="si_ok">Бүртгэх</button><button class="btn ghost" data-x>Болих</button><span class="note" id="si_msg"></span></div></div>`;
  document.body.appendChild(d);
  const $d = s => d.querySelector(s), photos = [];
  let md = mode;
  const prev = () => {
    const rect = md === 'rect', L = +$d('#si_L').value, W = +$d('#si_W').value, out = rect ? (L > 0 && W > 0 ? siRect(L, W) : null) : sh.outer;
    if (!out) { $d('#si_prev').innerHTML = `<span class="muted">${md === 'dxf' ? 'Файл сонгоно уу' : 'Зураг зурна уу'}</span>`; return; }
    const bb = bboxPts(flattenLoop(out, 0.1)), a = Math.abs(loopArea(out)) - (rect ? 0 : sh.holes.reduce((s, h) => s + Math.abs(loopArea(h)), 0));
    const t = +$d('#si_thk').value || 0, m = matOf($d('#si_mat').value), kg = a * t * (m.rho || 7.85) / 1e6;
    $d('#si_prev').innerHTML = `${siSvg(out, 150, 80)}<div><b>${nf(bb.x1 - bb.x0)} × ${nf(bb.y1 - bb.y0)} мм</b><br>${nf(a / 1e6, 3)} м² · ${nf(kg, 1)} кг/ш${!rect && !siIsRect(out, sh.holes) ? '<br><span class="nl-pill nl-part">хэлбэртэй лист</span>' : ''}</div>`;
  };
  const setMode = k => { md = k; d.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === k)); d.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== k); prev(); if (k === 'draw' && !sh.outer) openDraw(); };
  const openDraw = () => siDraw(pts => { sh.outer = pts; sh.holes = []; prev(); }, sh.outer);
  d.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => d.remove()));
  d.querySelectorAll('[data-qs]').forEach(b => b.addEventListener('click', () => { const [a, c] = b.dataset.qs.split('x'); $d('#si_L').value = a; $d('#si_W').value = c; prev(); }));
  ['#si_L', '#si_W', '#si_thk'].forEach(s => $d(s).addEventListener('input', prev));
  $d('#si_mat').addEventListener('change', e => { $d('#si_newm').hidden = e.target.value !== '__new'; prev(); });
  $d('#si_mc').addEventListener('change', e => { $d('#si_mr').value = e.target.selectedOptions[0].dataset.rho; });
  $d('#si_draw').addEventListener('click', openDraw);
  $d('#si_file').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const r = await importAnyFile(f);
      const loops = r.parts.flatMap(p => [p.outer, ...p.holes].map(v => ({ v, a: Math.abs(loopArea(v)) }))).sort((a, b) => b.a - a.a); if (!loops.length) throw 0;
      const fo = flattenLoop(loops[0].v, 0.1), holes = loops.slice(1).filter(l => { const p = flattenLoop(l.v, 0.5)[0]; return pointInPoly(p[0], p[1], fo); }).map(l => l.v);
      const n = normalizePart(loops[0].v, holes); sh.outer = n.outer; sh.holes = n.holes; prev();
      $d('#si_msg').textContent = `${f.name}: ${holes.length} дотоод контур`;
    } catch (err) { toast(err && err.message ? err.message : 'Файлаас хаалттай контур олдсонгүй', 6000); }
  });
  $d('#si_img').addEventListener('change', async e => { for (const f of [...e.target.files].slice(0, 6)) { const u = await siImg(f); if (u) photos.push(u); } e.target.value = ''; $d('#si_imgs').innerHTML = photos.map((u, i) => `<span><img src="${u}" alt=""><button data-pi="${i}">×</button></span>`).join(''); });
  $d('#si_imgs').addEventListener('click', e => { const b = e.target.closest('[data-pi]'); if (b) { photos.splice(+b.dataset.pi, 1); b.parentNode.remove(); } else if (e.target.tagName === 'IMG') siPhoto(e.target.src); });
  $d('#si_ok').addEventListener('click', () => {
    let mat = $d('#si_mat').value;
    if (mat === '__new') {
      const nm = $d('#si_mn').value.trim(); if (!nm) { toast('Шинэ материалын нэрийг оруулна уу'); return; }
      const ex = S.materials.find(m => nlNorm(m.name) === nlNorm(nm));
      if (ex) mat = ex.name; else { const cls = $d('#si_mc').value; S.materials.push({ name: nm, rho: +$d('#si_mr').value || 7.85, price: +$d('#si_mp').value || 0, cls, rm: cls === 'al' ? 200 : cls === 'ss' ? 520 : cls === 'hx' ? 1250 : 420 }); mat = nm; }
    }
    const thk = +$d('#si_thk').value, qty = Math.max(1, Math.round(+$d('#si_q').value || 1));
    if (!(thk > 0)) { toast('Зузааныг оруулна уу'); return; }
    let outer, holes = [];
    if (md === 'rect') { const L = +$d('#si_L').value, W = +$d('#si_W').value; if (!(L > 0 && W > 0)) { toast('Урт, өргөнийг оруулна уу'); return; } outer = siRect(Math.max(L, W), Math.min(L, W)); }
    else { if (!sh.outer) { toast(md === 'dxf' ? 'DXF файл сонгоно уу' : 'Листийн хэлбэрийг зурна уу'); return; } outer = sh.outer; holes = sh.holes; }
    const res = siSave({ mat, thk, qty, outer, holes, price: +$d('#si_p').value || 0, ordered: $d('#si_od').value, recv: $d('#si_rd').value || today(), sup: $d('#si_sup').value.trim(), pr: $d('#si_pr').value.trim(), po: $d('#si_po').value.trim(),
      heat: $d('#si_heat').value.trim(), cert: $d('#si_cert').value.trim(), loc: $d('#si_loc').value.trim(), note: $d('#si_note').value.trim(), photos, toStock: $d('#si_stk').checked, toNest: $d('#si_nest').checked });
    d.remove(); toast(res);
  });
  setMode(mode); return d;
}
function siSave(o) {
  const rect = siIsRect(o.outer, o.holes), n = normalizePart(o.outer, o.holes), bb = bboxPts(flattenLoop(n.outer, 0.1));
  const L = Math.round(Math.max(bb.x1, bb.y1) * 10) / 10, W = Math.round(Math.min(bb.x1, bb.y1) * 10) / 10, size = `${nf(L, 0).replace(/\s/g, '')}×${nf(W, 0).replace(/\s/g, '')}`;
  const msg = [];
  let it = null;
  if (o.toStock) {
    it = rect ? stk().find(x => x.cat === 'plate' && !x.rem && nlMatEq(x.mat, o.mat) && Math.abs(+x.thk - o.thk) < 0.01 && nlSize(x) && nlKey(nlSize(x).L, nlSize(x).W) === nlKey(L, W)) : null;
    if (!it) it = stkNew({ name: rect ? `Лист ${o.mat}` : `Хэлбэртэй лист ${o.mat}`, cat: 'plate', mat: o.mat, thk: o.thk, size, unit: 'ш', loc: o.loc, note: rect ? '' : 'хэлбэртэй (DXF/зураг)' });
    stkMove(it, 'in', o.qty, { price: o.price, date: o.recv, note: [o.pr && 'PR ' + o.pr, o.po && 'PO ' + o.po, o.sup].filter(Boolean).join(' · ') || 'Лист бүртгэл' });
    msg.push(`агуулахад +${o.qty}`);
  }
  const lot = { id: uid(), lot: 1, heat: o.heat || `LOT-${o.pr || o.recv}`, cert: o.cert, mat: o.mat, thk: o.thk, L, W, qty: o.qty, used: 0, sup: o.sup, date: o.recv, ordered: o.ordered, pr: o.pr, po: o.po, price: o.price, loc: o.loc, note: o.note, photos: o.photos || [], stk: it ? it.id : '', shape: rect ? null : { outer: n.outer, holes: n.holes } };
  lots().unshift(lot); msg.push('лот ' + lot.heat);
  if (o.toNest) {
    if (rect) { nlUseSizes([{ L, W }]); msg.push('өрөлтийн лист'); }
    else { S.remnants.push({ id: uid(), no: remNo(), loc: o.loc, date: o.recv, src: o.pr ? 'PR ' + o.pr : 'Лист бүртгэл', mat: o.mat, thk: o.thk, L, W, qty: o.qty, shape: { outer: n.outer, holes: n.holes }, stk: it ? it.id : '', full: 1 }); S.useRem = true; msg.push('хэлбэртэй лист өрөлтөд'); }
  }
  save(); try { renderStock(); nlMount(); } catch (e) { }
  if (typeof renderWh === 'function' && !$('#stockMain')?.closest('[hidden]')) try { renderWh(); } catch (e) { }
  return `${o.mat} ${o.thk}мм ${size} × ${o.qty}: ${msg.join(', ')}`;
}

/* ---------- AutoCAD-like line drawing ---------- */
function siDraw(onDone, init) {
  const d = document.createElement('div'); d.className = 'skdlg si-dr';
  d.innerHTML = `<div class="skbox"><div class="si-hd"><h3>✏ Листийн хэлбэр зурах</h3><span class="muted" id="sd_st"></span><button class="btn ghost sm" data-x>✕</button></div>
    <div class="si-tb"><label class="check"><input type="checkbox" id="sd_or" ${SI.ortho ? 'checked' : ''}><span>Ortho (F8)</span></label>
      <label class="fld si-inl">Snap<select id="sd_sn">${[1, 5, 10, 50, 100].map(v => `<option${v === SI.snap ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <button class="btn sm" id="sd_u">↶ Буцаах (U)</button><button class="btn sm" id="sd_c">⊡ Хаах (C)</button><button class="btn sm ghost" id="sd_clr">Цэвэрлэх</button><button class="btn sm ghost" id="sd_fit">Бүтэн харах</button>
      <span class="sp" style="flex:1"></span><label class="fld si-inl">L<input id="sd_rl" type="number" value="6000" style="width:72px"></label><label class="fld si-inl">W<input id="sd_rw" type="number" value="1500" style="width:64px"></label><button class="btn sm" id="sd_rect">▭ Тэгш өнцөгт</button></div>
    <div class="si-cv"><canvas id="sd_cv"></canvas></div>
    <div class="si-cmd"><span>Команд:</span><input id="sd_in" autocomplete="off" placeholder="1500 · @1500<90 · @0,800 · 0,0 · C · U"><span class="muted" id="sd_hint">Эхний цэгийг дарна уу (эсвэл 0,0 гэж бичнэ)</span></div>
    <div class="addrow"><button class="btn primary" id="sd_ok" disabled>Хэлбэрийг ашиглах</button><button class="btn ghost" data-x>Болих</button><span class="note">Хулганы дугуй — томруулах, баруун/дунд товч чирэх — хөдөлгөх</span></div></div>`;
  document.body.appendChild(d);
  const cv = d.querySelector('#sd_cv'), inp = d.querySelector('#sd_in');
  SI.pts = init ? flattenLoop(init, 0.5).map(p => ({ x: p[0], y: p[1] })) : []; SI.closed = !!init; SI.cur = null; SI.view = null;
  const V = () => SI.view, toS = p => ({ x: V().ox + p.x * V().sc, y: V().oy - p.y * V().sc }), toW = (sx, sy) => ({ x: (sx - V().ox) / V().sc, y: (V().oy - sy) / V().sc });
  const fit = () => { const w = cv.clientWidth, h = cv.clientHeight, P = SI.pts.length ? SI.pts : [{ x: 0, y: 0 }, { x: 6000, y: 1500 }], xs = P.map(p => p.x), ys = P.map(p => p.y);
    const x0 = Math.min(0, ...xs), x1 = Math.max(...xs, x0 + 500), y0 = Math.min(0, ...ys), y1 = Math.max(...ys, y0 + 500), sc = Math.max(1e-4, Math.min((w - 80) / (x1 - x0), (h - 60) / (y1 - y0)));
    SI.view = { sc, ox: (w - (x1 - x0) * sc) / 2 - x0 * sc, oy: (h + (y1 - y0) * sc) / 2 + y0 * sc }; };
  const last = () => SI.pts[SI.pts.length - 1];
  const snapP = p => { const s = SI.snap; let q = { x: Math.round(p.x / s) * s, y: Math.round(p.y / s) * s };
    if (SI.ortho && last()) { const l = last(); if (Math.abs(q.x - l.x) > Math.abs(q.y - l.y)) q.y = l.y; else q.x = l.x; }
    if (SI.pts.length > 2) { const a = toS(SI.pts[0]), b = toS(q); if (Math.hypot(a.x - b.x, a.y - b.y) < 12) q = { ...SI.pts[0], close: 1 }; }
    return q; };
  const area = () => { let a = 0; SI.pts.forEach((p, i) => { const q = SI.pts[(i + 1) % SI.pts.length]; a += p.x * q.y - q.x * p.y; }); return a / 2; };
  const draw = () => {
    const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (w < 20 || h < 20) return; if (!SI.view || !(SI.view.sc > 0) || !isFinite(SI.view.sc)) fit(); if (!(SI.view.sc > 0)) return; const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dark = isDark(); x.fillStyle = dark ? '#10161d' : '#f7f9fb'; x.fillRect(0, 0, w, h);
    let g = 10; for (let k = 0; k < 30 && g * V().sc < 14; k++) g *= g % 3 ? 5 : 2; const a0 = toW(0, h), a1 = toW(w, 0);
    x.lineWidth = 1; for (let gx = Math.floor(a0.x / g) * g; gx <= a1.x; gx += g) { const sx = V().ox + gx * V().sc; x.strokeStyle = gx === 0 ? (dark ? '#4b5a6a' : '#9aa7b4') : (Math.round(gx / g) % 5 ? (dark ? '#18212b' : '#edf0f3') : (dark ? '#223040' : '#dde3e9')); x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx, h); x.stroke(); }
    for (let gy = Math.floor(a0.y / g) * g; gy <= a1.y; gy += g) { const sy = V().oy - gy * V().sc; x.strokeStyle = gy === 0 ? (dark ? '#4b5a6a' : '#9aa7b4') : (Math.round(gy / g) % 5 ? (dark ? '#18212b' : '#edf0f3') : (dark ? '#223040' : '#dde3e9')); x.beginPath(); x.moveTo(0, sy); x.lineTo(w, sy); x.stroke(); }
    if (SI.pts.length) {
      x.beginPath(); SI.pts.forEach((p, i) => { const s = toS(p); i ? x.lineTo(s.x, s.y) : x.moveTo(s.x, s.y); }); if (SI.closed) { x.closePath(); x.fillStyle = 'rgba(249,115,22,.14)'; x.fill(); }
      x.strokeStyle = '#ea580c'; x.lineWidth = 2; x.stroke();
      x.font = '11px ui-monospace,monospace'; x.fillStyle = dark ? '#e5e7eb' : '#1f2933';
      SI.pts.forEach((p, i) => { const q = SI.pts[i + 1] || (SI.closed ? SI.pts[0] : null); const s = toS(p); x.fillRect(s.x - 2.5, s.y - 2.5, 5, 5); if (!q) return; const t = toS(q), len = Math.hypot(q.x - p.x, q.y - p.y); if (len * V().sc > 40) x.fillText(nf(len, 0), (s.x + t.x) / 2 + 4, (s.y + t.y) / 2 - 4); });
    }
    if (!SI.closed && SI.cur) { const c = toS(SI.cur); x.strokeStyle = '#2563eb'; x.setLineDash([5, 4]); x.lineWidth = 1.2;
      if (last()) { const l = toS(last()); x.beginPath(); x.moveTo(l.x, l.y); x.lineTo(c.x, c.y); x.stroke(); const len = Math.hypot(SI.cur.x - last().x, SI.cur.y - last().y), ang = Math.atan2(SI.cur.y - last().y, SI.cur.x - last().x) * 180 / Math.PI;
        x.setLineDash([]); x.fillStyle = '#2563eb'; x.font = 'bold 12px ui-monospace,monospace'; x.fillText(`${nf(len, 0)} < ${nf((ang + 360) % 360, 0)}°`, c.x + 12, c.y - 10); }
      x.setLineDash([]); x.strokeStyle = SI.cur.close ? '#16a34a' : '#2563eb'; x.beginPath(); x.moveTo(c.x - 9, c.y); x.lineTo(c.x + 9, c.y); x.moveTo(c.x, c.y - 9); x.lineTo(c.x, c.y + 9); x.stroke(); if (SI.cur.close) x.strokeRect(c.x - 6, c.y - 6, 12, 12); }
    const A = Math.abs(area()), xs = SI.pts.map(p => p.x), ys = SI.pts.map(p => p.y);
    d.querySelector('#sd_st').textContent = SI.pts.length ? `${SI.pts.length} цэг · ${nf(Math.max(...xs) - Math.min(...xs), 0)}×${nf(Math.max(...ys) - Math.min(...ys), 0)} мм${SI.closed ? ` · ${nf(A / 1e6, 3)} м²` : ''}` : '';
    d.querySelector('#sd_hint').textContent = SI.closed ? '✓ Хаалттай хэлбэр' : SI.cur ? `X ${nf(SI.cur.x, 0)}  Y ${nf(SI.cur.y, 0)}` : 'Эхний цэгийг дарна уу (эсвэл 0,0)';
    d.querySelector('#sd_ok').disabled = !(SI.closed && SI.pts.length >= 3 && A > 1);
  };
  const add = p => { if (SI.closed) return; if (p.close || (SI.pts.length > 2 && Math.hypot(p.x - SI.pts[0].x, p.y - SI.pts[0].y) < 1e-6)) { SI.closed = true; } else { const l = last(); if (!l || Math.hypot(p.x - l.x, p.y - l.y) > 1e-6) SI.pts.push({ x: p.x, y: p.y }); }
    const s = toS(last() || p); if (s.x < 20 || s.y < 20 || s.x > cv.clientWidth - 20 || s.y > cv.clientHeight - 20) fit(); draw(); };
  const cmd = t => {
    t = t.trim().replace(/\s+/g, ''); if (!t) return; const N = '(-?\\d+(?:[.,]\\d+)?)', num = v => +String(v).replace(',', '.'); let m;
    if (/^[cC]$|^close$|^х$/i.test(t)) { if (SI.pts.length > 2) SI.closed = true; }
    else if (/^[uU]$/.test(t)) { if (SI.closed) SI.closed = false; else SI.pts.pop(); }
    else if ((m = t.match(new RegExp(`^@${N}<${N}$`)))) { const l = last() || { x: 0, y: 0 }; if (!last()) SI.pts.push(l); const a = num(m[2]) * Math.PI / 180; add({ x: l.x + num(m[1]) * Math.cos(a), y: l.y + num(m[1]) * Math.sin(a) }); }
    else if ((m = t.match(new RegExp(`^@${N}[,;]${N}$`)))) { const l = last() || { x: 0, y: 0 }; if (!last()) SI.pts.push(l); add({ x: l.x + num(m[1]), y: l.y + num(m[2]) }); }
    else if ((m = t.match(new RegExp(`^${N}[,;]${N}$`)))) add({ x: num(m[1]), y: num(m[2]) });
    else if ((m = t.match(new RegExp(`^${N}$`)))) { const L = num(m[1]); if (!last()) { SI.pts.push({ x: 0, y: 0 }); add({ x: L, y: 0 }); } else { const l = last(), c = SI.cur || { x: l.x + 1, y: l.y }; let dx = c.x - l.x, dy = c.y - l.y; if (SI.ortho) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } const k = Math.hypot(dx, dy) || 1; add({ x: l.x + dx / k * L, y: l.y + dy / k * L }); } }
    else { toast('Команд танигдсангүй: ' + t); return; }
    draw();
  };
  let pan = null;
  cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); if (pan) { V().ox += e.clientX - pan.x; V().oy += e.clientY - pan.y; pan = { x: e.clientX, y: e.clientY }; } SI.cur = snapP(toW(e.clientX - r.left, e.clientY - r.top)); draw(); });
  cv.addEventListener('mousedown', e => { if (e.button !== 0) { pan = { x: e.clientX, y: e.clientY }; e.preventDefault(); return; } if (SI.cur) add(SI.cur); inp.focus(); });
  addEventListener('mouseup', () => pan = null); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, w0 = toW(sx, sy), k = e.deltaY < 0 ? 1.18 : 1 / 1.18; V().sc *= k; V().ox = sx - w0.x * V().sc; V().oy = sy + w0.y * V().sc; draw(); }, { passive: false });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { cmd(inp.value); inp.value = ''; } else if (e.key === 'F8') { e.preventDefault(); SI.ortho = !SI.ortho; d.querySelector('#sd_or').checked = SI.ortho; } else if (e.key === 'Escape') { inp.value = ''; } });
  d.addEventListener('keydown', e => { if (e.key === 'F8' && e.target !== inp) { e.preventDefault(); SI.ortho = !SI.ortho; d.querySelector('#sd_or').checked = SI.ortho; } });
  d.querySelector('#sd_or').addEventListener('change', e => SI.ortho = e.target.checked);
  d.querySelector('#sd_sn').addEventListener('change', e => SI.snap = +e.target.value);
  d.querySelector('#sd_u').addEventListener('click', () => cmd('U'));
  d.querySelector('#sd_c').addEventListener('click', () => cmd('C'));
  d.querySelector('#sd_clr').addEventListener('click', () => { SI.pts = []; SI.closed = false; fit(); draw(); });
  d.querySelector('#sd_fit').addEventListener('click', () => { fit(); draw(); });
  d.querySelector('#sd_rect').addEventListener('click', () => { const L = +d.querySelector('#sd_rl').value, W = +d.querySelector('#sd_rw').value; if (!(L > 0 && W > 0)) return; SI.pts = [{ x: 0, y: 0 }, { x: L, y: 0 }, { x: L, y: W }, { x: 0, y: W }]; SI.closed = true; fit(); draw(); });
  d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => d.remove()));
  d.querySelector('#sd_ok').addEventListener('click', () => { let P = SI.pts.map(p => ({ x: p.x, y: p.y, b: 0 })); if (area() < 0) P = P.reverse(); d.remove(); onDone(P); });
  new ResizeObserver(() => { SI.view = null; draw(); }).observe(d.querySelector('.si-cv'));
  setTimeout(() => { draw(); inp.focus(); }, 30);
  return d;
}

/* ---------- cutting remnants: real leftover size + stepped shape ---------- */
function siRemOf(s) {
  if (!s || !s.pl || !s.pl.length || s.shapeInfo) return null;
  const L = s.L, W = s.W, g = (+S.s.gap || 0) + (+S.laser?.kerf || 0.2), minR = Math.max(50, +S.s.minRem || 300), m = +S.s.margin || 0;
  const bbs = s.pl.map(pl => { const p = R.parts.get(pl.id); return bboxPts(xformPts(p.flat.outer, pl.ang, pl.mir, pl.tx, pl.ty)); });
  const nb = Math.max(4, Math.min(30, Math.round(W / 100))), h = W / nb, step = 10;
  let runs = [];
  for (let i = 0; i < nb; i++) {
    const y0 = i * h, y1 = (i + 1) * h; let x = 0;
    for (const b of bbs) if (b.y1 + g > y0 && b.y0 - g < y1 && b.x1 > x) x = b.x1;
    x = x ? Math.min(L, Math.ceil((x + g) / step) * step) : 0;
    const r = runs[runs.length - 1]; if (r && r.x === x) r.y1 = y1; else runs.push({ y0, y1, x });
  }
  while (runs.length > 3) { let k = 0, best = Infinity; for (let i = 0; i < runs.length - 1; i++) { const dd = Math.abs(runs[i].x - runs[i + 1].x) * Math.min(runs[i].y1 - runs[i].y0, runs[i + 1].y1 - runs[i + 1].y0); if (dd < best) { best = dd; k = i; } } runs.splice(k, 2, { y0: runs[k].y0, y1: runs[k + 1].y1, x: Math.max(runs[k].x, runs[k + 1].x) }); }
  /* keep the largest block of bands that is at least minRem wide */
  let blk = [], cur = []; runs.forEach(r => { if (L - r.x >= minR) cur.push(r); else { if (cur.length) blk.push(cur); cur = []; } }); if (cur.length) blk.push(cur);
  const ar = b => b.reduce((a, r) => a + (L - r.x) * (r.y1 - r.y0), 0); blk.sort((a, b) => ar(b) - ar(a)); runs = blk[0];
  if (!runs || runs[runs.length - 1].y1 - runs[0].y0 < minR * 0.5 || ar(runs) < minR * minR) return null;
  const Y0 = runs[0].y0, Y1 = runs[runs.length - 1].y1;
  if (runs.length === 1) { const r = runs[0]; return { L: Math.max(L - r.x, Y1 - Y0), W: Math.min(L - r.x, Y1 - Y0), x: r.x, area: (L - r.x) * (Y1 - Y0), shape: null, pts: [[r.x, Y0], [L, Y0], [L, Y1], [r.x, Y1]] }; }
  const pts = [[runs[0].x, Y0], [L, Y0], [L, Y1]]; for (let i = runs.length - 1; i >= 0; i--) { pts.push([runs[i].x, runs[i].y1]); pts.push([runs[i].x, runs[i].y0]); }
  const P = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; return Math.abs(p[0] - q[0]) > 1e-6 || Math.abs(p[1] - q[1]) > 1e-6; });
  const outer = P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6; }).map(p => ({ x: p[0], y: p[1], b: 0 }));
  const n = normalizePart(outer, []), bb = bboxPts(flattenLoop(n.outer, 0.1));
  return { L: Math.round(bb.x1), W: Math.round(bb.y1), area: ar(runs), shape: { outer: n.outer, holes: [] }, pts: P };
}
/* every leftover of one result group (one per physical sheet) */
function siRems(g) { const out = []; (g.lays || []).forEach(l => { const r = siRemOf(l.sheet); if (r) for (let i = 0; i < (l.count || l.sheets.length || 1); i++) out.push({ ...r, lay: l.no }); }); return out; }
function siSaveRems(g, job) {
  const R0 = siRems(g), m = matOf(g.mat), saved = [];
  R0.forEach(r => {
    const L = Math.max(r.L, r.W), W = Math.min(r.L, r.W), rem = { id: uid(), no: remNo(), loc: '', date: today(), src: `${job ? job.no + ' · ' : ''}лист ${r.lay}`, mat: g.mat, thk: g.thk, L, W, qty: 1 };
    if (r.shape) rem.shape = r.shape;
    const kg = r.area * g.thk * (m.rho || 7.85) / 1e6;
    if (S.remToStock !== false && typeof stkNew === 'function') {
      const it = stkNew({ name: `Үлдэгдэл ${rem.no} ${g.mat}`, cat: 'plate', mat: g.mat, thk: g.thk, size: `${L}×${W}`, unit: 'ш', rem: rem.id, note: `Зүсвэрийн үлдэгдэл${r.shape ? ' (шаталсан хэлбэр)' : ''} · ${nf(r.area / 1e6, 3)} м² · ${nf(kg, 1)} кг` });
      stkMove(it, 'in', 1, { price: Math.round(kg * (+m.price || 0)), note: `Өрөлтийн үлдэгдэл ${rem.src}` }); rem.stk = it.id;
    }
    S.remnants.push(rem); saved.push(rem);
  });
  return saved;
}
/* a remnant used in a run leaves the warehouse too */
function siUseRem(id, n, job, pre) { const r = S.remnants.find(z => z.id === id) || { stk: pre && pre[id], no: '' }; const it = r.stk && stkFind(r.stk); if (it && +it.qty > 0) stkMove(it, 'out', Math.min(n, +it.qty), { job: job ? job.id : '', note: `Үлдэгдэл ${r.no} өрөлтөд` }); }

/* ---------- hooks into nestlink ---------- */
{ const _rr = nlResRows; nlResRows = function () { const G = _rr.apply(this, arguments); G.forEach(x => { x.rems = siRems(x.g); x.newRem = x.rems.length; }); return G; }; }
{ const _rh = nlResHTML;
  nlResHTML = function () {
    let h = _rh.apply(this, arguments); if (!h) return h;
    const G = nlResRows(), all = G.flatMap(x => x.rems.map(r => ({ ...r, g: x.g })));
    const card = all.length ? `<div class="si-rems"><div class="si-rh">♻ Зүсвэрийн үлдэгдэл — ${all.length} ш (үлдсэн хэмжээ, дүрсээр) ${R._remSaved ? '<span class="nl-pill nl-ok">нөөцөд хадгалсан</span>' : ''}</div>
      <div class="si-rl">${all.map(r => `<div class="si-r">${siSvg(r.shape ? r.shape.outer : siRect(r.L, r.W), 104, 56, r.shape ? 'shp' : '')}<b>${nf(Math.max(r.L, r.W), 0)}×${nf(Math.min(r.L, r.W), 0)}</b><small>${esc(r.g.mat)} ${r.g.thk}мм · лист ${r.lay}<br>${nf(r.area / 1e6, 3)} м²${r.shape ? ' · шаталсан' : ''}</small></div>`).join('')}</div>
      <div class="nl-act">${R._remSaved ? '' : '<button class="btn sm" data-sirem="1">♻ Үлдэгдлийг нөөцөд хадгалах</button>'}<label class="check"><input type="checkbox" data-siauto ${S.remAuto !== false ? 'checked' : ''}><span>Агуулахаас олгоход автоматаар хадгалах</span></label><label class="check"><input type="checkbox" data-sistk ${S.remToStock !== false ? 'checked' : ''}><span>Агуулахын бараанд бас бүртгэх</span></label></div></div>` : '';
    return h.replace(/<div class="nl-act">/, card + '<div class="nl-act">');
  };
}
function siSaveAll() {
  if (!R || R._remSaved) return 0; const job = typeof findJob === 'function' ? findJob(nlJobId()) : null; let n = 0;
  R.groups.forEach(g => n += siSaveRems(g, job).length); R._remSaved = true; save();
  if (job) jobLog(`Зүсвэрийн үлдэгдэл ${n} ш нөөцөд хадгалсан`, job);
  return n;
}
/* issue: remnants are now measured by real shape → replace the old trimmed-only rectangle logic */
{ const _is = nlIssue;
  nlIssue = function () {
    if (!R || R._issued) return;
    const job = typeof findJob === 'function' ? findJob(nlJobId()) : null, used = [];
    R.groups.forEach(g => { const u = {}; g.sheets.filter(s => s.kind === 'rem').forEach(s => u[s.remId] = (u[s.remId] || 0) + 1); used.push(u); g.sheets.forEach(s => { s._remOk0 = s.remOk; s.remOk = false; }); });
    const pre = Object.fromEntries((S.remnants || []).map(r => [r.id, r.stk])), autoSave = S.remAuto !== false && !R._remSaved;
    _is.apply(this, arguments);
    R.groups.forEach(g => g.sheets.forEach(s => { s.remOk = s._remOk0; delete s._remOk0; }));
    if (!R._issued) return;
    used.forEach(u => Object.entries(u).forEach(([id, n]) => siUseRem(id, n, job, pre)));
    if (autoSave) { const n = siSaveAll(); if (n) toast(`♻ ${n} үлдэгдэл нөөцөд хадгалагдлаа`); }
    save(); renderStock(); nlMount(); nlResMount();
  };
}
/* nestlink plate lookup must not count remnant items as full sheets */
{ const _np = nlPlates; nlPlates = function (mat, thk) { return _np(mat, thk).filter(p => !p.it.rem); }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sirem],[data-siin],[data-silot],[data-siuserem]'); if (!t) return;
  if (t.dataset.siuserem) { const it = stkFind(SK.sel), m = it && S.materials.find(x => nlMatEq(x.name, it.mat)); if (m) S.defMat = m.name; if (it && +it.thk) S.defThk = +it.thk; S.useRem = true; save(); nlOpenNestTab('stock'); toast('Үлдэгдлийг стандарт листээс өмнө ашиглана'); return; }
  if (t.dataset.sirem) { const n = siSaveAll(); renderStock(); nlMount(); nlResMount(); toast(n ? `♻ ${n} үлдэгдэл нөөцөд хадгалагдлаа` : 'Хадгалах үлдэгдэл алга'); }
  else if (t.dataset.siin) siIntake({ mode: t.dataset.siin, ...(t.dataset.mat ? { mat: t.dataset.mat, thk: +t.dataset.thk } : {}) });
  else if (t.dataset.silot) siPhoto(t.dataset.silot);
});
document.addEventListener('change', e => { if (e.target.matches('[data-siauto]')) { S.remAuto = e.target.checked; save(); } else if (e.target.matches('[data-sistk]')) { S.remToStock = e.target.checked; save(); } });

/* ---------- entry points: nest «Лист» tab, supply box, warehouse ---------- */
function siMountBar() {
  const ref = $('#sheetNow'); if (!ref || $('#siBar')) return;
  const b = document.createElement('div'); b.id = 'siBar'; b.className = 'si-bar';
  b.innerHTML = `<button class="btn primary sm" data-siin="rect">📥 Лист бүртгэх</button><button class="btn sm" data-siin="dxf">📐 AutoCAD-аас</button><button class="btn sm" data-siin="draw">✏ Зурж оруулах</button>`;
  const box = $('#nlSupplyS'); (box || ref).parentNode.insertBefore(b, box || ref);
}
{ const _st = renderStock; renderStock = function () { const r = _st.apply(this, arguments); siMountBar(); siRemThumbs(); return r; }; }
/* remnant list: show the outline of shaped remnants */
function siRemThumbs() { $$('#remList .srow[data-id]').forEach(row => { const r = S.remnants.find(z => z.id === row.dataset.id); if (!r || row.querySelector('.si-thumb')) return; const sp = row.querySelector('span'); if (sp) sp.insertAdjacentHTML('afterbegin', siSvg(r.shape ? r.shape.outer : siRect(r.L, r.W), 46, 26, r.shape ? 'shp' : '')); }); }
{ const _sh = nlSupplyHTML; nlSupplyHTML = function (where) { return _sh.apply(this, arguments).replace('</small></div>', `</small><button class="btn sm ghost si-hb" data-siin="rect" title="Лист / материал бүртгэх">📥</button></div>`); }; }
/* warehouse plate page: material lots with PR, supplier, dates, photos */
{ const _wc = nlWhCard;
  nlWhCard = function (it) {
    const L = lots().filter(c => c.stk === it.id || (nlMatEq(c.mat, it.mat || it.name) && +c.thk === +it.thk && (!c.stk || c.stk === it.id)));
    const r = it.rem && S.remnants.find(z => z.id === it.rem);
    if (it.rem) return `<div class="jcard nl-wh"><div class="bcard-h">♻ Зүсвэрийн үлдэгдэл ${esc(r ? r.no : '')}</div><div class="jbody si-remwh">${r ? siSvg(r.shape ? r.shape.outer : siRect(r.L, r.W), 220, 110, r.shape ? 'shp' : '') + `<div>${nf(r.L, 0)} × ${nf(r.W, 0)} мм · ${esc(r.mat)} ${r.thk}мм${r.shape ? ' · шаталсан хэлбэр' : ''}<br><span class="muted">${esc(r.src || '')} · ${esc(r.date || '')}</span><div class="nl-act"><button class="btn primary sm" data-siuserem="1">✂ Үлдэгдлийг өрөлтөд ашиглах</button></div></div>` : '<p class="note">Өрөлтийн үлдэгдлийн бүртгэлээс аль хэдийн хасагдсан (ашиглагдсан).</p>'}</div></div>`;
    return _wc.apply(this, arguments)
      + `<div class="jcard nl-wh"><div class="bcard-h">📥 Материалын бүртгэл (лот) <span class="sp" style="flex:1"></span><button class="btn sm" data-siin="rect" data-mat="${esc(it.mat || '')}" data-thk="${+it.thk || ''}">+ Бүртгэх</button></div>
      ${L.length ? `<div class="tblwrap" style="border:0"><table class="dt"><thead><tr><th>Ирсэн</th><th>Захиалсан</th><th>PR / PO</th><th>Нийлүүлэгч</th><th>Хайлалт</th><th class="r">Тоо</th><th>Зураг</th></tr></thead><tbody>
      ${L.map(c => `<tr><td class="num">${esc(c.date || '')}</td><td class="num">${esc(c.ordered || '—')}</td><td>${esc([c.pr, c.po].filter(Boolean).join(' / ') || '—')}</td><td>${esc(c.sup || '—')}</td><td class="num"><b>${esc(c.heat)}</b>${c.cert ? '<br><small>' + esc(c.cert) + '</small>' : ''}</td><td class="r num">${c.qty}${c.used ? ` <small class="muted">(−${c.used})</small>` : ''}</td>
        <td class="si-lph">${(c.photos || []).map(u => `<img src="${u}" data-silot="${u}" alt="">`).join('') || '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="jbody"><p class="note">Лот алга. «+ Бүртгэх» дарж хэзээ, хаанаас, ямар PR-ээр авсныг зурагтай нь оруулна.</p></div>'}</div>`;
  };
}
try { siMountBar(); siRemThumbs(); nlMount(); } catch (e) { }
