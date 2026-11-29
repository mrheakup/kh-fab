/* ================= Kh International — Инженер 2: DXF үүсгэгч, стандарт эд анги, механик тооцоо (багана, гол, гидравлик,
   насос/хоолой, дулааны тэлэлт), WPS/PQR (AWS D1.1 · ASME IX), SOP / ажлын заавар, 5 Why + Fishbone (NCR-тэй холбоотой).
   Built natively for the app (ideas from text-to-cad DXF skill, engineering-skills, welding-qualification, manufacturing SOP/RCA). */
ENG_TOOLS.push(
  ['dxf', 'DXF үүсгэгч', 'Фланц, жийргэвч, суурь хавтан, чих, гуссет… → DXF / өрөлт'],
  ['parts', 'Стандарт эд анги', 'Боолт, самар, шайб, холхивч, хоолой, фланц, шпон'],
  ['column', 'Багана — тогтворжилт', 'Эйлер / Жонсон, K коэффициент, зөвшөөрөгдөх ачаалал'],
  ['shaft', 'Гол (тэнхлэг) — диаметр', 'Чадал, эргэлт → момент, ASME голын томьёо, шпон'],
  ['hyd', 'Гидравлик цилиндр', 'Түлхэх/татах хүч, хурд, тос, штокийн тогтворжилт'],
  ['pump', 'Насос ба хоолой', 'Хурд, Re, үрэлтийн алдагдал, даралт, чадал'],
  ['therm', 'Дулааны тэлэлт, суулгалт', 'ΔL, хязгаарлагдсан хүчдэл, халааж суулгах температур'],
  ['wps', 'WPS / PQR — гагнуурын процедур', 'AWS D1.1 · ASME IX, зузааны муж, байрлал, дулааны оролт'],
  ['sop', 'SOP / ажлын заавар', 'Токарь, лазер, гагнуур, засвар — алхам, ХАБ, PDF'],
  ['rca', 'Согогийн шалтгаан — 5 Why, Fishbone', '6M загасны яс, 5 яагаад, арга хэмжээ → NCR']);
const E2 = ['dxf', 'parts', 'column', 'shaft', 'hyd', 'pump', 'therm', 'wps', 'sop', 'rca'];
Object.assign(EV0, {
  dxf: { sh: 'ring', mat: '', thk: 10, qty: 1, name: '' }, parts: { cat: 'bolt', q: '' },
  column: { sec: 'rhs', mat: 2, L: 3000, K: '1', P: 100, sf: 1.67, B: 100, H: 100, t: 5, b: 100, h: 20, d: 60, D: 114, tw: 6, tf: 10 },
  shaft: { P: 7.5, n: 1450, M: 0, mat: 6, Km: 1.5, Kt: 1.0, key: 1, Lt: 1000, th: 0.25 },
  hyd: { D: 80, d: 45, p: 160, Q: 40, s: 500, F: 0, K: '2' },
  pump: { Q: 30, dn: 80, L: 50, Ksum: 5, Hs: 15, fl: 'water', eta: 70, rough: 0.045, p2: 0 },
  therm: { mat: 'steel', L: 6000, T1: 20, T2: 80, A: 1000, d: 60, i: 0.03, c: 0.03, Ta: 20 } });
/* ---------- shared bits ---------- */
const e2Dl = (name, text) => { if (typeof saveFile === 'function') saveFile(name, new Blob([text], { type: 'application/dxf' }), 'application/dxf'); };
const e2Upd = () => { engSave(); save(); };
function e2Bind(el, rec, re, cb) {   // inputs: data-f="key" (dot path allowed) — numbers stay numbers
  el.querySelectorAll('[data-f]').forEach(i => i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' || i.type === 'date' ? 'change' : 'input', () => {
    const p = i.dataset.f.split('.'); let o = rec; for (let k = 0; k < p.length - 1; k++) o = o[p[k]] = o[p[k]] || (isNaN(p[k + 1]) ? {} : []);
    o[p[p.length - 1]] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value;
    save(); if (cb) cb(i); if (re && (i.tagName === 'SELECT' || i.type === 'checkbox')) re();
  }));
}
const fIn = (f, l, v, o = {}) => o.sel ? `<label class="fld${o.w ? ' ' + o.w : ''}">${l}<select data-f="${f}">${o.sel.map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`; }).join('')}</select></label>`
  : o.area ? `<label class="fld${o.w ? ' ' + o.w : ''}">${l}<textarea data-f="${f}" rows="${o.area}">${esc(v ?? '')}</textarea></label>`
  : o.chk ? `<label class="check"><input type="checkbox" data-f="${f}"${v ? ' checked' : ''}><span>${l}</span></label>`
  : `<label class="fld${o.w ? ' ' + o.w : ''}">${l}<input data-f="${f}" type="${o.t || (typeof v === 'number' ? 'number' : 'text')}"${o.t === 'number' || typeof v === 'number' ? ' step="any" class="mono"' : ''} value="${esc(v ?? '')}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.list ? ` list="${o.list}"` : ''}></label>`;
/* section with min. moment of inertia (buckling) */
function e2Sec(s, p) {
  const v = k => +p[k] || 0, sp = secProps(s, p); let Imin = sp.I;
  if (s === 'rect') Imin = Math.max(v('b'), v('h')) * Math.min(v('b'), v('h')) ** 3 / 12;
  else if (s === 'rhs') { const bi = v('B') - 2 * v('t'), hi = v('H') - 2 * v('t'); Imin = Math.min(v('B') * v('H') ** 3 - bi * hi ** 3, v('H') * v('B') ** 3 - hi * bi ** 3) / 12; }
  else if (s === 'ibeam') Imin = 2 * v('tf') * v('B') ** 3 / 12 + (v('H') - 2 * v('tf')) * v('tw') ** 3 / 12;
  return { A: sp.A, I: sp.I, Imin, r: sp.A ? Math.sqrt(Imin / sp.A) : 0 };
}

/* ================= DXF generator ================= */
const FL_PN16 = [[15, 21.3, 95, 65, 4, 14, 14], [20, 26.9, 105, 75, 4, 14, 16], [25, 33.7, 115, 85, 4, 14, 16], [32, 42.4, 140, 100, 4, 18, 16], [40, 48.3, 150, 110, 4, 18, 16], [50, 60.3, 165, 125, 4, 18, 18], [65, 76.1, 185, 145, 8, 18, 18], [80, 88.9, 200, 160, 8, 18, 20],
  [100, 114.3, 220, 180, 8, 18, 20], [125, 139.7, 250, 210, 8, 18, 22], [150, 168.3, 285, 240, 8, 22, 22], [200, 219.1, 340, 295, 12, 22, 24], [250, 273, 405, 355, 12, 26, 26], [300, 323.9, 460, 410, 12, 26, 28], [350, 355.6, 520, 470, 16, 26, 30], [400, 406.4, 580, 525, 16, 30, 32], [500, 508, 715, 650, 20, 33, 34]];   // DN, pipe OD, D, K, n, hole, plate t (EN 1092-1 PN16, type 01 — typical)
const FL_150 = [['½"', 21.3, 88.9, 60.3, 4, 15.9, 11.2], ['¾"', 26.7, 98.6, 69.9, 4, 15.9, 12.7], ['1"', 33.4, 108, 79.4, 4, 15.9, 14.2], ['1½"', 48.3, 127, 98.4, 4, 15.9, 17.5], ['2"', 60.3, 152.4, 120.7, 4, 19.1, 19.1], ['3"', 88.9, 190.5, 152.4, 4, 19.1, 23.9],
  ['4"', 114.3, 228.6, 190.5, 8, 19.1, 23.9], ['6"', 168.3, 279.4, 241.3, 8, 22.4, 25.4], ['8"', 219.1, 342.9, 298.5, 8, 22.4, 28.4], ['10"', 273, 406.4, 362, 12, 25.4, 30.2], ['12"', 323.9, 482.6, 431.8, 12, 25.4, 31.8]];   // ASME B16.5 Class 150
