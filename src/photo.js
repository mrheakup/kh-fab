/* ================= Kh International — фото хэмжилт → DXF (шанаганы хажуу хуяг гэх мэт, хэмжээ авахад хэцүү эд анги)
   1) photo of the part, square-on; a known rectangle (e.g. 1000×500 mm, chalk / tape marks) lies in the same plane
   2) click its 4 corners → homography (perspective + scale) image px ↔ mm
   3) click along the edge on the photo: lines, 3-point arcs, holes → outline in mm (offset for a wear plate)
   4) ⬇ DXF · → nesting (left / right pair) · ⬇ rectified 1:1 image for AutoCAD (IMAGEATTACH) */
ENG_TOOLS.push(['photo', 'Фото хэмжилт → DXF', 'Зураг + мэдэгдэх тэгш өнцөгт → хазайлт засаж, ирмэгээр дарж зурна']);
EV0.photo = { W: 1000, H: 500, thk: 16, mat: '', qty: 1, pair: 1, off: 0, name: 'Хажуу хуяг', ortho: 1 };
const PH = { img: null, ref: [], Hm: null, Hi: null, loops: [[]], li: 0, mode: 'ref', mid: null, view: null, cur: null, closed: [] };
/* ---------- homography (DLT, 4 points) ---------- */
function homog(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]]; const d = A[c][c]; if (Math.abs(d) < 1e-12) return null;
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / d; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  return [...b.map((v, i) => v / A[i][i]), 1];
}
const hApply = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
function phSolve() {
  const o = ev('photo'); if (PH.ref.length !== 4) { PH.Hm = PH.Hi = null; return; }
  const mm = [[0, 0], [+o.W, 0], [+o.W, +o.H], [0, +o.H]];   // order: bottom-left, bottom-right, top-right, top-left
  PH.Hm = homog(PH.ref, mm); PH.Hi = homog(mm, PH.ref);
}
/* ---------- arcs: 3 points → bulge ---------- */
function bulge3(a, m, b) {
  const ax = a.x, ay = a.y, bx = m.x, by = m.y, cx = b.x, cy = b.y, d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); if (Math.abs(d) < 1e-9) return 0;
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d, uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  const ang = p => Math.atan2(p.y - uy, p.x - ux); let s = ang(a), e = ang(b), mm = ang(m), ccw = (b.x - a.x) * (m.y - a.y) - (b.y - a.y) * (m.x - a.x) < 0;
  const norm = t => { while (t < 0) t += 2 * Math.PI; while (t >= 2 * Math.PI) t -= 2 * Math.PI; return t; };
  let sweep = ccw ? norm(e - s) : -norm(s - e); return Math.tan(sweep / 4);
}
const loopArea2 = L => { let a = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; a += p.x * q.y - q.x * p.y; }); return a / 2; };
/* simple inward / outward offset of a closed loop (arcs flattened first) */
function phOffset(L, d) {
  if (!d) return L; const F = flattenLoop(L, 0.3).map(p => ({ x: p[0], y: p[1] })), n = F.length, s = loopArea2(F) > 0 ? 1 : -1, out = [];
  for (let i = 0; i < n; i++) { const a = F[(i - 1 + n) % n], p = F[i], b = F[(i + 1) % n];
    const n1 = norm2(p.y - a.y, a.x - p.x), n2 = norm2(b.y - p.y, p.x - b.x), mx = n1[0] + n2[0], my = n1[1] + n2[1], ml = Math.hypot(mx, my) || 1, cos = Math.max(0.25, (mx * n1[0] + my * n1[1]) / ml);
    out.push({ x: p.x - s * d * mx / ml / cos, y: p.y - s * d * my / ml / cos, b: 0 }); }
  return out;
}
const norm2 = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
function phLoops() { const o = ev('photo'); return PH.closed.map((L, i) => i === 0 ? phOffset(L, +o.off || 0) : phOffset(L, -(+o.off || 0))).filter(L => L.length >= 3); }
function phPart() {
  const L = phLoops(); if (!L.length) return null; let outer = L[0], holes = L.slice(1);
  const big = L.reduce((a, l) => Math.abs(loopArea(l)) > Math.abs(loopArea(a)) ? l : a, L[0]); outer = big; holes = L.filter(l => l !== big);
  return normalizePart(orientLoop(outer, true), holes.map(h => orientLoop(h, false)));
}
/* ---------- rendering ---------- */
function phRender(el) {
  const o = ev('photo'); if (!o.mat) o.mat = S.defMat;
  el.innerHTML = `<div class="dhead"><div><h2>Фото хэмжилт → DXF</h2><p class="muted">Шанаганы хажуу хуяг гэх мэт хэмжихэд хэцүү хэсгийг зургаас зурна</p></div><span class="sp" style="flex:1"></span><label class="btn primary" for="phFile">📷 Зураг сонгох</label><input type="file" id="phFile" accept="image/*" hidden></div>
  <div class="ph-wrap"><div class="ph-left"><div class="ph-cv"><canvas id="phCv"></canvas><div class="ph-hint" id="phHint"></div><div class="ph-lens" id="phLens"></div></div>
    <div class="ph-tb"><button class="btn sm${PH.mode === 'ref' ? ' primary' : ''}" data-phm="ref">① Лавлах 4 цэг</button><button class="btn sm${PH.mode === 'line' ? ' primary' : ''}" data-phm="line">② Шугам (L)</button><button class="btn sm${PH.mode === 'arc' ? ' primary' : ''}" data-phm="arc">◠ Нум (A)</button>
      <button class="btn sm" id="phClose">⊡ Хаах (C)</button><button class="btn sm" id="phHole">+ Нүх / шинэ контур</button><button class="btn sm ghost" id="phUndo">↶ Буцаах (U)</button><button class="btn sm ghost" id="phFit">Бүтэн</button><label class="check"><input type="checkbox" id="phOrtho"${o.ortho ? ' checked' : ''}><span>Тэгш өнцөг (Shift)</span></label></div></div>
  <div class="ph-right"><div class="jcard"><div class="bcard-h">① Лавлах тэгш өнцөгт</div><div class="jbody"><div class="jgrid">${engIn('photo', 'W', 'Өргөн (доод тал), мм')}${engIn('photo', 'H', 'Өндөр (хажуу тал), мм')}</div>
      <p class="note">Хуяг тавих хавтгай дээр шохой/скочоор тэгш өнцөгт тэмдэглээд, <b>доод-зүүн → доод-баруун → дээд-баруун → дээд-зүүн</b> дарааллаар дарна. Тэгш өнцөгт хэдий том байна, төдий нарийвчлалтай.</p><div id="phRefS" class="muted"></div></div></div>
    <div class="jcard"><div class="bcard-h">② Хэлбэр</div><div class="jbody"><div class="jgrid">${engIn('photo', 'off', 'Ирмэгээс дотогш, мм (offset)')}${engIn('photo', 'name', 'Нэр')}</div><div id="phInfo"></div></div></div>
    <div class="jcard"><div class="bcard-h">③ Гаргах</div><div class="jbody"><div class="jgrid"><label class="fld">Материал<select data-phk="mat">${S.materials.map(m => `<option${m.name === o.mat ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>${engIn('photo', 'thk', 'Зузаан, мм')}${engIn('photo', 'qty', 'Тоо (нэг талын)')}${engIn('photo', 'pair', 'Зүүн + баруун хос (толин)', { chk: 1 })}</div>
      <div class="addrow"><button class="btn primary" id="phDxf">⬇ DXF</button><button class="btn" id="phNest">✂ Өрөлтөд нэмэх</button><button class="btn" id="phRect">⬇ AutoCAD-д 1:1 зураг</button></div><div id="phRectInfo" class="note"></div></div></div></div></div>
  <p class="note">Нарийвчлал: зургийг тэгш өнцөгтийн голоос, хавтгайд перпендикуляр, холоос (zoom) авна. Зөвхөн лавлах тэгш өнцөгттэй <b>нэг хавтгайд</b> байгаа ирмэг зөв хэмжигдэнэ. Гол хэмжээсээ туузан метрээр нэг шалгана.</p>`;
  const cv = el.querySelector('#phCv'), x = cv.getContext('2d');
  const fit = () => { if (!PH.img) return; const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(w / PH.img.width, h / PH.img.height) * 0.98; PH.view = { k, ox: (w - PH.img.width * k) / 2, oy: (h - PH.img.height * k) / 2 }; };
  const toS = p => [PH.view.ox + p[0] * PH.view.k, PH.view.oy + p[1] * PH.view.k], toI = (sx, sy) => [(sx - PH.view.ox) / PH.view.k, (sy - PH.view.oy) / PH.view.k];
  const mm2s = p => toS(hApply(PH.Hi, p.x, p.y));
  const drawLoop = (L, closed, col, w) => { if (!L.length || !PH.Hi) return; x.beginPath(); const pts = closed ? flattenLoop(L, 1).map(p => ({ x: p[0], y: p[1] })) : (() => { const R = []; L.forEach((p, i) => { const q = L[i + 1]; if (q && Math.abs(p.b) > 1e-9) flattenLoop([p, { ...q, b: 0 }], 1).slice(0, -1).forEach(f => R.push({ x: f[0], y: f[1] })); else R.push(p); }); return R; })();
    pts.forEach((p, i) => { const s = mm2s(p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); if (closed) x.closePath(); x.strokeStyle = col; x.lineWidth = w; x.stroke(); };
  const draw = () => {
    if (!cv.isConnected || !el.querySelector('#phHint')) return;
    const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#1e232a'; x.fillRect(0, 0, w, h);
    if (!PH.img) { (el.querySelector('#phHint') || {}).textContent = '📷 Зураг сонгоно уу'; return; } if (!PH.view) fit();
    x.drawImage(PH.img, PH.view.ox, PH.view.oy, PH.img.width * PH.view.k, PH.img.height * PH.view.k);
    /* reference */
    if (PH.ref.length) { x.strokeStyle = '#22d3ee'; x.lineWidth = 2; x.beginPath(); PH.ref.forEach((p, i) => { const s = toS(p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); if (PH.ref.length === 4) x.closePath(); x.stroke(); PH.ref.forEach((p, i) => { const s = toS(p); x.fillStyle = '#22d3ee'; x.beginPath(); x.arc(s[0], s[1], 5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 12px system-ui'; x.fillText(['ДЗ', 'ДБ', 'ДэБ', 'ДэЗ'][i], s[0] + 7, s[1] - 7); }); }
    /* mm grid (100 mm) over the reference plane */
    if (PH.Hi) { const o = ev('photo'); x.strokeStyle = 'rgba(34,211,238,.25)'; x.lineWidth = 1; for (let gx = -1000; gx <= +o.W + 3000; gx += 100) { x.beginPath(); [-1000, +o.H + 2000].forEach((gy, i) => { const s = mm2s({ x: gx, y: gy }); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.stroke(); } for (let gy = -1000; gy <= +o.H + 2000; gy += 100) { x.beginPath(); [-1000, +o.W + 3000].forEach((gx, i) => { const s = mm2s({ x: gx, y: gy }); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.stroke(); } }
    PH.closed.forEach((L, i) => drawLoop(L, true, i ? '#fbbf24' : '#f97316', 2.5));
    const ofl = phLoops(); if (+ev('photo').off) ofl.forEach(L => drawLoop(L, true, '#4ade80', 1.5));
    const L = PH.loops[PH.li] || []; drawLoop(L, false, '#f97316', 2.5); L.forEach(p => { const s = mm2s(p); x.fillStyle = '#fff'; x.fillRect(s[0] - 3, s[1] - 3, 6, 6); });
    if (PH.mid) { const s = mm2s(PH.mid); x.strokeStyle = '#facc15'; x.beginPath(); x.arc(s[0], s[1], 6, 0, 7); x.stroke(); }
    if (PH.cur && L.length && PH.mode !== 'ref') { const a = mm2s(L[L.length - 1]), b = mm2s(PH.cur); x.setLineDash([5, 4]); x.strokeStyle = '#38bdf8'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.setLineDash([]);
      const len = Math.hypot(PH.cur.x - L[L.length - 1].x, PH.cur.y - L[L.length - 1].y); x.fillStyle = '#38bdf8'; x.font = 'bold 13px ui-monospace,monospace'; x.fillText(`${nf(len, 0)} мм`, b[0] + 10, b[1] - 10); }
    el.querySelector('#phHint').textContent = PH.mode === 'ref' ? `Лавлах цэг ${PH.ref.length + 1}/4 — ${['доод-зүүн', 'доод-баруун', 'дээд-баруун', 'дээд-зүүн'][PH.ref.length] || 'бэлэн'}` : !PH.Hm ? 'Эхлээд 4 лавлах цэгийг дарна' : PH.mode === 'arc' ? (PH.mid ? 'Нумын төгсгөлийн цэгийг дарна' : 'Нумын дунд цэгийг дарна') : 'Ирмэгийн дагуу дарна · C — хаах · U — буцаах';
    info();
  };
  const info = () => {
    const o = ev('photo'), r = el.querySelector('#phRefS'); if (r) r.textContent = PH.ref.length === 4 ? `✓ Лавлах ${o.W}×${o.H} мм тогтлоо` : `${PH.ref.length}/4 цэг`;
    const p = phPart(), box = el.querySelector('#phInfo'); if (!box) return;
    if (!p) { box.innerHTML = `<p class="note">${PH.closed.length ? '' : 'Гадна контурыг дарж зураад C-ээр хаана. Нүх, тайрдасыг «+ Нүх»-өөр нэмнэ.'}</p>`; return; }
    const inf = partInfo({ outer: p.outer, holes: p.holes }), m = matOf(o.mat), kg = inf.area * (+o.thk || 0) * (m.rho || 7.85) / 1e6;
    box.innerHTML = e2PathSvg(p, 300, 170) + engRes([['Хэмжээ', `${nf(inf.w, 0)} × ${nf(inf.h, 0)} мм`], ['Талбай', `${nf(inf.area / 1e6, 3)} м²`], ['Жин 1 ш', `${nf(kg, 1)} кг`], ['Зүсэлтийн урт', `${nf(inf.cut / 1000, 2)} м`], ['Контур / нүх', `${PH.closed.length} / ${p.holes.length}`]]);
  };
  const ptFrom = ev2 => { const r = cv.getBoundingClientRect(), ip = toI(ev2.clientX - r.left, ev2.clientY - r.top); if (!PH.Hm) return { ip }; let [mx, my] = hApply(PH.Hm, ip[0], ip[1]); const L = PH.loops[PH.li] || [], o = ev('photo');
    if ((o.ortho || ev2.shiftKey) && L.length && PH.mode === 'line') { const l = L[L.length - 1]; if (Math.abs(mx - l.x) > Math.abs(my - l.y)) my = l.y; else mx = l.x; }
    if (L.length > 2) { const a = mm2s(L[0]), b = mm2s({ x: mx, y: my }); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 10) return { ip, mm: { x: L[0].x, y: L[0].y, close: 1 } }; }
    return { ip, mm: { x: mx, y: my } }; };
  const closeLoop = () => { const L = PH.loops[PH.li]; if (!L || L.length < 3) { toast('3-аас дээш цэг хэрэгтэй'); return; } PH.closed.push(L.map(p => ({ x: p.x, y: p.y, b: p.b || 0 }))); PH.loops = [[]]; PH.li = 0; PH.mid = null; draw(); };
  let pan = null;
  cv.addEventListener('mousedown', e => {
    if (!PH.img) return; if (e.button !== 0) { pan = { x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
    const P = ptFrom(e);
    if (PH.mode === 'ref') { if (PH.ref.length < 4) { PH.ref.push(P.ip); if (PH.ref.length === 4) { phSolve(); PH.mode = 'line'; toast('Лавлах тогтлоо — одоо ирмэгээр дарж зурна'); renderEng(); return; } } draw(); return; }
    if (!PH.Hm || !P.mm) return; const L = PH.loops[PH.li];
    if (P.mm.close) { if (PH.mode === 'arc' && PH.mid && L.length) { L[L.length - 1].b = bulge3(L[L.length - 1], PH.mid, P.mm); PH.mid = null; } closeLoop(); return; }
    if (PH.mode === 'arc' && L.length) { if (!PH.mid) { PH.mid = P.mm; draw(); return; } L[L.length - 1].b = bulge3(L[L.length - 1], PH.mid, P.mm); PH.mid = null; L.push({ x: P.mm.x, y: P.mm.y, b: 0 }); draw(); return; }
    L.push({ x: P.mm.x, y: P.mm.y, b: 0 }); draw();
  });
  cv.addEventListener('mousemove', e => { if (pan && PH.view) { PH.view.ox += e.clientX - pan.x; PH.view.oy += e.clientY - pan.y; pan = { x: e.clientX, y: e.clientY }; draw(); return; } if (!PH.img) return; const P = ptFrom(e); PH.cur = P.mm || null; lens(e, P.ip); draw(); });
  addEventListener('mouseup', () => pan = null); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('mouseleave', () => { const l = el.querySelector('#phLens'); if (l) l.style.display = 'none'; });
  cv.addEventListener('wheel', e => { if (!PH.view) return; e.preventDefault(); const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, ip = toI(sx, sy), k = e.deltaY < 0 ? 1.2 : 1 / 1.2; PH.view.k *= k; PH.view.ox = sx - ip[0] * PH.view.k; PH.view.oy = sy - ip[1] * PH.view.k; draw(); }, { passive: false });
  /* magnifier: 4× around the cursor for precise clicks */
  const lens = (e, ip) => { const l = el.querySelector('#phLens'); if (!l || !PH.img) return; const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, z = Math.max(2, 4 / Math.max(0.25, PH.view.k));
    l.style.display = 'block'; l.style.left = (sx > r.width - 180 ? sx - 170 : sx + 20) + 'px'; l.style.top = (sy > r.height - 180 ? sy - 170 : sy + 20) + 'px';
    let c = l.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); c.width = c.height = 150; l.appendChild(c); } const g = c.getContext('2d'), s = 150 / z / PH.view.k * PH.view.k;
    g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, 150, 150); g.drawImage(PH.img, ip[0] - 75 / z, ip[1] - 75 / z, 150 / z, 150 / z, 0, 0, 150, 150); g.strokeStyle = '#f97316'; g.beginPath(); g.moveTo(75, 0); g.lineTo(75, 150); g.moveTo(0, 75); g.lineTo(150, 75); g.stroke(); };
  el.querySelector('#phFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { PH.img = im; PH.ref = []; PH.Hm = PH.Hi = null; PH.loops = [[]]; PH.li = 0; PH.closed = []; PH.mode = 'ref'; PH.view = null; renderEng(); }; im.src = u; };
  el.querySelectorAll('[data-phm]').forEach(b => b.onclick = () => { if (b.dataset.phm === 'ref') { PH.ref = []; PH.Hm = PH.Hi = null; } PH.mode = b.dataset.phm; PH.mid = null; renderEng(); });
  el.querySelector('#phClose').onclick = closeLoop;
  el.querySelector('#phHole').onclick = () => { if ((PH.loops[PH.li] || []).length >= 3) closeLoop(); PH.mode = PH.mode === 'ref' ? 'line' : PH.mode; toast('Шинэ контур (нүх, тайрдас) зурна'); draw(); };
  el.querySelector('#phUndo').onclick = () => { const L = PH.loops[PH.li]; if (PH.mid) PH.mid = null; else if (L && L.length) { L.pop(); if (L.length) L[L.length - 1].b = 0; } else if (PH.closed.length) { PH.loops[PH.li] = PH.closed.pop(); } else if (PH.ref.length) { PH.ref.pop(); PH.Hm = PH.Hi = null; PH.mode = 'ref'; } draw(); };
  el.querySelector('#phFit').onclick = () => { PH.view = null; draw(); };
  el.querySelector('#phOrtho').onchange = e => { o.ortho = e.target.checked ? 1 : 0; engSave(); };
  el.querySelectorAll('[data-ek]').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', () => { o[i.dataset.ek] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value; engSave(); if (['W', 'H'].includes(i.dataset.ek)) phSolve(); draw(); }));
  el.querySelectorAll('[data-phk]').forEach(i => i.onchange = () => { o[i.dataset.phk] = i.value; engSave(); draw(); });
  el.querySelector('#phDxf').onclick = () => { const p = phPart(); if (!p) { toast('Контур хаагдаагүй байна'); return; } const parts = [{ ...p, name: o.name, qty: +o.qty || 1 }]; if (o.pair) parts.push({ ...phMirror(p), name: o.name + ' (толин)', qty: +o.qty || 1 });
    saveFile(safeName(`${o.name}_${o.thk}mm`) + '.dxf', new Blob([trDxfText(parts)], { type: 'application/dxf' }), 'application/dxf'); };
  el.querySelector('#phNest').onclick = () => { const p = phPart(); if (!p) { toast('Контур хаагдаагүй байна'); return; } const add = (q, nm) => S.parts.push({ id: uid(), name: nm, qty: Math.max(1, Math.round(+o.qty || 1)), mat: o.mat, thk: +o.thk, rot: true, mir: false, prio: 0, outer: q.outer, holes: q.holes });
    add(p, o.name); if (o.pair) { const m = phMirror(p); add(m, o.name + ' (толин)'); } save(); try { renderParts(); } catch (e) { } toast(`Өрөлтөд нэмэгдлээ${o.pair ? ' (зүүн + баруун)' : ''}`); };
  el.querySelector('#phRect').onclick = () => phRectified(el);
  new ResizeObserver(() => { PH.view = null; draw(); }).observe(el.querySelector('.ph-cv'));
  draw();
}
function phMirror(p) { const W = bboxPts(flattenLoop(p.outer, 0.1)).x1, mr = L => reverseLoop(L.map(v => ({ x: W - v.x, y: v.y, b: v.b }))); return normalizePart(mr(p.outer), p.holes.map(mr)); }
/* perspective-corrected 1:1 image for AutoCAD: each output pixel = s mm */
function phRectified(el) {
  if (!PH.img || !PH.Hm) { toast('Эхлээд зураг, 4 лавлах цэг'); return; }
  const im = PH.img, C = [[0, 0], [im.width, 0], [im.width, im.height], [0, im.height]].map(p => hApply(PH.Hm, p[0], p[1])), o = ev('photo');
  const lim = 4 * Math.max(+o.W, +o.H), xs = C.map(p => Math.max(-lim, Math.min(lim + +o.W, p[0]))), ys = C.map(p => Math.max(-lim, Math.min(lim + +o.H, p[1])));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(0.5, Math.max(x1 - x0, y1 - y0) / 3500), W = Math.round((x1 - x0) / s), H = Math.round((y1 - y0) / s);
  const src = document.createElement('canvas'); src.width = im.width; src.height = im.height; const sg = src.getContext('2d'); sg.drawImage(im, 0, 0); const sd = sg.getImageData(0, 0, im.width, im.height).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const og = out.getContext('2d'), od = og.createImageData(W, H), h = PH.Hi;
  for (let j = 0; j < H; j++) { const my = y1 - (j + 0.5) * s; for (let i = 0; i < W; i++) { const mx = x0 + (i + 0.5) * s, w = h[6] * mx + h[7] * my + h[8], u = (h[0] * mx + h[1] * my + h[2]) / w | 0, v = (h[3] * mx + h[4] * my + h[5]) / w | 0, k = (j * W + i) * 4;
    if (u >= 0 && v >= 0 && u < im.width && v < im.height) { const q = (v * im.width + u) * 4; od.data[k] = sd[q]; od.data[k + 1] = sd[q + 1]; od.data[k + 2] = sd[q + 2]; od.data[k + 3] = 255; } else od.data[k + 3] = 0; } }
  og.putImageData(od, 0, 0);
  out.toBlob(b => { saveFile(safeName(`${o.name}_1to1_${nf(s, 2)}mm_px`) + '.png', b, 'image/png');
    const t = el.querySelector('#phRectInfo'); if (t) t.innerHTML = `AutoCAD: <b>IMAGEATTACH</b> → энэ PNG → Insertion point <b>${nf(x0, 1)},${nf(y0, 1)}</b> → Scale <b>${nf(W * s, 1)}</b> (зургийн өргөн мм). Лавлах тэгш өнцөгтийн доод-зүүн булан 0,0 дээр бууна.`; }, 'image/png');
}
{ const _re = renderEng; renderEng = function () { if (ENG.tool !== 'photo') return _re.apply(this, arguments); renderEngSide(); const el = $('#engMain'); if (!el) return; phRender(el); if (typeof erpOn === 'function' && erpOn() && typeof erpNav === 'function') erpNav(); }; }
document.addEventListener('keydown', e => { if (ENG.tool !== 'photo' || !$('#phCv') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return; const k = e.key.toLowerCase(); if (k === 'c') $('#phClose').click(); else if (k === 'u' || (e.ctrlKey && k === 'z')) $('#phUndo').click(); else if (k === 'l') $('[data-phm="line"]').click(); else if (k === 'a') $('[data-phm="arc"]').click(); });