function e2Shape(o) {
  const S0 = SHAPES[o.sh] || SHAPES.ring, v = {}; (S0.f || []).forEach(([k, , d]) => v[k] = o['p_' + o.sh + '_' + k] ?? d);
  return { S0, v, r: S0.build(v) };
}
function e2DxfText(r, o) {
  const W = dxfWriter(); W.loop('OUTER', r.outer); r.holes.forEach(h => W.loop('INNER', h));
  const bb = bboxPts(flattenLoop(r.outer, 0.1)); W.text('LABEL', (bb.x0 + bb.x1) / 2, bb.y0 - 12, 6, `${o.name || (SHAPES[o.sh] || {}).label || ''} · ${o.mat || ''} ${o.thk}mm × ${o.qty}`);
  return W.doc();
}
function e2PathSvg(r, w = 420, h = 300) {
  const rings = [r.outer, ...r.holes].map(l => flattenLoop(l, 0.2)), bb = bboxPts(rings[0]), sw = bb.x1 - bb.x0 || 1, sh = bb.y1 - bb.y0 || 1, k = Math.min((w - 40) / sw, (h - 40) / sh);
  const X = x => 20 + (x - bb.x0) * k + (w - 40 - sw * k) / 2, Y = y => h - 20 - (y - bb.y0) * k - (h - 40 - sh * k) / 2;
  const d = rings.map(R => 'M' + R.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('L') + 'Z').join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="e2-prev"><path d="${d}" fill-rule="evenodd"/><text x="${w / 2}" y="${h - 4}" text-anchor="middle">${nf(sw, 1)} × ${nf(sh, 1)} мм</text></svg>`;
}
function e2RenderDxf(el, o) {
  if (!o.mat) o.mat = S.defMat; let res, err = '';
  const { S0, v } = (() => { const S0 = SHAPES[o.sh] || SHAPES.ring, v = {}; (S0.f || []).forEach(([k, , d]) => v[k] = o['p_' + o.sh + '_' + k] ?? d); return { S0, v }; })();
  try { res = S0.build(v); } catch (e) { err = e.message; }
  const inf = res ? partInfo({ outer: res.outer, holes: res.holes }) : null, m = matOf(o.mat), kg = inf ? inf.area * o.thk * (m.rho || 7.85) / 1e6 : 0;
  el.innerHTML = `<div class="dhead"><div><h2>DXF үүсгэгч</h2><p class="muted">Параметрээр 2D хэлбэр → DXF (AutoCAD R12, OUTER/INNER давхарга) эсвэл шууд лазер өрөлтөд</p></div></div>
  <div class="enggrid"><div class="jcard"><div class="bcard-h">Хэлбэр</div><div class="jbody">
    <div class="e2-shapes">${SHAPE_CATS.map(([c, l]) => `<div><small>${l}</small>${Object.entries(SHAPES).filter(([, x]) => x.cat === c).map(([k, x]) => `<button class="nl-chip${k === o.sh ? ' on' : ''}" data-sh="${k}">${esc(x.label)}</button>`).join('')}</div>`).join('')}</div>
    ${o.sh === 'ring' ? `<div class="e2-pre"><label class="fld">Стандарт фланц (жишиг)<select id="e2fl"><option value="">— сонгох —</option><optgroup label="EN 1092-1 PN16">${FL_PN16.map((r, i) => `<option value="p${i}">DN${r[0]} · Ø${r[2]} · ${r[4]}×Ø${r[5]}</option>`).join('')}</optgroup><optgroup label="ASME B16.5 Class 150">${FL_150.map((r, i) => `<option value="a${i}">NPS ${r[0]} · Ø${r[2]} · ${r[4]}×Ø${r[5]}</option>`).join('')}</optgroup></select></label></div>` : ''}
    <div class="jgrid">${(S0.f || []).map(([k, l, d]) => `<label class="fld">${esc(l)}<input type="number" step="any" class="mono" data-p="${k}" value="${esc(v[k])}"></label>`).join('')}</div>
    <div class="jgrid">${fIn('name', 'Нэр', o.name, { ph: S0.label })}${fIn('mat', 'Материал', o.mat, { sel: S.materials.map(x => x.name) })}${fIn('thk', 'Зузаан, мм', +o.thk)}${fIn('qty', 'Тоо, ш', +o.qty)}</div>
  </div></div>
  <div class="jcard"><div class="bcard-h">Урьдчилан харах</div><div class="jbody" id="e2out">${err ? `<div class="engv bad">✗ ${esc(err)}</div>` : e2PathSvg(res) + engRes([['Хэмжээ', `${nf(inf.w, 1)} × ${nf(inf.h, 1)} мм`], ['Талбай (нүх хасагдсан)', `${nf(inf.area / 1e6, 4)} м²`], ['Жин 1 ш', `${nf(kg, 2)} кг`], ['Зүсэлтийн урт', `${nf(inf.cut / 1000, 3)} м`], ['Цоолт', inf.pierce], ['Нийт жин', `${nf(kg * o.qty, 1)} кг`]])}
    <div class="addrow"><button class="btn primary" id="e2dl"${err ? ' disabled' : ''}>⬇ DXF татах</button><button class="btn" id="e2nest"${err ? ' disabled' : ''}>✂ Лазер өрөлтөд нэмэх</button></div></div></div></div>
  <p class="note">Хэмжээ мм. Фланцын стандарт утга нь жишиг — захиалгын зургаар шалгана. DXF нь AutoCAD, CorelDRAW, лазерын CAM-д шууд нээгдэнэ.</p>`;
  const re = () => renderEng();
  el.querySelectorAll('[data-sh]').forEach(b => b.addEventListener('click', () => { o.sh = b.dataset.sh; e2Upd(); re(); }));
  el.querySelectorAll('[data-p]').forEach(i => i.addEventListener('change', () => { o['p_' + o.sh + '_' + i.dataset.p] = +i.value; e2Upd(); re(); }));
  e2Bind(el, o, null, i => { engSave(); if (i.tagName === 'SELECT' || i.dataset.f === 'thk' || i.dataset.f === 'qty') re(); });
  const fl = el.querySelector('#e2fl'); if (fl) fl.addEventListener('change', () => { const k = fl.value; if (!k) return; const r = k[0] === 'p' ? FL_PN16[+k.slice(1)] : FL_150[+k.slice(1)];
    Object.assign(o, { p_ring_D: r[2], p_ring_d: Math.round((r[1] + 1) * 10) / 10, p_ring_n: r[4], p_ring_h: r[5], p_ring_P: r[3], thk: r[6], name: k[0] === 'p' ? `Фланц DN${r[0]} PN16` : `Фланц NPS ${r[0]} Cl150` }); e2Upd(); re(); });
  const dl = el.querySelector('#e2dl'); if (dl && res) dl.addEventListener('click', () => e2Dl(safeName(`${o.name || S0.label}_${o.thk}mm_x${o.qty}`) + '.dxf', e2DxfText(res, o)));
  const ns = el.querySelector('#e2nest'); if (ns && res) ns.addEventListener('click', () => {
    const n = normalizePart(res.outer, res.holes);
    S.parts.push({ id: uid(), name: o.name || S0.label, qty: Math.max(1, Math.round(+o.qty || 1)), mat: o.mat, thk: +o.thk, rot: true, mir: false, prio: 0, outer: n.outer, holes: n.holes });
    save(); try { renderParts(); } catch (e) { } toast(`Өрөлтөд нэмэгдлээ: ${o.name || S0.label} × ${o.qty}`);
  });
}

/* ================= standard parts ================= */
const P_WASH = { 6: [6.4, 12, 1.6], 8: [8.4, 16, 1.6], 10: [10.5, 20, 2], 12: [13, 24, 2.5], 14: [15, 28, 2.5], 16: [17, 30, 3], 20: [21, 37, 3], 24: [25, 44, 4], 27: [28, 50, 4], 30: [31, 56, 4], 36: [37, 66, 5] };   // ISO 7089
const P_NUT = { 6: 5.2, 8: 6.8, 10: 8.4, 12: 10.8, 14: 12.8, 16: 14.8, 20: 18, 24: 21.5, 27: 23.8, 30: 25.6, 36: 31 };   // ISO 4032 m
const P_K = { 6: 4, 8: 5.3, 10: 6.4, 12: 7.5, 14: 8.8, 16: 10, 18: 11.5, 20: 12.5, 22: 14, 24: 15, 27: 17, 30: 18.7, 33: 21, 36: 22.5, 42: 26, 48: 30 };   // ISO 4014 head height k
const P_LR = { 6: [8, 100], 8: [10, 150], 10: [12, 200], 12: [16, 260], 14: [20, 300], 16: [25, 300], 18: [30, 300], 20: [30, 300], 22: [40, 300], 24: [40, 300], 27: [50, 300], 30: [60, 300], 33: [70, 300], 36: [70, 300], 42: [90, 300], 48: [100, 300] };
const P_LEN = [8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200, 220, 240, 260, 280, 300];
const boltLens = d => P_LEN.filter(l => l >= (P_LR[d] || [8, 300])[0] && l <= (P_LR[d] || [8, 300])[1]);
const boltThr = (d, L) => L <= 125 ? 2 * d + 6 : L <= 200 ? 2 * d + 12 : 2 * d + 25;   // ISO 4014 thread length b
const hexA = s => 0.866 * s * s;
function boltKg(d, L) { const b = BOLTS.find(x => x[0] === d); if (!b) return 0; const k = P_K[d] || 0.7 * d, thr = Math.min(L, boltThr(d, L)), ds = d - 0.9382 * b[1] / 2;   // shank + threaded part (≈ pitch-dia) + head
  return (hexA(b[3]) * k * 0.95 + Math.PI * d * d / 4 * (L - thr) + Math.PI * ds * ds / 4 * thr) * 7.85e-6; }
const nutKg = d => { const b = BOLTS.find(x => x[0] === d); return b ? (hexA(b[3]) - Math.PI * d * d / 4 * 0.85) * (P_NUT[d] || 0.8 * d) * 0.95 * 7.85e-6 : 0; };
const washKg = d => { const w = P_WASH[d]; return w ? Math.PI * (w[1] ** 2 - w[0] ** 2) / 4 * w[2] * 7.85e-6 : 0; };
const P_BRG = [['6200', 10, 30, 9, 5.07, 2.36], ['6201', 12, 32, 10, 6.89, 3.1], ['6202', 15, 35, 11, 7.8, 3.75], ['6203', 17, 40, 12, 9.56, 4.75], ['6204', 20, 47, 14, 12.7, 6.55], ['6205', 25, 52, 15, 14, 7.8], ['6206', 30, 62, 16, 19.5, 11.2], ['6207', 35, 72, 17, 25.5, 15.3], ['6208', 40, 80, 18, 30.7, 19], ['6209', 45, 85, 19, 33.2, 21.6], ['6210', 50, 90, 20, 35.1, 23.2], ['6211', 55, 100, 21, 43.6, 29], ['6212', 60, 110, 22, 47.5, 32.5], ['6213', 65, 120, 23, 55.9, 40.5], ['6214', 70, 125, 24, 61.8, 45], ['6215', 75, 130, 25, 66.3, 49], ['6216', 80, 140, 26, 70.2, 55],
  ['6300', 10, 35, 11, 8.52, 3.4], ['6301', 12, 37, 12, 10.1, 4.15], ['6302', 15, 42, 13, 11.9, 5.4], ['6303', 17, 47, 14, 14.3, 6.55], ['6304', 20, 52, 15, 16.8, 7.8], ['6305', 25, 62, 17, 23.4, 11.6], ['6306', 30, 72, 19, 29.6, 16], ['6307', 35, 80, 21, 35.1, 19], ['6308', 40, 90, 23, 42.3, 24], ['6309', 45, 100, 25, 55.3, 31.5], ['6310', 50, 110, 27, 65, 38], ['6311', 55, 120, 29, 74.1, 45], ['6312', 60, 130, 31, 85.2, 52], ['6313', 65, 140, 33, 97.5, 60], ['6314', 70, 150, 35, 111, 68], ['6315', 75, 160, 37, 119, 76.5], ['6316', 80, 170, 39, 130, 86.5]];   // d, D, B, C kN, C0 kN (typical catalogue)
const P_PIPE = [[15, '½"', 21.3, 2.77, 3.73], [20, '¾"', 26.7, 2.87, 3.91], [25, '1"', 33.4, 3.38, 4.55], [32, '1¼"', 42.2, 3.56, 4.85], [40, '1½"', 48.3, 3.68, 5.08], [50, '2"', 60.3, 3.91, 5.54], [65, '2½"', 73, 5.16, 7.01], [80, '3"', 88.9, 5.49, 7.62], [100, '4"', 114.3, 6.02, 8.56], [125, '5"', 141.3, 6.55, 9.53], [150, '6"', 168.3, 7.11, 10.97], [200, '8"', 219.1, 8.18, 12.7], [250, '10"', 273, 9.27, 15.09], [300, '12"', 323.8, 10.31, 17.48], [350, '14"', 355.6, 11.13, 19.05], [400, '16"', 406.4, 12.7, 21.44], [500, '20"', 508, 15.09, 26.19]];   // DN, NPS, OD, Sch40, Sch80 (ASME B36.10)
const P_KEY = [[6, 8, 2, 2, 1.2], [8, 10, 3, 3, 1.8], [10, 12, 4, 4, 2.5], [12, 17, 5, 5, 3], [17, 22, 6, 6, 3.5], [22, 30, 8, 7, 4], [30, 38, 10, 8, 5], [38, 44, 12, 8, 5], [44, 50, 14, 9, 5.5], [50, 58, 16, 10, 6], [58, 65, 18, 11, 7], [65, 75, 20, 12, 7.5], [75, 85, 22, 14, 9], [85, 95, 25, 14, 9], [95, 110, 28, 16, 10], [110, 130, 32, 18, 11], [130, 150, 36, 20, 12], [150, 170, 40, 22, 13]];   // DIN 6885-A: d from–to, b, h, t1
const keyFor = d => P_KEY.find(k => d > k[0] && d <= k[1]);
function e2RenderParts(el, o) {
  const q = lc(o.q || ''), hit = s => !q || lc(s).includes(q);
  const cats = [['bolt', 'Боолт, самар, шайб'], ['brg', 'Холхивч 62xx / 63xx'], ['pipe', 'Хоолой'], ['flange', 'Фланц'], ['key', 'Шпон (DIN 6885)']];
  let body = '';
  if (o.cat === 'bolt') { const bd = +(o.bd || 20), lens = boltLens(bd), bl = lens.includes(+o.bl) ? +o.bl : (lens.find(l => l >= 60) || lens[0]), n = Math.max(1, +(o.bn || 1));
    const kb = boltKg(bd, bl), kn = nutKg(bd), kw = washKg(bd), set = kb + kn + 2 * kw, B0 = BOLTS.find(x => x[0] === bd);
    body = `<div class="e2-bolt"><div class="jgrid">${fIn('bd', 'Боолт', bd, { sel: BOLTS.map(b => [b[0], 'M' + b[0] + ' × ' + b[1]]) })}${fIn('bl', 'Урт L, мм', bl, { sel: lens.map(l => [l, l + ' мм']) })}${fIn('bn', 'Тоо, иж', n)}</div>
      ${engRes([['Боолт ISO 4014/4017 M' + bd + '×' + bl, `<span style="font-size:17px">${nf(kb * 1000, 1)} г</span>`], ['Самар ISO 4032 (m = ' + (P_NUT[bd] || '—') + ' мм)', `${nf(kn * 1000, 1)} г`], ['Шайб ISO 7089 ×2', `${nf(kw * 2000, 1)} г`], ['Нэг иж (боолт + самар + 2 шайб)', `<b>${nf(set * 1000, 1)} г</b>`], [`Нийт ${n} иж`, `<span style="font-size:17px">${nf(set * n, 2)} кг</span>`], ['1000 ширхэг боолт', `${nf(kb * 1000, 1)} кг`], ['Эргийн урт b (ISO 4014)', bl <= boltThr(bd, bl) + 2.5 * B0[1] ? 'Бүтэн эрэг (ISO 4017)' : `${boltThr(bd, bl)} мм`], ['Толгойн өндөр k / түлхүүр S', `${P_K[bd] || '—'} / ${B0[3]} мм`], ['Байж болох урт', `${lens[0]} – ${lens[lens.length - 1]} мм`]])}
      <div class="e2-lens">${lens.map(l => `<button class="nl-chip${l === bl ? ' on' : ''}" data-blen="${l}">${l}</button>`).join('')}</div></div>
      <table class="dt"><thead><tr><th>Хэмжээ</th><th class="r">Алхам</th><th class="r">As, мм²</th><th class="r">S</th><th class="r">k</th><th class="r">Нүх</th><th class="r">Самар m</th><th class="r">Шайб d1×d2×h</th><th>Байж болох урт, мм</th><th class="r">Жин, г (L=50 / 100)</th><th class="r">Самар, г</th><th></th></tr></thead><tbody>${BOLTS.filter(b => hit('M' + b[0])).map(b => { const w = P_WASH[b[0]], ls = boltLens(b[0]); return `<tr class="${b[0] === bd ? 'e2-on' : ''}"><td><button class="linkbtn" data-bsel="${b[0]}"><b>M${b[0]}</b></button></td><td class="r num">${b[1]}</td><td class="r num">${b[2]}</td><td class="r num">${b[3]}</td><td class="r num">${P_K[b[0]] || '—'}</td><td class="r num">${b[4]}</td><td class="r num">${P_NUT[b[0]] || '—'}</td><td class="r num">${w ? `${w[0]}×${w[1]}×${w[2]}` : '—'}</td><td class="num">${ls[0]}–${ls[ls.length - 1]}</td><td class="r num">${ls.includes(50) ? nf(boltKg(b[0], 50) * 1000, 0) : '—'} / ${ls.includes(100) ? nf(boltKg(b[0], 100) * 1000, 0) : '—'}</td><td class="r num">${P_NUT[b[0]] ? nf(nutKg(b[0]) * 1000, 0) : '—'}</td><td>${w ? `<button class="nl-chip" data-wdxf="${b[0]}">шайб DXF</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="note">Жин тооцоолсон (ган 7.85 г/см³, эрэгтэй хэсэгт дундаж диаметр) — каталогоос ±3%. Урт 8…300 мм ISO стандарт эгнээ; 150 мм-ээс дээш ихэвчлэн захиалгаар. Цайрдсан бол +3–5%.</p>`; }
  else if (o.cat === 'brg') body = `<div class="jgrid">${fIn('rpm', 'Эргэлт, об/мин', +(o.rpm ?? 1450))}${fIn('Pkn', 'Эквивалент ачаалал P, кН', +(o.Pkn ?? 2))}</div><table class="dt"><thead><tr><th>Холхивч</th><th class="r">d</th><th class="r">D</th><th class="r">B</th><th class="r">C, кН</th><th class="r">C0, кН</th><th class="r">L10h, цаг</th></tr></thead><tbody>${P_BRG.filter(b => hit(b[0]) || hit('d' + b[1]) || (q && +q === b[1])).map(b => { const L = Math.pow(b[4] / Math.max(0.01, +(o.Pkn ?? 2)), 3) * 1e6 / 60 / Math.max(1, +(o.rpm ?? 1450)); return `<tr><td><b>${b[0]}</b> <small class="muted">(-2RS, -ZZ)</small></td><td class="r num">${b[1]}</td><td class="r num">${b[2]}</td><td class="r num">${b[3]}</td><td class="r num">${b[4]}</td><td class="r num">${b[5]}</td><td class="r num ${L < 10000 ? 'late' : ''}">${L > 1e6 ? '>1 сая' : nf(L, 0)}</td></tr>`; }).join('')}</tbody></table><p class="note">L10h = (C/P)³·10⁶ / (60·n). Үйлдвэрлэгчээс (SKF, FAG, ZWZ, HRB) хамааран C утга ±10% ялгаатай.</p>`;
  else if (o.cat === 'pipe') body = `<table class="dt"><thead><tr><th>DN</th><th>NPS</th><th class="r">OD, мм</th><th class="r">Sch40 t</th><th class="r">Sch40 кг/м</th><th class="r">Sch80 t</th><th class="r">Sch80 кг/м</th><th class="r">ID (Sch40)</th></tr></thead><tbody>${P_PIPE.filter(p => hit('DN' + p[0]) || hit(p[1]) || hit(String(p[2]))).map(p => { const kg = t => (p[2] - t) * t * 0.02466; return `<tr><td><b>DN${p[0]}</b></td><td>${p[1]}</td><td class="r num">${p[2]}</td><td class="r num">${p[3]}</td><td class="r num">${nf(kg(p[3]), 2)}</td><td class="r num">${p[4]}</td><td class="r num">${nf(kg(p[4]), 2)}</td><td class="r num">${nf(p[2] - 2 * p[3], 1)}</td></tr>`; }).join('')}</tbody></table>`;
  else if (o.cat === 'flange') body = `<table class="dt"><thead><tr><th>Стандарт</th><th>Хэмжээ</th><th class="r">D</th><th class="r">PCD K</th><th class="r">Нүх</th><th class="r">Хоолой OD</th><th class="r">t (хавтан)</th><th></th></tr></thead><tbody>${FL_PN16.filter(r => hit('DN' + r[0]) || hit('pn16')).map((r, i) => `<tr><td>EN 1092-1 PN16</td><td><b>DN${r[0]}</b></td><td class="r num">${r[2]}</td><td class="r num">${r[3]}</td><td class="r num">${r[4]}×Ø${r[5]}</td><td class="r num">${r[1]}</td><td class="r num">${r[6]}</td><td><button class="nl-chip" data-fdxf="p${i}">DXF</button></td></tr>`).join('')}${FL_150.filter(r => hit(r[0]) || hit('150')).map((r, i) => `<tr><td>ASME B16.5 Cl.150</td><td><b>${r[0]}</b></td><td class="r num">${r[2]}</td><td class="r num">${r[3]}</td><td class="r num">${r[4]}×Ø${r[5]}</td><td class="r num">${r[1]}</td><td class="r num">${r[6]}</td><td><button class="nl-chip" data-fdxf="a${i}">DXF</button></td></tr>`).join('')}</tbody></table><p class="note">Хавтгай (type 01 / slip-on) фланцын жишиг хэмжээ. Даралт, температур, материалын анги (P250GH, A105)-г төслөөр шалгана.</p>`;
  else body = `<table class="dt"><thead><tr><th>Голын Ø, мм</th><th class="r">Шпон b×h</th><th class="r">Голд t1</th><th class="r">Бутанд t2 ≈</th></tr></thead><tbody>${P_KEY.filter(k => !q || (+q > k[0] && +q <= k[1])).map(k => `<tr><td>${k[0]} – ${k[1]}</td><td class="r num"><b>${k[2]}×${k[3]}</b></td><td class="r num">${k[4]}</td><td class="r num">${nf(k[3] - k[4] + 0.2, 1)}</td></tr>`).join('')}</tbody></table>`;
  el.innerHTML = `<div class="dhead"><div><h2>Стандарт эд анги</h2><p class="muted">Хэмжээний сан — хайж олоод DXF-ээр гаргана</p></div></div>
    <div class="jcard"><div class="jbody"><div class="si-seg">${cats.map(([k, n]) => `<button data-pc="${k}" class="${k === o.cat ? 'on' : ''}">${n}</button>`).join('')}</div>
    <input class="inp" id="e2q" placeholder="Хайх: M20, 6205, DN100, 4&quot;, 45 (голын Ø)…" value="${esc(o.q || '')}"><div class="tblwrap" style="margin-top:8px">${body}</div></div></div>
    <p class="note">STEP 3D загварыг үйлдвэрлэгчийн сайт (SKF, TraceParts, McMaster) -аас татна; энд 2D хэмжээ ба DXF гарна.</p>`;
  el.querySelectorAll('[data-blen]').forEach(b => b.addEventListener('click', () => { o.bl = +b.dataset.blen; engSave(); renderEng(); }));
  el.querySelectorAll('[data-bsel]').forEach(b => b.addEventListener('click', () => { o.bd = +b.dataset.bsel; engSave(); renderEng(); }));
  el.querySelectorAll('[data-pc]').forEach(b => b.addEventListener('click', () => { o.cat = b.dataset.pc; engSave(); renderEng(); }));
  const qi = el.querySelector('#e2q'); qi.addEventListener('input', () => { o.q = qi.value; engSave(); clearTimeout(E2._t); E2._t = setTimeout(() => { renderEng(); const n = $('#e2q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
  e2Bind(el, o, null, () => { engSave(); renderEng(); });
  const goDxf = p => { const d = ev('dxf'); Object.assign(d, { sh: 'ring' }, p); ENG.tool = 'dxf'; e2Upd(); renderEng(); };
  el.querySelectorAll('[data-wdxf]').forEach(b => b.addEventListener('click', () => { const w = P_WASH[b.dataset.wdxf]; goDxf({ p_ring_D: w[1], p_ring_d: w[0], p_ring_n: 0, thk: w[2], name: `Шайб M${b.dataset.wdxf} (ISO 7089)` }); }));
  el.querySelectorAll('[data-fdxf]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.fdxf, r = k[0] === 'p' ? FL_PN16[+k.slice(1)] : FL_150[+k.slice(1)]; goDxf({ p_ring_D: r[2], p_ring_d: Math.round((r[1] + 1) * 10) / 10, p_ring_n: r[4], p_ring_h: r[5], p_ring_P: r[3], thk: r[6], name: k[0] === 'p' ? `Фланц DN${r[0]} PN16` : `Фланц NPS ${r[0]} Cl150` }); }));
}

/* ================= mechanical calculators ================= */
const STD_KW = [0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75, 90, 110, 132, 160, 200, 250, 315];
const STD_D = [10, 12, 14, 15, 16, 17, 18, 20, 22, 25, 28, 30, 32, 35, 38, 40, 42, 45, 48, 50, 55, 60, 63, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120, 125, 130, 140, 150, 160, 170, 180, 200];
const THERM = { steel: ['Ган (нүүрстөрөгч)', 12e-6, 206000], ss: ['Зэвэрдэггүй 304/316', 17.3e-6, 193000], al: ['Хөнгөнцагаан', 23e-6, 69000], cu: ['Зэс / гууль', 17.5e-6, 110000], ci: ['Ширэм', 10.5e-6, 110000] };
function e2Calc(t, o) {
  const matSel = ENG_MAT.map((m, i) => [i, `${m[0]} · Fy ${m[1]} МПа`]);
  if (t === 'column') {
    const m = ENG_MAT[+o.mat || 0], sec = BEAM_SEC.find(s => s[0] === o.sec) || BEAM_SEC[1], g = e2Sec(o.sec, o), K = +o.K, Le = K * (+o.L || 0), lam = g.r ? Le / g.r : 0, E = m[3], Fy = m[1];
    const Cc = Math.sqrt(2 * Math.PI ** 2 * E / Fy), Pcr = lam < Cc ? g.A * Fy * (1 - Fy * lam ** 2 / (4 * Math.PI ** 2 * E)) : Math.PI ** 2 * E * g.A / lam ** 2, Pa = Pcr / (+o.sf || 1.67) / 1e3, u = (+o.P || 0) / (Pa || 1);
    return { form: `${engIn(t, 'sec', 'Огтлол', { sel: BEAM_SEC.filter(s => s[0] !== 'custom').map(s => [s[0], s[1]]) })}${engIn(t, 'mat', 'Материал', { sel: matSel })}${engIn(t, 'K', 'Тулгуур (K)', { sel: [['0.5', 'Хоёр үзүүр хавчигдсан · K=0.5'], ['0.7', 'Хавчигдсан + шарнир · K=0.7'], ['1', 'Хоёр шарнир · K=1.0'], ['2', 'Консол (нэг үзүүр чөлөөтэй) · K=2.0']] })}
      ${engIn(t, 'L', 'Урт L, мм')}${engIn(t, 'P', 'Тэнхлэгийн ачаалал P, кН')}${engIn(t, 'sf', 'Аюулгүйн коэф.')}${sec[2].map(k => engIn(t, k, { b: 'b, мм', h: 'h, мм', B: 'B, мм', H: 'H, мм', t: 't, мм', d: 'd, мм', D: 'D, мм', tw: 'tw, мм', tf: 'tf, мм' }[k] || k)).join('')}`,
      res: engOk(u, u <= 1 ? 'Багана тогтвортой' : 'Тогтворжилт хүрэлцэхгүй') + engRes([['Огтлолын талбай A', `${ef(g.A / 100, 2)} см²`], ['Хамгийн бага I', `${ef(g.Imin / 1e4, 1)} см⁴`], ['Инерцийн радиус r', `${ef(g.r, 1)} мм`], ['Тооцооны урт KL', `${ef(Le, 0)} мм`], ['Уян хатан чанар λ = KL/r', ef(lam, 1), lam > 200 ? 'late' : ''], ['Хил λ (Cc)', ef(Cc, 1)], ['Томьёо', lam < Cc ? 'Жонсон (богино)' : 'Эйлер (урт)'], ['Критик ачаалал Pcr', `${ef(Pcr / 1e3, 1)} кН`], ['Зөвшөөрөгдөх ачаалал', `<span style="font-size:17px">${ef(Pa, 1)} кН</span>`], ['Масс', `${ef(g.A * (+o.L || 0) * m[4] * 1e-9, 1)} кг`]]),
      note: 'Pcr Эйлер = π²EA/λ², Жонсон = A·Fy·(1 − Fy·λ²/(4π²E)). λ > 200 бол үндсэн багананд тохиромжгүй. Эксцентриситет, хажуугийн ачаалал, орон нутгийн бөхийлтийг тооцоогүй.' };
  }
  if (t === 'shaft') {
    const m = ENG_MAT[+o.mat || 0], T = 9550 * (+o.P || 0) / Math.max(1, +o.n || 1), M = +o.M || 0, tau = Math.min(0.3 * m[1], 0.18 * m[2]) * (o.key ? 0.75 : 1);
    const d1 = Math.cbrt(16 / (Math.PI * tau) * Math.sqrt(((+o.Km || 1.5) * M * 1e3) ** 2 + ((+o.Kt || 1) * T * 1e3) ** 2));
    const G = 79300, th = (+o.th || 0.25) * Math.PI / 180, d2 = Math.pow(32 * T * 1e3 * 1000 / (Math.PI * G * th), 0.25), dn = Math.max(d1, d2), ds = STD_D.find(x => x >= dn) || Math.ceil(dn), k = keyFor(ds);
    return { form: `${engIn(t, 'P', 'Чадал P, кВт')}${engIn(t, 'n', 'Эргэлт n, об/мин')}${engIn(t, 'M', 'Нугалах момент M, Н·м (0 = зөвхөн мушгилт)')}${engIn(t, 'mat', 'Материал', { sel: matSel })}${engIn(t, 'Km', 'Нугалалтын цохилтын коэф. Km')}${engIn(t, 'Kt', 'Мушгилтын цохилтын коэф. Kt')}${engIn(t, 'th', 'Зөвшөөрөгдөх мушгирах өнцөг, °/м')}${engIn(t, 'key', 'Шпонтой ховил (−25%)', { chk: 1 })}`,
      res: engRes([['Эргүүлэх момент T = 9550·P/n', `<span style="font-size:17px">${ef(T, 1)} Н·м</span>`], ['Зөвшөөрөгдөх зүсэх хүчдэл τ', `${ef(tau, 1)} МПа`], ['Бат бэхээр d (ASME)', `${ef(d1, 1)} мм`], ['Хатуулгаар d (мушгирах өнцөг)', `${ef(d2, 1)} мм`], ['Шаардлагатай d', `${ef(dn, 1)} мм`], ['Санал болгох стандарт Ø', `<span style="font-size:18px">${ds} мм</span>`], ['Шпон (DIN 6885)', k ? `${k[2]}×${k[3]}, голд t1 = ${k[4]} мм` : '—']]),
      note: 'ASME голын томьёо: d³ = 16/(π·τ)·√((Km·M)² + (Kt·T)²), τ = min(0.3·Fy, 0.18·Fu), шпонтой бол 75%. Ачаалал жигд: Km 1.5, Kt 1.0; цохилттой: Km 2.0, Kt 1.5. Ядаргааг (fatigue) нарийвчлан шалгана.' };
  }
  if (t === 'hyd') {
    const A = Math.PI * (+o.D) ** 2 / 4, a = Math.PI * (+o.d) ** 2 / 4, p = (+o.p || 0) / 10, Fp = A * p / 1e3, Fr = (A - a) * p / 1e3, Q = (+o.Q || 0) * 1e6 / 60;
    const vP = Q / A, vR = Q / (A - a), tP = (+o.s) / (vP || 1), tR = (+o.s) / (vR || 1), V = A * (+o.s) / 1e6, Pk = (+o.p) * (+o.Q) / 600;
    const Le = +o.K * (+o.s) + 100, I = Math.PI * (+o.d) ** 4 / 64, Pcr = Math.PI ** 2 * 206000 * I / Le ** 2 / 1e3 / 3.5, u = Fp / (Pcr || 1);
    const Dreq = +o.F > 0 ? Math.sqrt(4 * (+o.F) * 1e3 / (Math.PI * p)) : 0;
    return { form: `${engIn(t, 'D', 'Поршены Ø D, мм')}${engIn(t, 'd', 'Штокийн Ø d, мм')}${engIn(t, 'p', 'Даралт, бар')}${engIn(t, 'Q', 'Насосны урсгал, л/мин')}${engIn(t, 's', 'Ус (ход), мм')}${engIn(t, 'K', 'Штокийн бэхэлгээ', { sel: [['0.5', 'Хоёр тал хатуу'], ['0.7', 'Хатуу + шарнир'], ['1', 'Хоёр шарнир (нүдтэй)'], ['2', 'Нэг тал чөлөөтэй']] })}${engIn(t, 'F', 'Шаардлагатай хүч, кН (0 = үгүй)')}`,
      res: engOk(u, u <= 1 ? 'Шток тогтвортой (SF 3.5)' : 'Шток бөхийх эрсдэлтэй') + engRes([['Түлхэх хүч', `<span style="font-size:17px">${ef(Fp, 1)} кН · ${ef(Fp / 9.807, 2)} т</span>`], ['Татах хүч', `${ef(Fr, 1)} кН · ${ef(Fr / 9.807, 2)} т`], ['Түлхэх хурд', `${ef(vP * 60 / 1000, 2)} м/мин`], ['Татах хурд', `${ef(vR * 60 / 1000, 2)} м/мин`], ['Нэг ус: түлхэх / татах', `${ef(tP, 1)} / ${ef(tR, 1)} сек`], ['Цилиндрийн тосны эзэлхүүн', `${ef(V, 2)} л`], ['Насосны гидравлик чадал', `${ef(Pk, 2)} кВт`], ['Штокийн критик хүч / 3.5', `${ef(Pcr, 1)} кН`], ...(Dreq ? [[`${o.F} кН-д шаардлагатай D`, `${ef(Dreq, 1)} мм`]] : [])]),
      note: 'F = p·A (үрэлтийн алдагдал 5–10%-ийг нэмж тооцно). Насосны чадал = p[бар]·Q[л/мин]/600, хөдөлгүүр ≈ ÷ 0.85. Штокийн бөхийлт — Эйлер, тооцооны урт K·(ус + 100 мм).' };
  }
  if (t === 'pump') {
    const P = P_PIPE.find(x => x[0] === +o.dn) || P_PIPE[7], ID = P[2] - 2 * P[3], A = Math.PI * (ID / 1000) ** 2 / 4, Q = (+o.Q || 0) / 3600, v = Q / A;
    const F = { water: ['Ус 20°C', 998, 1.0e-6], hot: ['Ус 80°C', 972, 0.36e-6], oil46: ['Тос ISO VG46 40°C', 870, 46e-6], diesel: ['Дизель', 830, 3e-6], slurry: ['Шавар (1.3)', 1300, 2e-6] }[o.fl] || ['Ус', 998, 1e-6];
    const Re = v * ID / 1000 / F[2], e = (+o.rough || 0.045) / ID, f = Re < 2300 ? 64 / Math.max(Re, 1) : 0.25 / Math.log10(e / 3.7 + 5.74 / Re ** 0.9) ** 2;
    const hf = (f * (+o.L || 0) / (ID / 1000) + (+o.Ksum || 0)) * v * v / (2 * 9.81), H = (+o.Hs || 0) + hf + (+o.p2 || 0) * 1e5 / (F[1] * 9.81), Ph = F[1] * 9.81 * Q * H / 1000, Ps = Ph / ((+o.eta || 70) / 100), mot = STD_KW.find(k => k >= Ps * 1.15) || Math.ceil(Ps * 1.15);
    return { form: `${engIn(t, 'Q', 'Урсгал Q, м³/цаг')}${engIn(t, 'dn', 'Хоолой (Sch40)', { sel: P_PIPE.map(x => [x[0], `DN${x[0]} · ${x[1]} · ID ${nf(x[2] - 2 * x[3], 1)}`]) })}${engIn(t, 'L', 'Хоолойн урт, м')}${engIn(t, 'Ksum', 'Холбох хэрэгслийн ΣK (тохой 0.9, хаалт 0.2…)')}${engIn(t, 'Hs', 'Статик өндөр, м')}${engIn(t, 'p2', 'Гаралтын илүү даралт, бар')}${engIn(t, 'fl', 'Шингэн', { sel: [['water', 'Ус 20°C'], ['hot', 'Ус 80°C'], ['oil46', 'Тос ISO VG46'], ['diesel', 'Дизель'], ['slurry', 'Шавар (ρ 1.3)']] })}${engIn(t, 'eta', 'Насосны АҮК, %')}${engIn(t, 'rough', 'Ширүүсэл, мм (ган 0.045)')}`,
      res: (v > 3 ? '<div class="engv bad">Хурд 3 м/с-ээс их — хоолойг томруулна</div>' : v < 0.5 ? '<div class="engv bad">Хурд 0.5 м/с-ээс бага — тунадас үүсэж болно</div>' : '<div class="engv ok">✓ Хурд хэвийн (0.5–3 м/с)</div>') + engRes([['Дотор Ø', `${ef(ID, 1)} мм`], ['Урсгалын хурд v', `${ef(v, 2)} м/с`], ['Рейнольдсын тоо Re', `${ef(Re, 0)} (${Re < 2300 ? 'ламинар' : 'турбулент'})`], ['Үрэлтийн коэф. f', ef(f, 4)], ['Алдагдлын даралт hf', `${ef(hf, 2)} м · ${ef(hf * F[1] * 9.81 / 1e5, 2)} бар`], ['Нийт даралт H', `<span style="font-size:17px">${ef(H, 1)} м</span>`], ['Гидравлик чадал', `${ef(Ph, 2)} кВт`], ['Голын чадал', `${ef(Ps, 2)} кВт`], ['Хөдөлгүүр (+15%)', `<b>${mot} кВт</b>`]]),
      note: 'Дарси–Вейсбах, f — Swamee–Jain. Сорох талын NPSH-ийг тусад нь шалгана. ΣK: 90° тохой 0.9, 45° 0.4, бөмбөлөг хаалт 0.05, буцах хавхлага 2.0, оролт 0.5, гаралт 1.0.' };
  }
  if (t === 'therm') {
    const M = THERM[o.mat] || THERM.steel, dT = (+o.T2) - (+o.T1), dL = M[1] * (+o.L) * dT, sig = M[2] * M[1] * dT, F = sig * (+o.A) / 1e3, Th = (+o.Ta) + ((+o.i) + (+o.c)) / (M[1] * (+o.d || 1));
    return { form: `${engIn(t, 'mat', 'Материал', { sel: Object.entries(THERM).map(([k, v]) => [k, `${v[0]} · α ${nf(v[1] * 1e6, 1)}·10⁻⁶`]) })}${engIn(t, 'L', 'Урт L, мм')}${engIn(t, 'T1', 'Эхний температур, °C')}${engIn(t, 'T2', 'Эцсийн температур, °C')}${engIn(t, 'A', 'Огтлолын талбай, мм² (хүчинд)')}<h4 style="grid-column:1/-1;margin:8px 0 0">Халааж суулгах (холхивч, втулк, араа)</h4>${engIn(t, 'd', 'Суулгах Ø d, мм')}${engIn(t, 'i', 'Чангалалт (interference), мм')}${engIn(t, 'c', 'Суулгах зай (clearance), мм')}${engIn(t, 'Ta', 'Орчны температур, °C')}`,
      res: engRes([['Уртын өөрчлөлт ΔL = α·L·ΔT', `<span style="font-size:17px">${ef(dL, 2)} мм</span>`], ['Хязгаарлагдсан үеийн хүчдэл σ = E·α·ΔT', `${ef(sig, 1)} МПа`], ['Хязгаарлагдсан үеийн хүч', `${ef(F, 1)} кН`], ['Халаах температур', `<span style="font-size:17px">${ef(Th, 0)} °C</span>`, Th > 120 && o.mat === 'steel' ? 'late' : '']]) + (Th > 120 ? '<div class="engv bad">Холхивчийг 120°C-аас дээш халаахгүй (тосон/индукцийн халаагуур)</div>' : ''),
      note: 'Халаах температур = Tорчин + (чангалалт + суулгах зай)/(α·d). Суулгах зай ≈ 0.001·d. Хөргөж суулгахад (хуурай мөс −78°C, азот −196°C) мөн адил томьёо.' };
  }
}

/* ================= WPS / PQR ================= */
const wpsL = () => (S.wps = Array.isArray(S.wps) ? S.wps : []);
const W_PROC = [['SMAW', 'SMAW (111) — электрод'], ['GMAW', 'GMAW (135) — MAG утас'], ['FCAW', 'FCAW (136) — флюстай утас'], ['GTAW', 'GTAW (141) — TIG'], ['SAW', 'SAW (121) — флюс доор'], ['GTAW+SMAW', 'GTAW үндэс + SMAW дүүргэлт'], ['GMAW+FCAW', 'GMAW үндэс + FCAW']];
const W_FILL = [['E7018', 'SMAW', 'F4', 'A1', 'E7018 (AWS A5.1)'], ['E6013', 'SMAW', 'F2', 'A1', 'E6013'], ['E8018-B2', 'SMAW', 'F4', 'A3', 'E8018-B2'], ['ER70S-6', 'GMAW', 'F6', 'A1', 'ER70S-6 (A5.18)'], ['E71T-1C', 'FCAW', 'F6', 'A1', 'E71T-1C (A5.20)'], ['ER70S-2', 'GTAW', 'F6', 'A1', 'ER70S-2'], ['ER308L', 'GTAW', 'F6', 'A8', 'ER308L (A5.9)'], ['ER316L', 'GTAW', 'F6', 'A8', 'ER316L'], ['E308L-16', 'SMAW', 'F5', 'A8', 'E308L-16'], ['E309L-16', 'SMAW', 'F5', 'A8', 'E309L-16 (өөр төрөл холбох)'], ['EM12K/F7A2', 'SAW', 'F6', 'A1', 'EM12K + F7A2 (A5.17)']];
const W_POS = ['1G', '2G', '3G', '4G', '5G', '6G', '1F', '2F', '3F', '4F'];
const pNo = mat => { const m = lc(mat || ''); return /304|316|нерж|ss/.test(m) ? 'P-No 8' : /hardox|nm4|nm5|q460|q420/.test(m) ? 'Хуваарилагдаагүй (unlisted)' : /6061|5052|алюм|хөнгөн/.test(m) ? 'P-No 23 / 22' : /q345|q355|q390|s355/.test(m) ? 'P-No 1 Gr 2' : 'P-No 1 Gr 1'; };
function wpsRange(std, T) {
  T = +T || 0; if (!T) return ['—', '—'];
  if (std === 'ASME') return T < 1.6 ? [T, 2 * T] : T <= 10 ? [1.6, 2 * T] : T < 38 ? [4.8, 2 * T] : [4.8, 200];
  return T < 25 ? [3, 2 * T] : [3, 'хязгааргүй'];
}
function wpsPos(std, p) {
  if (std === 'ASME') return 'Процедурын хувьд байрлал essential биш (QW-405) — гагнуурчныг тусад нь баталгаажуулна';
  return ({ '1G': 'F', '2G': 'F, H', '3G': 'F, H, V', '4G': 'F, OH', '5G': 'F, V, OH', '6G': 'Бүх байрлал', '1F': 'F (өнцөг)', '2F': 'F, H (өнцөг)', '3F': 'F, H, V (өнцөг)', '4F': 'F, H, OH (өнцөг)' })[p] || '—';
}
const hiOf = r => (+r.V && +r.A && +r.v) ? (+r.V) * (+r.A) * 60 / (1000 * (+r.v)) : null;
function newWps() {
  const w = { id: uid(), no: mfNo('WPS'), rev: '0', date: today(), std: 'AWS', proc: 'GMAW', mode: 'Хагас автомат', joint: 'Butt', groove: 'Single-V', backing: 'Буцааж ухна (back-gouge)', ro: 2, rf: 2, ang: 60,
    mat1: 'Q355B', mat2: 'Q355B', T: 12, dia: '', fill: 'ER70S-6', fdia: 1.2, pos: '2G', prog: 'Дээш (uphill)', pre: '', ip: 250, pwht: 'Шаардлагагүй', gas: 'Ar 82% + CO₂ 18%', flow: 15, cur: 'DCEP',
    tech: 'Шулуун/бага зэрэг дэлгэх, давхарга хооронд утсан сойзоор цэвэрлэнэ', passes: [{ n: 'Үндэс', proc: '', fill: '', d: 1.2, A: 120, V: 18, v: 150 }, { n: 'Дүүргэлт', proc: '', fill: '', d: 1.2, A: 230, V: 26, v: 300 }, { n: 'Нүүр', proc: '', fill: '', d: 1.2, A: 210, V: 25, v: 280 }],
    pqr: { no: '', date: '', welder: '', tens: [{ w: 25, t: 12, F: '' }, { w: 25, t: 12, F: '' }], bends: [{ k: 'Хажуу', r: '' }, { k: 'Хажуу', r: '' }, { k: 'Хажуу', r: '' }, { k: 'Хажуу', r: '' }], vt: '', ndt: '', macro: '', hard: '', cvn: '' }, status: 'draft', prep: S.me || '', appr: '' };
  wpsL().unshift(w); save(); return w;
}
function pqrEval(w) {
  const m = ENG_MAT.find(x => x[0] === w.mat1) || ENG_MAT[2], P = w.pqr || {}, T = (P.tens || []).map(x => (+x.F && +x.w && +x.t) ? (+x.F) * 1000 / ((+x.w) * (+x.t)) : null);
  const tOk = T.every(x => x != null) ? T.every(x => x >= m[2]) : null, bOk = (P.bends || []).every(b => b.r) ? (P.bends || []).every(b => b.r === 'ok') : null;
  const all = [tOk, bOk, P.vt ? P.vt === 'ok' : null, P.ndt ? P.ndt === 'ok' : null];
  return { T, fu: m[2], tOk, bOk, ok: all.every(x => x === true) ? true : all.some(x => x === false) ? false : null };
}
function e2RenderWps(el) {
  const L = wpsL(); if (!E2.wsel || !L.find(x => x.id === E2.wsel)) E2.wsel = L[0] && L[0].id;
  const w = L.find(x => x.id === E2.wsel);
  const list = `<div class="e2-list">${L.map(x => `<button class="e2-li${x.id === E2.wsel ? ' on' : ''}" data-wsel="${x.id}"><b>${esc(x.no)}</b> <span class="pill ${x.status === 'appr' ? 'st-done' : ''}">${x.status === 'appr' ? 'баталсан' : 'ноорог'}</span><small>${esc(x.proc)} · ${esc(x.mat1)} ${x.T}мм · ${esc(x.pos)} · ${x.std === 'ASME' ? 'ASME IX' : 'AWS D1.1'}</small></button>`).join('') || '<p class="note">WPS алга</p>'}</div>`;
  if (!w) { el.innerHTML = `<div class="dhead"><div><h2>WPS / PQR</h2><p class="muted">Гагнуурын процедурын тодорхойлолт ба баталгаажуулалтын бүртгэл</p></div><span class="sp" style="flex:1"></span><button class="btn primary" id="wNew">+ Шинэ WPS</button></div>${list}`; el.querySelector('#wNew').addEventListener('click', () => { E2.wsel = newWps().id; renderEng(); }); return; }
  const rg = wpsRange(w.std, w.T), ph = typeof preheatFor === 'function' ? preheatFor(w.mat1, +w.T) : null, pe = pqrEval(w), P = w.pqr = w.pqr || {};
  const fills = W_FILL.map(f => [f[0], f[4]]), mats = [...new Set(ENG_MAT.map(m => m[0]).concat(S.materials.map(m => m.name)))];
  el.innerHTML = `<div class="dhead"><div><h2>${esc(w.no)} <small class="muted">Rev ${esc(w.rev)}</small></h2><p class="muted">${w.std === 'ASME' ? 'ASME Section IX' : 'AWS D1.1/D1.1M'} · ${esc(w.proc)} · ${esc(w.mat1)} ${w.T} мм</p></div><span class="sp" style="flex:1"></span>
    <button class="btn" id="wNew">+ Шинэ</button><button class="btn" id="wCopy">Хуулах</button><button class="btn primary" data-wout="wps">WPS PDF</button><button class="btn" data-wout="pqr">PQR PDF</button><button class="btn ghost" id="wDel">Устгах</button></div>
  <div class="e2-split">${list}<div>
  <div class="jcard"><div class="bcard-h">Ерөнхий</div><div class="jbody"><div class="jgrid">${fIn('no', 'WPS №', w.no)}${fIn('rev', 'Хувилбар', w.rev)}${fIn('date', 'Огноо', w.date, { t: 'date' })}${fIn('std', 'Стандарт', w.std, { sel: [['AWS', 'AWS D1.1 (бүтэц)'], ['ASME', 'ASME IX (даралтат сав, хоолой)']] })}
    ${fIn('proc', 'Процесс', w.proc, { sel: W_PROC })}${fIn('mode', 'Төрөл', w.mode, { sel: ['Гар', 'Хагас автомат', 'Механикжсан', 'Автомат'] })}${fIn('pqr.no', 'Дэмжих PQR №', P.no)}${fIn('status', 'Төлөв', w.status, { sel: [['draft', 'Ноорог'], ['appr', 'Баталсан']] })}</div></div></div>
  <div class="jcard"><div class="bcard-h">Холбоос (joint) ${e2Joint(w)}</div><div class="jbody"><div class="jgrid">${fIn('joint', 'Холбоосын төрөл', w.joint, { sel: [['Butt', 'Залгаас (butt)'], ['Fillet', 'Өнцөг (fillet)'], ['T', 'T холбоос'], ['Corner', 'Булан']] })}${fIn('groove', 'Ховил', w.groove, { sel: ['Square', 'Single-V', 'Double-V', 'Single-bevel', 'Double-bevel', 'Single-J', 'Fillet'] })}${fIn('backing', 'Доод тулгуур', w.backing, { sel: ['Үгүй', 'Ган тулгуур', 'Керамик тулгуур', 'Буцааж ухна (back-gouge)'] })}
    ${fIn('ro', 'Завсар (root opening), мм', +w.ro)}${fIn('rf', 'Үндсэн мөр (root face), мм', +w.rf)}${fIn('ang', 'Ховилын өнцөг, °', +w.ang)}</div></div></div>
  <div class="jcard"><div class="bcard-h">Үндсэн металл ба нэмэлт материал</div><div class="jbody"><div class="jgrid">${fIn('mat1', 'Үндсэн металл 1', w.mat1, { sel: mats })}${fIn('mat2', 'Үндсэн металл 2', w.mat2, { sel: mats })}${fIn('T', 'Туршилтын зузаан T, мм', +w.T)}${fIn('dia', 'Хоолойн Ø (байвал), мм', w.dia)}
    ${fIn('fill', 'Нэмэлт материал (AWS анги)', w.fill, { sel: fills })}${fIn('fdia', 'Утас/электродын Ø, мм', +w.fdia)}</div>
    ${engRes([['Ангилал', `${pNo(w.mat1)}${w.mat2 !== w.mat1 ? ' + ' + pNo(w.mat2) : ''}`], ['Баталгаажих зузааны муж', `${rg[0]} – ${rg[1]} мм`], ['F-No / A-No', (W_FILL.find(f => f[0] === w.fill) || []).slice(2, 4).join(' / ') || '—']])}</div></div>
  <div class="jcard"><div class="bcard-h">Байрлал, дулаан, хий</div><div class="jbody"><div class="jgrid">${fIn('pos', 'Туршсан байрлал', w.pos, { sel: W_POS })}${fIn('prog', 'Чиглэл', w.prog, { sel: ['Дээш (uphill)', 'Доош (downhill)', '—'] })}${fIn('pre', 'Урьдчилан халаах min, °C', w.pre, { ph: ph ? String(ph.min) : '' })}${fIn('ip', 'Давхарга хоорондын max, °C', +w.ip)}
    ${fIn('pwht', 'Гагнуурын дараах дулаан боловсруулалт', w.pwht)}${fIn('gas', 'Хамгаалах хий', w.gas, { sel: ['Ar 82% + CO₂ 18%', '100% CO₂', '100% Ar', 'Ar 98% + O₂ 2%', '— (электрод / флюс)'] })}${fIn('flow', 'Хийн урсгал, л/мин', +w.flow)}${fIn('cur', 'Гүйдэл / туйл', w.cur, { sel: ['DCEP', 'DCEN', 'AC'] })}</div>
    ${engRes([['Баталгаажих байрлал', wpsPos(w.std, w.pos)], ['Урьдчилан халаалт (тооцоо)', ph ? `${ph.min} °C${ph.std ? ' · ' + esc(ph.std) : ''}${ph.max ? ' · max ' + ph.max + ' °C' : ''}` : '—']])}
    ${fIn('tech', 'Техник (цэвэрлэгээ, дэлгэлт, ухалт…)', w.tech, { area: 2, w: 'wide' })}</div></div>
  <div class="jcard"><div class="bcard-h">Давхаргууд (pass) <span class="sp" style="flex:1"></span><button class="btn sm" id="wPass">+ Давхарга</button></div><div class="tblwrap" style="border:0"><table class="dt e2-pass"><thead><tr><th>Давхарга</th><th>Ø, мм</th><th>Гүйдэл, A</th><th>Хүчдэл, V</th><th>Хурд, мм/мин</th><th class="r">Дулааны оролт, кЖ/мм</th><th></th></tr></thead><tbody>
    ${(w.passes || []).map((r, i) => `<tr><td><input data-f="passes.${i}.n" value="${esc(r.n)}"></td><td><input type="number" step="any" data-f="passes.${i}.d" value="${esc(r.d)}"></td><td><input type="number" data-f="passes.${i}.A" value="${esc(r.A)}"></td><td><input type="number" step="any" data-f="passes.${i}.V" value="${esc(r.V)}"></td><td><input type="number" data-f="passes.${i}.v" value="${esc(r.v)}"></td><td class="r num" data-hi="${i}">${ef(hiOf(r), 2)}</td><td><button class="x" data-pdel="${i}">×</button></td></tr>`).join('')}
    </tbody></table></div><p class="note" style="margin:6px 12px">Дулааны оролт HI = V·A·60 / (1000·хурд). Hardox, Q460-д ≤ 1.7 кЖ/мм байлгана (SSAB).</p></div>
  <div class="jcard"><div class="bcard-h">PQR — туршилтын үр дүн ${pe.ok === true ? '<span class="pill st-done">ТЭНЦСЭН</span>' : pe.ok === false ? '<span class="pill late">ТЭНЦЭЭГҮЙ</span>' : '<span class="pill">дутуу</span>'}</div><div class="jbody">
    <div class="jgrid">${fIn('pqr.date', 'Туршилтын огноо', P.date, { t: 'date' })}${fIn('pqr.welder', 'Гагнуурчин', P.welder)}${fIn('pqr.lab', 'Лаборатори', P.lab)}</div>
    <h4>Суналтын туршилт (fu ≥ ${pe.fu} МПа)</h4><table class="dt"><thead><tr><th>№</th><th>Өргөн, мм</th><th>Зузаан, мм</th><th>Таслах хүч, кН</th><th class="r">Rm, МПа</th></tr></thead><tbody>${(P.tens || []).map((x, i) => `<tr><td>${i + 1}</td><td><input type="number" step="any" data-f="pqr.tens.${i}.w" value="${esc(x.w)}"></td><td><input type="number" step="any" data-f="pqr.tens.${i}.t" value="${esc(x.t)}"></td><td><input type="number" step="any" data-f="pqr.tens.${i}.F" value="${esc(x.F)}"></td><td class="r num ${pe.T[i] != null && pe.T[i] < pe.fu ? 'late' : ''}">${ef(pe.T[i], 0)}</td></tr>`).join('')}</tbody></table>
    <h4>Нугалах туршилт</h4><div class="jgrid">${(P.bends || []).map((b, i) => `${fIn(`pqr.bends.${i}.k`, `Дээж ${i + 1}`, b.k, { sel: ['Нүүр', 'Үндэс', 'Хажуу'] })}${fIn(`pqr.bends.${i}.r`, 'Дүн', b.r, { sel: [['', '—'], ['ok', 'Тэнцсэн'], ['ng', 'Тэнцээгүй']] })}`).join('')}</div>
    <div class="jgrid">${fIn('pqr.vt', 'Нүдэн үзлэг (VT)', P.vt, { sel: [['', '—'], ['ok', 'Тэнцсэн'], ['ng', 'Тэнцээгүй']] })}${fIn('pqr.ndt', 'NDT (RT/UT)', P.ndt, { sel: [['', '—'], ['ok', 'Тэнцсэн'], ['ng', 'Тэнцээгүй']] })}${fIn('pqr.macro', 'Макро (өнцөг гагнуур)', P.macro)}${fIn('pqr.hard', 'Хатуулаг HV10', P.hard)}${fIn('pqr.cvn', 'Цохилтын туршилт (CVN), Ж', P.cvn)}</div></div></div>
  <div class="jcard"><div class="jbody"><div class="jgrid">${fIn('prep', 'Боловсруулсан', w.prep)}${fIn('appr', 'Баталсан (CWI / гагнуурын инженер)', w.appr)}</div></div></div>
  </div></div><p class="note">AWS D1.1 Хүснэгт 6.1/6.2 ба ASME IX QW-451.1-ийн хялбаршуулсан мөр. Prequalified (D1.1 бүлэг 5) WPS-д PQR шаардлагагүй. Эцсийн шийдвэрийг баталгаат гагнуурын байцаагч (CWI) гаргана.</p>`;
  const re = () => renderEng();
  e2Bind(el, w, re, i => { const m = i.dataset.f.match(/^passes\.(\d+)/); if (m) { const c = el.querySelector(`[data-hi="${m[1]}"]`); if (c) c.textContent = ef(hiOf(w.passes[+m[1]]), 2); } if (/^(T|std|pqr\.tens|mat1)/.test(i.dataset.f) && i.tagName !== 'SELECT') { clearTimeout(E2._t); E2._t = setTimeout(() => { const f = document.activeElement && document.activeElement.dataset.f; re(); if (f) { const n = el.querySelector(`[data-f="${f}"]`); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) { } } } }, 700); } });
  el.querySelectorAll('[data-wsel]').forEach(b => b.addEventListener('click', () => { E2.wsel = b.dataset.wsel; re(); }));
  el.querySelector('#wNew').addEventListener('click', () => { E2.wsel = newWps().id; re(); });
  el.querySelector('#wCopy').addEventListener('click', () => { const c = JSON.parse(JSON.stringify(w)); c.id = uid(); c.no = mfNo('WPS'); c.status = 'draft'; c.appr = ''; wpsL().unshift(c); E2.wsel = c.id; save(); re(); });
  el.querySelector('#wDel').addEventListener('click', ev => { const b = ev.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Дахин дарж устгана'; return; } S.wps = wpsL().filter(x => x !== w); save(); re(); });
  el.querySelector('#wPass').addEventListener('click', () => { const l = (w.passes || [])[w.passes.length - 1] || {}; w.passes.push({ ...l, n: 'Давхарга ' + (w.passes.length + 1) }); save(); re(); });
  el.querySelectorAll('[data-pdel]').forEach(b => b.addEventListener('click', () => { w.passes.splice(+b.dataset.pdel, 1); save(); re(); }));
  el.querySelectorAll('[data-wout]').forEach(b => b.addEventListener('click', () => docOut('pdf', () => b.dataset.wout === 'wps' ? wpsDoc(w) : pqrDoc(w), `${w.no}_${b.dataset.wout.toUpperCase()}`)));
}
function e2Joint(w) {   // small groove sketch
  const T = 34, g = Math.max(2, Math.min(12, (+w.ro || 0) * 1.4)), rf = Math.min(T - 4, (+w.rf || 0) * 1.4), a = (+w.ang || 60) / 2 * Math.PI / 180, dx = Math.tan(a) * (T - rf);
  const L = 70, cx = 90;
  let l, r;
  if (w.joint === 'Fillet' || w.joint === 'T') return `<svg class="e2-joint" viewBox="0 0 180 60"><rect x="20" y="40" width="140" height="12"/><rect x="84" y="4" width="12" height="36"/><polygon class="wd" points="72,40 84,40 84,28"/><polygon class="wd" points="96,40 108,40 96,28"/></svg>`;
  const y0 = 50, y1 = y0 - T;
  if (w.groove === 'Square') { l = `${cx - g / 2 - L},${y0} ${cx - g / 2},${y0} ${cx - g / 2},${y1} ${cx - g / 2 - L},${y1}`; r = `${cx + g / 2},${y0} ${cx + g / 2 + L},${y0} ${cx + g / 2 + L},${y1} ${cx + g / 2},${y1}`; }
  else if (/Double-V/.test(w.groove)) { const h = (T - rf) / 2, d2 = Math.tan(a) * h; l = `${cx - g / 2 - L},${y0} ${cx - g / 2 - d2},${y0} ${cx - g / 2},${y0 - h} ${cx - g / 2},${y0 - h - rf} ${cx - g / 2 - d2},${y1} ${cx - g / 2 - L},${y1}`; r = `${cx + g / 2 + d2},${y0} ${cx + g / 2 + L},${y0} ${cx + g / 2 + L},${y1} ${cx + g / 2 + d2},${y1} ${cx + g / 2},${y0 - h - rf} ${cx + g / 2},${y0 - h}`; }
  else if (/bevel|J/.test(w.groove)) { const d2 = Math.tan(a * 2) * (T - rf); l = `${cx - g / 2 - L},${y0} ${cx - g / 2},${y0} ${cx - g / 2},${y0 - rf} ${cx - g / 2 - d2},${y1} ${cx - g / 2 - L},${y1}`; r = `${cx + g / 2},${y0} ${cx + g / 2 + L},${y0} ${cx + g / 2 + L},${y1} ${cx + g / 2},${y1}`; }
  else { l = `${cx - g / 2 - L},${y0} ${cx - g / 2},${y0} ${cx - g / 2},${y0 - rf} ${cx - g / 2 - dx},${y1} ${cx - g / 2 - L},${y1}`; r = `${cx + g / 2},${y0} ${cx + g / 2 + L},${y0} ${cx + g / 2 + L},${y1} ${cx + g / 2 + dx},${y1} ${cx + g / 2},${y0 - rf}`; }
  return `<svg class="e2-joint" viewBox="0 0 180 60"><polygon points="${l}"/><polygon points="${r}"/>${/gouge|тулгуур/.test(w.backing) && !/gouge/.test(w.backing) ? `<rect x="${cx - 14}" y="${y0}" width="28" height="5" class="bk"/>` : ''}</svg>`;
}
async function wpsDoc(w) {
  const D = await kdoc({ title: 'ГАГНУУРЫН ПРОЦЕДУРЫН ТОДОРХОЙЛОЛТ (WPS)', sub: `${w.no} · Rev ${w.rev} · ${w.date}`, code: 'KH-QC-F05' });
  const rg = wpsRange(w.std, w.T), ph = typeof preheatFor === 'function' ? preheatFor(w.mat1, +w.T) : null;
  D.kv([['Стандарт', w.std === 'ASME' ? 'ASME Section IX' : 'AWS D1.1/D1.1M'], ['Дэмжих PQR', (w.pqr || {}).no || (w.std === 'AWS' ? 'Prequalified / —' : '—')], ['Процесс', w.proc], ['Төрөл', w.mode]]);
  D.h2('Холбоос'); D.kv([['Холбоос', w.joint], ['Ховил', w.groove], ['Завсар / мөр / өнцөг', `${w.ro} мм / ${w.rf} мм / ${w.ang}°`], ['Доод тулгуур', w.backing]]);
  D.h2('Үндсэн металл ба нэмэлт материал'); D.kv([['Үндсэн металл', `${w.mat1}${w.mat2 !== w.mat1 ? ' + ' + w.mat2 : ''} · ${pNo(w.mat1)}`], ['Зузааны муж', `${rg[0]} – ${rg[1]} мм (туршилт ${w.T} мм)`], ['Хоолойн Ø', w.dia || '—'], ['Нэмэлт материал', `${w.fill} · Ø${w.fdia} мм · ${(W_FILL.find(f => f[0] === w.fill) || []).slice(2, 4).join(' / ')}`]]);
  D.h2('Байрлал, дулаан, хий'); D.kv([['Байрлал', `${w.pos} → ${wpsPos(w.std, w.pos)}`], ['Чиглэл', w.prog], ['Урьдчилан халаалт', `${w.pre || (ph ? ph.min : '—')} °C min`], ['Давхарга хоорондын', `${w.ip} °C max`], ['PWHT', w.pwht], ['Хий / урсгал', `${w.gas} · ${w.flow} л/мин`], ['Гүйдэл', w.cur], ['Техник', w.tech]]);
  D.h2('Давхаргууд'); D.table([{ t: 'Давхарга' }, { t: 'Ø, мм', w: 16, a: 'r' }, { t: 'Гүйдэл, A', w: 22, a: 'r' }, { t: 'Хүчдэл, V', w: 22, a: 'r' }, { t: 'Хурд, мм/мин', w: 26, a: 'r' }, { t: 'HI, кЖ/мм', w: 24, a: 'r' }], (w.passes || []).map(r => [r.n, r.d, r.A, r.V, r.v, ef(hiOf(r), 2)]));
  D.sigs(['Боловсруулсан', 'Баталсан (CWI)'], { names: [w.prep, w.appr] });
  return D;
}
async function pqrDoc(w) {
  const P = w.pqr || {}, pe = pqrEval(w);
  const D = await kdoc({ title: 'ПРОЦЕДУРЫН БАТАЛГААЖУУЛАЛТЫН БҮРТГЭЛ (PQR)', sub: `${P.no || '—'} · WPS ${w.no}`, code: 'KH-QC-F06' });
  D.kv([['Стандарт', w.std === 'ASME' ? 'ASME Section IX' : 'AWS D1.1'], ['Туршилтын огноо', P.date || '—'], ['Гагнуурчин', P.welder || '—'], ['Лаборатори', P.lab || '—'], ['Процесс', w.proc], ['Үндсэн металл', `${w.mat1} · ${w.T} мм`], ['Нэмэлт материал', `${w.fill} Ø${w.fdia}`], ['Байрлал', w.pos]]);
  D.h2('Суналтын туршилт', `шаардлага ≥ ${pe.fu} МПа`); D.table([{ t: '№', w: 10 }, { t: 'Өргөн, мм', a: 'r' }, { t: 'Зузаан, мм', a: 'r' }, { t: 'Хүч, кН', a: 'r' }, { t: 'Rm, МПа', a: 'r' }, { t: 'Дүн', w: 22 }], (P.tens || []).map((x, i) => [i + 1, x.w, x.t, x.F, ef(pe.T[i], 0), pe.T[i] == null ? '—' : pe.T[i] >= pe.fu ? 'Тэнцсэн' : 'Тэнцээгүй']));
  D.h2('Нугалах туршилт'); D.table([{ t: '№', w: 10 }, { t: 'Төрөл' }, { t: 'Дүн', w: 30 }], (P.bends || []).map((b, i) => [i + 1, b.k, b.r === 'ok' ? 'Тэнцсэн' : b.r === 'ng' ? 'Тэнцээгүй' : '—']));
  const R = v => v === 'ok' ? 'Тэнцсэн' : v === 'ng' ? 'Тэнцээгүй' : '—';
  D.kv([['Нүдэн үзлэг', R(P.vt)], ['NDT', R(P.ndt)], ['Макро', P.macro || '—'], ['Хатуулаг', P.hard || '—'], ['CVN', P.cvn || '—'], ['Дүгнэлт', pe.ok === true ? 'ТЭНЦСЭН' : pe.ok === false ? 'ТЭНЦЭЭГҮЙ' : 'Дутуу']]);
  D.sigs(['Гагнуурчин', 'Шалгасан (CWI)', 'Баталсан'], { names: [P.welder, '', w.appr] });
  return D;
}

/* ================= SOP / work instruction ================= */
const sopL = () => (S.sops = Array.isArray(S.sops) ? S.sops : []);
const PPE = [['helmet', '⛑ Малгай'], ['glass', '🥽 Хамгаалалтын шил'], ['mask', '🎭 Гагнуурын маск'], ['face', 'Нүүрний хаалт'], ['glove', '🧤 Бээлий'], ['boot', '🥾 Хамгаалалтын гутал'], ['ear', '🎧 Чихэвч'], ['resp', '😷 Амьсгалын хамгаалалт'], ['suit', 'Хамгаалалтын хувцас / хормогч'], ['harness', 'Өндрийн оосор']];
const SOP_T = {
  lathe: ['Токарийн машин (CA6240×2000) ажиллуулах', 'Токарийн цех', ['helmet', 'glass', 'boot', 'ear'], 'Эргэлдэх хэсэгт орооцолдох, үйрмэг үсрэх, хутга хугарах, хүнд эд анги унах', [['Ажлын өмнө тосны түвшин, хамгаалалт, яаралтай зогсоох товчийг шалгана', 'Тос харах шилний дунд хүртэл', 'Эвдрэл, гэмтлээс сэргийлнэ'], ['Эд ангийг патронд (3/4 хуруут) төвлөрүүлж бэхэлнэ, урт бол задний төв ашиглана', 'L/D > 4 бол задний төв', 'Чичиргээ, унахаас сэргийлнэ'], ['Патроны түлхүүрийг заавал авна', 'Түлхүүрийг гартаа барих', 'Үсэрч гэмтээхээс'], ['Хутгыг төвийн өндөрт тохируулж бэхэлнэ', '±0.1 мм', 'Гадаргуугийн чанар'], ['Эргэлт, тэжээлийг материал, Ø-ээр сонгоно', 'Ган Vc ≈ 80–150 м/мин (HSS 25–35)', 'Хутганы элэгдэл'], ['Туршилтын зүсэлт хийж хэмжинэ', 'Штангенциркуль/микрометр', 'Хэмжээ'], ['Ажлын дараа машиныг зогсоож, үйрмэгийг дэгээгээр цэвэрлэнэ', 'Гараар үйрмэг авахгүй', 'Зүсэгдэхээс']]],
  laser: ['Лазер зүсэлтийн машин ажиллуулах', 'Лазерын цех', ['glass', 'glove', 'boot'], 'Лазерын цацраг, гал, утаа, хурц ирмэг, хүнд лист', [['Хий (O₂/N₂/агаар)-ийн даралт, линз, хошууг шалгана', 'Линз цэвэр, хошуу төвлөрсөн', 'Зүсэлтийн чанар'], ['Утаа соруулагчийг асаана', '', 'Эрүүл мэнд'], ['Листийг ширээнд тэгш тавьж, материал/зузааныг программд сонгоно', 'Өрөлтийн DXF / NC', 'Буруу параметр'], ['Хүрээ (frame)-г ажиллуулж листийн хил шалгана', '', 'Хошуу мөргөхөөс'], ['Зүсэлтийн явцад машины хажууд байна', 'Гал гарвал зогсооно', 'Гал'], ['Зүссэн эд ангийг бээлийтэй авч, хурц ирмэгийг шалгана', 'Эхний ширхэгийг хэмжинэ', 'Хэмжээ'], ['Үлдэгдлийг бүртгэж (R-дугаар) тавиурт тавина', 'Өрөлт → «Агуулахаас олгох»', 'Материал мөшгөлт']]],
  weld: ['Гагнуурын ажил (MAG/SMAW)', 'Гагнуурын цех', ['mask', 'glove', 'boot', 'suit', 'resp'], 'Цахилгаан цохилт, гал, хэт ягаан туяа, утаа, түлэгдэх', [['WPS-ийг уншиж параметрийг тохируулна', 'WPS №, гүйдэл, хүчдэл, хий', 'Чанар'], ['Ажлын талбайн шатамхай зүйлийг 10 м-ээс зайлуулж, гал унтраагуур бэлдэнэ', '', 'Гал'], ['Газардуулгыг эд ангид ойр бэхэлнэ', '', 'Цахилгаан'], ['Ховилыг цэвэрлэж, шаардлагатай бол урьдчилан халаана', 'Халаалтыг термокрандашаар шалгана', 'Хагаралт'], ['Давхарга бүрийн дараа шлак, хэлтэрхийг цэвэрлэнэ', 'Давхарга хоорондын T max', 'Нүх сүв'], ['Гагнуурыг нүдээр шалгаж, тэмдэглэнэ', 'ISO 5817-C', 'Чанар'], ['Утсыг хаах, хийг хаах, ажлын байрыг цэвэрлэнэ', '', 'Аюулгүй байдал']]],
  hyd: ['Гидравлик цилиндр задлах, засах', 'Машин засварын цех', ['glass', 'glove', 'boot'], 'Даралтын тос цацрах, хүнд эд анги, пүрш, тос гулгах', [['Машиныг зогсоож, LOTO (түгжих, шошголох) хийнэ', 'Түлхүүр механикт', 'Санамсаргүй ажиллахаас'], ['Системийн даралтыг бүрэн гаргана', 'Манометр 0', 'Тос цацрахаас'], ['Шлангуудыг тэмдэглэж салгаж, бөглөнө', '', 'Бохирдол'], ['Цилиндрийг өргөгчөөр авч, тосыг юүлнэ', 'Өргөх хэрэгслийн даац шалгах', 'Унахаас'], ['Шток, гильзийг хэмжиж (Ø, зууван, зураас) бүртгэнэ', 'Хромын гүн зураас > 0.1 мм — солих', 'Чанар'], ['Битүүмжлэгч (seal) бүгдийг шинэчилж угсарна', 'Seal kit-ийн №', 'Гоожилт'], ['Даралтын туршилт хийнэ', '1.25 × ажлын даралт, 10 мин', 'Найдвартай байдал']]],
  pm: ['Хүнд машины техник үйлчилгээ (тос, шүүр солих)', 'Засварын талбай', ['helmet', 'glass', 'glove', 'boot'], 'Халуун тос, хөдөлгөөнт хэсэг, өргөлт, гулгах', [['Машиныг тэгш газар зогсоож, хүрз/шанагыг газарт буулгана', 'Парк тоормос', 'Хөдлөхөөс'], ['LOTO хийж, хөдөлгүүрийг хөргөнө', '≥ 30 мин', 'Түлэгдэхээс'], ['Тосыг юүлж, хэмжээг бүртгэнэ', 'Тосны дээж авах', 'Элэгдлийн шинжилгээ'], ['Шүүрүүдийг сольж, жийргийг тослоно', 'Шүүрийн № үйлдвэрлэгчийн', 'Гоожилт'], ['Шинэ тосыг зааврын хэмжээгээр хийнэ', 'Төрөл, зуурамтгай чанар', 'Хөдөлгүүрийн ашиглалт'], ['Асааж гоожилт, даралтыг шалгана', '', 'Чанар'], ['Үйлчилгээний картыг бөглөнө (цаг, км)', '', 'Бүртгэл']]],
  grind: ['Өнцөг зүлгүүр (болгарк) ашиглах', 'Бүх цех', ['face', 'glove', 'ear', 'boot'], 'Диск хагарах, оч, тоос, буцаж цохих', [['Дискний хурд (м/с, об/мин) машинаас их эсэхийг шалгана', '', 'Диск хагарахаас'], ['Хамгаалалтын бүрхүүлийг заавал тавина', '', 'Гэмтэл'], ['Хоёр гараар барьж, очийг хүнээс зайлуулна', '', 'Гал, гэмтэл'], ['Диск хүрэх үед асаахгүй — эргэлт тогтсоны дараа', '', 'Буцаж цохих']]] };
function newSop(k) {
  const T = SOP_T[k], s = { id: uid(), no: mfNo('SOP'), rev: '0', date: today(), title: T ? T[0] : 'Шинэ ажлын заавар', area: T ? T[1] : '', owner: S.me || '', appr: '', purpose: T ? `${T[0]} — аюулгүй, чанартай, нэг ижил аргаар гүйцэтгэх` : '', scope: 'Kh International-ын холбогдох ажилчид', ppe: T ? T[2].slice() : [], hazards: T ? T[3] : '', steps: T ? T[4].map(([t, k2, w]) => ({ t, k: k2, w })) : [{ t: '', k: '', w: '' }], qc: '', emerg: 'Яаралтай үед машиныг зогсоож, ахлагчид мэдэгдэнэ. Анхны тусламж: цехийн эмийн сан. Гал: 101, Түргэн: 103.' };
  sopL().unshift(s); save(); return s;
}
function e2RenderSop(el) {
  const L = sopL(); if (!E2.ssel || !L.find(x => x.id === E2.ssel)) E2.ssel = L[0] && L[0].id; const s = L.find(x => x.id === E2.ssel);
  const tpl = `<div class="e2-tpl"><small>Загвараас үүсгэх:</small>${Object.entries(SOP_T).map(([k, v]) => `<button class="nl-chip" data-stpl="${k}">${esc(v[0].split(' (')[0])}</button>`).join('')}<button class="nl-chip" data-stpl="">+ Хоосон</button></div>`;
  const list = `<div class="e2-list">${L.map(x => `<button class="e2-li${x.id === E2.ssel ? ' on' : ''}" data-ssel="${x.id}"><b>${esc(x.no)}</b><small>${esc(x.title)}</small></button>`).join('') || '<p class="note">SOP алга — загвараас үүсгэнэ үү</p>'}</div>`;
  el.innerHTML = `<div class="dhead"><div><h2>SOP / ажлын заавар</h2><p class="muted">Стандарт ажиллагааны журам — ISO 9001 §7.5, §8.5.1</p></div><span class="sp" style="flex:1"></span>${s ? '<button class="btn primary" id="sPdf">PDF</button><button class="btn ghost" id="sDel">Устгах</button>' : ''}</div>${tpl}
  <div class="e2-split">${list}<div>${s ? `
    <div class="jcard"><div class="jbody"><div class="jgrid">${fIn('no', 'Дугаар', s.no)}${fIn('rev', 'Хувилбар', s.rev)}${fIn('date', 'Огноо', s.date, { t: 'date' })}${fIn('area', 'Ажлын байр / машин', s.area)}</div>
      ${fIn('title', 'Нэр', s.title, { w: 'wide' })}<div class="jgrid">${fIn('purpose', 'Зорилго', s.purpose, { area: 2 })}${fIn('scope', 'Хамрах хүрээ', s.scope, { area: 2 })}</div></div></div>
    <div class="jcard"><div class="bcard-h">Хувийн хамгаалах хэрэгсэл ба аюул</div><div class="jbody"><div class="e2-ppe">${PPE.map(([k, n]) => `<label class="nl-chip${s.ppe.includes(k) ? ' on' : ''}"><input type="checkbox" data-ppe="${k}"${s.ppe.includes(k) ? ' checked' : ''} hidden>${n}</label>`).join('')}</div>${fIn('hazards', 'Аюул, эрсдэл', s.hazards, { area: 2, w: 'wide' })}</div></div>
    <div class="jcard"><div class="bcard-h">Алхамууд <span class="sp" style="flex:1"></span><button class="btn sm" id="sAdd">+ Алхам</button></div><div class="jbody e2-steps">${s.steps.map((r, i) => `<div class="e2-step"><span class="e2-n">${i + 1}</span><div>${fIn(`steps.${i}.t`, 'Үйлдэл', r.t, { area: 2 })}<div class="jgrid">${fIn(`steps.${i}.k`, 'Гол анхаарах зүйл', r.k)}${fIn(`steps.${i}.w`, 'Яагаад', r.w)}</div></div><div class="e2-sb"><button class="btn ghost sm" data-sup="${i}">↑</button><button class="btn ghost sm" data-sdel="${i}">×</button></div></div>`).join('')}</div></div>
    <div class="jcard"><div class="jbody">${fIn('qc', 'Чанарын шалгалт / хүлээн авах шалгуур', s.qc, { area: 2, w: 'wide' })}${fIn('emerg', 'Яаралтай үеийн арга хэмжээ', s.emerg, { area: 2, w: 'wide' })}<div class="jgrid">${fIn('owner', 'Боловсруулсан', s.owner)}${fIn('appr', 'Баталсан', s.appr)}</div></div></div>` : ''}</div></div>`;
  const re = () => renderEng();
  el.querySelectorAll('[data-stpl]').forEach(b => b.addEventListener('click', () => { E2.ssel = newSop(b.dataset.stpl).id; re(); }));
  el.querySelectorAll('[data-ssel]').forEach(b => b.addEventListener('click', () => { E2.ssel = b.dataset.ssel; re(); }));
  if (!s) return;
  e2Bind(el, s, null);
  el.querySelectorAll('[data-ppe]').forEach(i => i.addEventListener('change', () => { const k = i.dataset.ppe; s.ppe = i.checked ? [...new Set(s.ppe.concat(k))] : s.ppe.filter(x => x !== k); save(); i.parentNode.classList.toggle('on', i.checked); }));
  el.querySelector('#sAdd').addEventListener('click', () => { s.steps.push({ t: '', k: '', w: '' }); save(); re(); });
  el.querySelectorAll('[data-sdel]').forEach(b => b.addEventListener('click', () => { s.steps.splice(+b.dataset.sdel, 1); save(); re(); }));
  el.querySelectorAll('[data-sup]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.sup; if (i > 0) { [s.steps[i - 1], s.steps[i]] = [s.steps[i], s.steps[i - 1]]; save(); re(); } }));
  el.querySelector('#sPdf').addEventListener('click', () => docOut('pdf', () => sopDoc(s), `${s.no}_${s.title}`));
  el.querySelector('#sDel').addEventListener('click', ev => { const b = ev.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Дахин дарж устгана'; return; } S.sops = sopL().filter(x => x !== s); save(); re(); });
}
async function sopDoc(s) {
  const D = await kdoc({ title: 'СТАНДАРТ АЖИЛЛАГААНЫ ЖУРАМ (SOP)', sub: `${s.no} · Rev ${s.rev} · ${s.date}`, code: s.no });
  D.kv([['Нэр', s.title], ['Ажлын байр', s.area || '—'], ['Зорилго', s.purpose || '—'], ['Хамрах хүрээ', s.scope || '—']], 1);
  D.box('Хувийн хамгаалах хэрэгсэл', [PPE.filter(p => s.ppe.includes(p[0])).map(p => p[1].replace(/^[^\wА-Яа-яӨөҮүЁё]+\s*/u, '')).join(' · ') || '—']);
  if (s.hazards) D.box('Аюул, эрсдэл', [s.hazards]);
  D.h2('Алхамууд'); D.table([{ t: '№', w: 9 }, { t: 'Үйлдэл' }, { t: 'Гол анхаарах зүйл', w: 52 }, { t: 'Яагаад', w: 36 }], s.steps.map((r, i) => [i + 1, r.t, r.k, r.w]));
  if (s.qc) D.box('Чанарын шалгалт', [s.qc]); if (s.emerg) D.box('Яаралтай үед', [s.emerg]);
  D.sigs(['Боловсруулсан', 'Хянасан (ХАБ)', 'Баталсан'], { names: [s.owner, '', s.appr] });
  return D;
}

/* ================= RCA: 5 Why + Fishbone ================= */
const rcaL = () => (S.rcas = Array.isArray(S.rcas) ? S.rcas : []);
const M6 = [['man', 'Хүн'], ['mach', 'Машин'], ['meth', 'Арга'], ['mat', 'Материал'], ['meas', 'Хэмжилт'], ['env', 'Орчин']];
function newRca(ncr) {
  const r = { id: uid(), no: mfNo('RCA'), date: today(), title: ncr ? ncr.desc || ncr.no : '', ncr: ncr ? ncr.id : '', team: S.me || '', what: ncr ? ncr.desc || '' : '', where: '', when: '', qty: ncr ? ncr.qty || '' : '', fb: { man: '', mach: '', meth: '', mat: '', meas: '', env: '' }, whys: ['', '', '', '', ''], root: '', cat: '', acts: [{ a: '', who: '', due: '', done: false }], verify: '' };
  rcaL().unshift(r); save(); return r;
}
function fishSvg(r, W = 760, H = 330) {
  const cats = M6.map(([k, n]) => [n, String(r.fb[k] || '').split('\n').map(x => x.trim()).filter(Boolean)]), sy = H / 2, hx = W - 170, x0 = 30;
  const top = cats.slice(0, 3), bot = cats.slice(3), seg = (hx - x0 - 40) / 3;
  const bone = (c, i, up) => { const bx = x0 + 40 + seg * i + seg * 0.75, ty = up ? 30 : H - 30, tx = bx - (up ? 90 : 90);
    return `<line x1="${tx}" y1="${ty}" x2="${bx}" y2="${sy}" class="fb-b"/><text x="${tx}" y="${up ? ty - 8 : ty + 18}" class="fb-c" text-anchor="middle">${esc(c[0])}</text>${c[1].slice(0, 5).map((t, j) => { const f = (j + 1) / 6, px = tx + (bx - tx) * f, py = ty + (sy - ty) * f; return `<line x1="${px - 70}" y1="${py}" x2="${px}" y2="${py}" class="fb-s"/><text x="${px - 72}" y="${py - 3}" class="fb-t" text-anchor="start">${esc(t.length > 26 ? t.slice(0, 25) + '…' : t)}</text>`; }).join('')}`; };
  return `<svg viewBox="0 0 ${W} ${H}" class="e2-fish"><line x1="${x0}" y1="${sy}" x2="${hx}" y2="${sy}" class="fb-sp"/><polygon points="${hx},${sy - 8} ${hx + 14},${sy} ${hx},${sy + 8}" class="fb-hd"/>${top.map((c, i) => bone(c, i, true)).join('')}${bot.map((c, i) => bone(c, i, false)).join('')}
    <foreignObject x="${hx + 18}" y="${sy - 60}" width="150" height="120"><div xmlns="http://www.w3.org/1999/xhtml" class="fb-prob">${esc(r.title || 'Асуудал')}</div></foreignObject></svg>`;
}
function e2RenderRca(el) {
  const L = rcaL(); if (!E2.rsel || !L.find(x => x.id === E2.rsel)) E2.rsel = L[0] && L[0].id; const r = L.find(x => x.id === E2.rsel), N = typeof ncrs === 'function' ? ncrs() : [];
  const list = `<div class="e2-list">${L.map(x => `<button class="e2-li${x.id === E2.rsel ? ' on' : ''}" data-rsel="${x.id}"><b>${esc(x.no)}</b><small>${esc(x.title || '—')}</small></button>`).join('') || '<p class="note">Шинжилгээ алга</p>'}</div>`;
  el.innerHTML = `<div class="dhead"><div><h2>Согогийн шалтгааны шинжилгээ</h2><p class="muted">Fishbone (6M) + 5 Why → үндсэн шалтгаан → залруулах арга хэмжээ (ISO 9001 §10.2)</p></div><span class="sp" style="flex:1"></span>
    <label class="fld si-inl">NCR-ээс<select id="rNcr"><option value="">— NCR сонгох —</option>${N.map(n => `<option value="${n.id}">${esc(n.no)} · ${esc((n.desc || '').slice(0, 40))}</option>`).join('')}</select></label><button class="btn" id="rNew">+ Шинэ</button>${r ? '<button class="btn primary" id="rPdf">PDF</button><button class="btn ghost" id="rDel">Устгах</button>' : ''}</div>
  <div class="e2-split">${list}<div>${r ? `
    <div class="jcard"><div class="jbody"><div class="jgrid">${fIn('no', 'Дугаар', r.no)}${fIn('date', 'Огноо', r.date, { t: 'date' })}${fIn('team', 'Баг', r.team)}${fIn('ncr', 'Холбоотой NCR', r.ncr, { sel: [['', '—']].concat(N.map(n => [n.id, n.no])) })}</div>
      ${fIn('title', 'Асуудал (товч)', r.title, { w: 'wide' })}<div class="jgrid">${fIn('what', 'Юу болсон', r.what, { area: 2 })}${fIn('where', 'Хаана', r.where, { area: 2 })}${fIn('when', 'Хэзээ', r.when, { area: 2 })}${fIn('qty', 'Хэр хэмжээтэй', r.qty, { area: 2 })}</div></div></div>
    <div class="jcard"><div class="bcard-h">Загасны яс (Ishikawa, 6M) — мөр бүр нэг шалтгаан</div><div class="jbody"><div id="rFish">${fishSvg(r)}</div><div class="e2-6m">${M6.map(([k, n]) => fIn(`fb.${k}`, n, r.fb[k], { area: 3 })).join('')}</div></div></div>
    <div class="jcard"><div class="bcard-h">5 Яагаад? <span class="sp" style="flex:1"></span><button class="btn sm" id="rWhy">+ Яагаад</button></div><div class="jbody e2-whys">${r.whys.map((w, i) => `<div class="e2-why"><span>Яагаад ${i + 1}?</span>${fIn(`whys.${i}`, '', w, { ph: i ? 'Өмнөх хариулт яагаад болсон бэ?' : 'Асуудал яагаад гарсан бэ?' })}</div>`).join('')}
      <div class="jgrid">${fIn('root', 'Үндсэн шалтгаан', r.root, { area: 2 })}${fIn('cat', '6M ангилал', r.cat, { sel: [['', '—']].concat(M6.map(([, n]) => [n, n])) })}</div></div></div>
    <div class="jcard"><div class="bcard-h">Залруулах арга хэмжээ <span class="sp" style="flex:1"></span><button class="btn sm" id="rAct">+ Арга хэмжээ</button></div><div class="tblwrap" style="border:0"><table class="dt"><thead><tr><th>Арга хэмжээ</th><th style="width:160px">Хариуцагч</th><th style="width:140px">Хугацаа</th><th style="width:60px">Хийсэн</th></tr></thead><tbody>${r.acts.map((a, i) => `<tr><td><input data-f="acts.${i}.a" value="${esc(a.a)}"></td><td><input data-f="acts.${i}.who" value="${esc(a.who)}"></td><td><input type="date" data-f="acts.${i}.due" value="${esc(a.due)}"></td><td><input type="checkbox" data-f="acts.${i}.done"${a.done ? ' checked' : ''}></td></tr>`).join('')}</tbody></table></div>
      <div class="jbody">${fIn('verify', 'Үр дүнгийн баталгаажуулалт', r.verify, { area: 2, w: 'wide' })}<div class="addrow"><button class="btn" id="rToNcr"${r.ncr ? '' : ' disabled'}>→ NCR-д шалтгаан, арга хэмжээг шилжүүлэх</button></div></div></div>` : ''}</div></div>`;
  const re = () => renderEng();
  el.querySelectorAll('[data-rsel]').forEach(b => b.addEventListener('click', () => { E2.rsel = b.dataset.rsel; re(); }));
  el.querySelector('#rNew').addEventListener('click', () => { E2.rsel = newRca().id; re(); });
  el.querySelector('#rNcr').addEventListener('change', e => { const n = N.find(x => x.id === e.target.value); if (!n) return; const ex = rcaL().find(x => x.ncr === n.id); E2.rsel = (ex || newRca(n)).id; re(); });
  if (!r) return;
  e2Bind(el, r, null, i => { if (/^(fb|title)/.test(i.dataset.f)) { const f = el.querySelector('#rFish'); if (f) f.innerHTML = fishSvg(r); } });
  el.querySelector('#rWhy').addEventListener('click', () => { r.whys.push(''); save(); re(); });
  el.querySelector('#rAct').addEventListener('click', () => { r.acts.push({ a: '', who: '', due: '', done: false }); save(); re(); });
  el.querySelector('#rPdf').addEventListener('click', () => docOut('pdf', () => rcaDoc(r), `${r.no}_шалтгааны_шинжилгээ`));
  el.querySelector('#rDel').addEventListener('click', ev => { const b = ev.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Дахин дарж устгана'; return; } S.rcas = rcaL().filter(x => x !== r); save(); re(); });
  el.querySelector('#rToNcr').addEventListener('click', () => { const n = N.find(x => x.id === r.ncr); if (!n) return;
    n.cause6 = r.cat || n.cause6; n.cause = [r.root, r.whys.filter(Boolean).map((w, i) => `${i + 1}) ${w}`).join(' ')].filter(Boolean).join(' — ') || n.cause; n.ca = r.acts.filter(a => a.a).map(a => a.a + (a.who ? ` (${a.who}${a.due ? ', ' + a.due : ''})` : '')).join('; ') || n.ca; n.caOwner = n.caOwner || (r.acts[0] || {}).who || ''; n.caDue = n.caDue || (r.acts[0] || {}).due || ''; if (r.verify) n.verify = r.verify;
    if (typeof mfLog === 'function') try { mfLog(n, `${r.no}-ээс шалтгаан, арга хэмжээ`); } catch (e) { } save(); toast(`${n.no}-д шилжүүллээ`); });
}
async function rcaDoc(r) {
  const D = await kdoc({ title: 'СОГОГИЙН ШАЛТГААНЫ ШИНЖИЛГЭЭ (RCA)', sub: `${r.no} · ${r.date}`, code: 'KH-QC-F07', landscape: true });
  const n = (typeof ncrs === 'function' ? ncrs() : []).find(x => x.id === r.ncr);
  D.kv([['Асуудал', r.title || '—'], ['NCR', n ? n.no : '—'], ['Юу', r.what || '—'], ['Хаана', r.where || '—'], ['Хэзээ', r.when || '—'], ['Хэмжээ', r.qty || '—'], ['Баг', r.team || '—']]);
  /* fishbone drawn on the page canvas */
  D.h2('Загасны яс (6M)'); D.need(70); { const x = D.x, X0 = D.M, Y = D.y + 33, Wd = D.W - 50, sy = Y; x.strokeStyle = '#334'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(X0, sy); x.lineTo(X0 + Wd, sy); x.stroke();
    x.fillStyle = '#c2410c'; x.font = `600 3.2px ${DF}`; const pr = String(r.title || 'Асуудал'); x.fillText(pr.length > 40 ? pr.slice(0, 39) + '…' : pr, X0 + Wd + 2, sy + 1);
    M6.forEach(([k, nm], i) => { const up = i < 3, j = i % 3, bx = X0 + 20 + (Wd - 30) / 3 * j + (Wd - 30) / 3 * 0.8, ty = up ? sy - 30 : sy + 30, tx = bx - 20; x.strokeStyle = '#334'; x.beginPath(); x.moveTo(tx, ty); x.lineTo(bx, sy); x.stroke();
      x.fillStyle = '#0e7490'; x.font = `700 3px ${DF}`; x.fillText(nm, tx - 6, up ? ty - 2 : ty + 4);
      x.fillStyle = '#222'; x.font = `2.4px ${DF}`; String(r.fb[k] || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 5).forEach((t, q) => { const f = (q + 1) / 6, px = tx + (bx - tx) * f, py = ty + (sy - ty) * f; x.strokeStyle = '#99a'; x.beginPath(); x.moveTo(px - 30, py); x.lineTo(px, py); x.stroke(); x.fillText(t.length > 34 ? t.slice(0, 33) + '…' : t, px - 30, py - 0.8); }); });
    D.y += 74; }
  D.h2('5 Яагаад'); D.table([{ t: '№', w: 14 }, { t: 'Яагаад / хариулт' }], r.whys.filter(Boolean).map((w, i) => [`Яагаад ${i + 1}`, w]));
  D.box('Үндсэн шалтгаан' + (r.cat ? ` (${r.cat})` : ''), [r.root || '—']);
  D.h2('Залруулах арга хэмжээ'); D.table([{ t: 'Арга хэмжээ' }, { t: 'Хариуцагч', w: 50 }, { t: 'Хугацаа', w: 30 }, { t: 'Төлөв', w: 24 }], r.acts.filter(a => a.a).map(a => [a.a, a.who, a.due, a.done ? 'Хийсэн' : 'Хийгдэж байна']));
  if (r.verify) D.box('Үр дүнгийн баталгаажуулалт', [r.verify]);
  D.sigs(['Шинжилгээ хийсэн', 'Чанарын менежер'], { names: [r.team, ''] });
  return D;
}

/* ================= render hook ================= */
{ const _re = renderEng;
  renderEng = function () {
    const t = ENG.tool; if (!E2.includes(t)) return _re.apply(this, arguments);
    renderEngSide(); const el = $('#engMain'); if (!el) return;
    if (t === 'dxf') e2RenderDxf(el, ev('dxf'));
    else if (t === 'parts') e2RenderParts(el, ev('parts'));
    else if (t === 'wps') e2RenderWps(el);
    else if (t === 'sop') e2RenderSop(el);
    else if (t === 'rca') e2RenderRca(el);
    else {
      const o = ev(t), tool = ENG_TOOLS.find(x => x[0] === t), r = e2Calc(t, o);
      el.innerHTML = `<div class="dhead"><div><h2>${esc(tool[1])}</h2><p class="muted">${esc(tool[2])}</p></div></div>
        <div class="enggrid"><div class="jcard"><div class="bcard-h">Оролт</div><div class="jbody"><div class="jgrid">${r.form}</div></div></div><div class="jcard"><div class="bcard-h">Үр дүн</div><div class="jbody" id="e2res">${r.res}</div></div></div><p class="note">${esc(r.note)}</p>`;
      el.querySelectorAll('[data-ek]').forEach(i => i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input', () => {
        const k = i.dataset.ek; o[k] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value; engSave();
        if (i.tagName === 'SELECT' || i.type === 'checkbox') renderEng(); else { const x = $('#e2res'); if (x) x.innerHTML = e2Calc(t, o).res; }
      }));
    }
    if (typeof erpOn === 'function' && erpOn() && typeof erpNav === 'function') erpNav();
  };
}
