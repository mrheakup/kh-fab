/* ================= text → cut geometry ================= */
const OT_URL = 'https://cdnjs.cloudflare.com/ajax/libs/opentype.js/1.3.4/opentype.min.js';
const CLIP_URL = 'https://cdn.jsdelivr.net/npm/clipper-lib@6.4.2/clipper.js';
async function ensureTextLibs() {
  if (!window.opentype) await loadScript(OT_URL);
  if (!window.ClipperLib) await loadScript(CLIP_URL);
}
const fontCache = new Map(), customFonts = [];
function b64buf(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
function getFont(key) {
  if (fontCache.has(key)) return fontCache.get(key);
  let f = null;
  if (key.startsWith('custom:')) f = customFonts[+key.slice(7)]?.font || null;
  else { const d = FONTS.find(x => x.name === key); if (d) f = opentype.parse(b64buf(d.data)); }
  if (f) fontCache.set(key, f);
  return f;
}
const CSC = 1000;
const toCP = pts => pts.map(p => ({ X: Math.round(p[0] * CSC), Y: Math.round(p[1] * CSC) }));
const fromCP = path => path.map(p => [p.X / CSC, p.Y / CSC]);
function clipRun(subj, clip, type, fill) {
  const C = ClipperLib, c = new C.Clipper();
  c.AddPaths(subj.map(toCP), C.PolyType.ptSubject, true);
  if (clip && clip.length) c.AddPaths(clip.map(toCP), C.PolyType.ptClip, true);
  const tree = new C.PolyTree();
  c.Execute(type, tree, fill, fill);
  const out = [];
  const walk = node => { for (const ch of node.Childs()) { if (ch.IsHole()) continue; const holes = []; for (const h of ch.Childs()) { holes.push(fromCP(h.Contour())); walk(h); } out.push({ outer: fromCP(ch.Contour()), holes }); } };
  walk(tree);
  return out.filter(s => s.outer.length >= 3);
}
const shapeRings = s => [s.outer, ...s.holes];
function unionShapes(list) { const C = ClipperLib; return clipRun(list.flatMap(shapeRings), null, C.ClipType.ctUnion, C.PolyFillType.pftNonZero); }
function glyphContours(glyph, x, y, size) {
  const cmds = glyph.getPath(x, -y, size).commands, rings = []; let cur = null, last = null;
  for (const c of cmds) {
    if (c.type === 'M') { cur = [[c.x, -c.y]]; rings.push(cur); last = [c.x, -c.y]; }
    else if (c.type === 'L') { cur.push([c.x, -c.y]); last = [c.x, -c.y]; }
    else if (c.type === 'Q') { quadPts(last, [c.x1, -c.y1], [c.x, -c.y], 1, cur); last = [c.x, -c.y]; }
    else if (c.type === 'C') { cubicPts(last, [c.x1, -c.y1], [c.x2, -c.y2], [c.x, -c.y], 1, cur); last = [c.x, -c.y]; }
  }
  return rings.map(r => dedupePts(r, 1e-6)).filter(r => r.length >= 3);
}
function capHeightUnits(font) {
  const os2 = font.tables.os2;
  if (os2 && os2.sCapHeight > 0) return os2.sCapHeight;
  const g = font.charToGlyph('H'); const bb = g.getBoundingBox(); return (bb.y2 - bb.y1) || font.unitsPerEm * 0.7;
}
/* lays out text; returns [{ch, line, shapes:[{outer,holes}]}] in mm, baseline of first line at y=0 */
function layoutText(o) {
  const font = getFont(o.font); if (!font) throw new Error('Фонт ачаалагдсангүй');
  const size = o.h * font.unitsPerEm / capHeightUnits(font), k = size / font.unitsPerEm;
  const lines = String(o.text).replace(/\r/g, '').split('\n'), out = [], missing = new Set();
  const widths = [];
  lines.forEach((line, li) => {
    const glyphs = font.stringToGlyphs(line); let x = 0; const items = [];
    glyphs.forEach((g, i) => {
      const ch = line[i] ?? '';
      if (g.index === 0 && ch.trim()) missing.add(ch);
      items.push({ g, x, ch });
      x += g.advanceWidth * k + o.spacing;
      if (i + 1 < glyphs.length) x += font.getKerningValue(g, glyphs[i + 1]) * k;
    });
    widths.push(Math.max(0, x - o.spacing)); out.push(items);
  });
  const maxW = Math.max(...widths, 0), res = [];
  out.forEach((items, li) => {
    const dx = o.align === 'center' ? (maxW - widths[li]) / 2 : o.align === 'right' ? maxW - widths[li] : 0, y = -li * o.h * o.lead;
    for (const it of items) {
      if (!it.ch.trim()) continue;
      const rings = glyphContours(it.g, it.x + dx, y, size);
      if (!rings.length) continue;
      const shapes = clipRun(rings, null, ClipperLib.ClipType.ctUnion, ClipperLib.PolyFillType.pftNonZero);
      res.push({ ch: it.ch, line: li, shapes });
    }
  });
  return { glyphs: res, missing: [...missing], lines: lines.length };
}
function shapesBB(shapes) { return bboxPts(shapes.flatMap(s => s.outer)); }
/* split islands with bridges so nothing falls out of a cut-through stencil */
function bridgeShapes(shapes, bw) {
  const C = ClipperLib;
  let cur = shapes;
  for (const dir of ['v', 'h']) {
    const next = [];
    for (const s of cur) {
      if (!s.holes.length) { next.push(s); continue; }
      const bb = bboxPts(s.outer), strips = s.holes.map(h => {
        const hb = bboxPts(h);
        if (dir === 'v') { const cx = (hb.x0 + hb.x1) / 2; return [[cx - bw / 2, bb.y0 - 1], [cx + bw / 2, bb.y0 - 1], [cx + bw / 2, bb.y1 + 1], [cx - bw / 2, bb.y1 + 1]]; }
        const cy = (hb.y0 + hb.y1) / 2; return [[bb.x0 - 1, cy - bw / 2], [bb.x1 + 1, cy - bw / 2], [bb.x1 + 1, cy + bw / 2], [bb.x0 - 1, cy + bw / 2]];
      });
      next.push(...clipRun(shapeRings(s), strips, C.ClipType.ctDifference, C.PolyFillType.pftNonZero));
    }
    cur = next;
  }
  return cur;
}
const toPart = (s, tol = 0.03) => normalizeShape({ outer: fitPoly(s.outer, true, tol), holes: s.holes.map(h => fitPoly(h, true, tol)) });
function normalizeShape(g) { return normalizePart(g.outer, g.holes); }
/* builds the parts for one text request */
function buildTextParts(o) {
  const L = layoutText(o), C = ClipperLib, warn = [];
  if (L.missing.length) warn.push(`Фонтод байхгүй тэмдэгт: ${L.missing.join(' ')}`);
  if (!L.glyphs.length) throw new Error('Текст хоосон байна');
  const parts = [];
  if (o.mode === 'letters') {
    const groups = new Map();
    for (const g of L.glyphs) g.shapes.forEach((s, i) => {
      const key = g.ch + '|' + i + '|' + g.shapes.length;
      if (groups.has(key)) groups.get(key).qty++;
      else groups.set(key, { qty: 1, s, name: `«${g.ch}»` + (g.shapes.length > 1 ? ` ${i + 1}/${g.shapes.length}` : '') });
    });
    for (const gr of groups.values()) parts.push({ name: gr.name, qty: gr.qty, ...toPart(gr.s) });
  } else if (o.mode === 'sign') {
    for (let li = 0; li < L.lines; li++) {
      const gl = L.glyphs.filter(g => g.line === li).flatMap(g => g.shapes); if (!gl.length) continue;
      const bb = shapesBB(gl), y = -li * o.h * o.lead, t = o.bar;
      const bar = { outer: [[bb.x0 - o.barPad, y - t / 2], [bb.x1 + o.barPad, y - t / 2], [bb.x1 + o.barPad, y + t / 2], [bb.x0 - o.barPad, y + t / 2]], holes: [] };
      const u = unionShapes(gl.concat(t > 0 ? [bar] : [])).sort((a, b) => Math.abs(polyArea(b.outer)) - Math.abs(polyArea(a.outer)));
      const label = L.lines > 1 ? `Самбар ${li + 1}: ` : 'Самбар: ';
      parts.push({ name: label + o.text.split('\n')[li].slice(0, 24), qty: 1, ...toPart(u[0]) });
      if (u.length > 1) { warn.push(`${u.length - 1} салангид хэсэг (цэг, тэмдэг) тусдаа парт болсон`); u.slice(1).forEach((s, i) => parts.push({ name: `${label}хэсэг ${i + 1}`, qty: 1, ...toPart(s) })); }
    }
  } else if (o.mode === 'tag') return buildTagParts(o);
  else {
    let cut = unionShapes(L.glyphs.flatMap(g => g.shapes));
    if (o.bridge > 0) cut = bridgeShapes(cut, o.bridge);
    if (cut.some(s => s.holes.length)) warn.push('Зарим үсгийн дотор хэсэг унах эрсдэлтэй — гүүрийн өргөнийг нэмнэ үү');
    const bb = shapesBB(cut), m = o.margin;
    const W = bb.x1 - bb.x0 + 2 * m, H = bb.y1 - bb.y0 + 2 * m, ox = bb.x0 - m, oy = bb.y0 - m;
    const holes = cut.map(s => fitPoly(s.outer.map(p => [p[0] - ox, p[1] - oy]), true, 0.03));
    if (o.hole > 0) { const e = Math.max(o.hole, m / 2); [[e, e], [W - e, e], [W - e, H - e], [e, H - e]].forEach(c => holes.push(circleLoop(c[0], c[1], o.hole / 2))); }
    parts.push({ name: 'Stencil хавтан: ' + o.text.replace(/\n/g, ' ').slice(0, 24), qty: 1, ...normalizePart(rectLoop(W, H, Math.min(o.radius, W / 2, H / 2)), holes) });
  }
  return { parts, warn };
}
function polyArea(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }

/* ---------- 🏷 tags: one stencil-cut tag per line, with a hanging hole ----------
   Line format: «14T», «14T ×5» (5 pcs), «R-{1..20}» (R-1 … R-20, «{01..20}» keeps the zeros), «|» = second line. */
function parseTagLines(txt) {
  const out = [];
  String(txt || '').split(/\n|,|;/).forEach(raw => {
    let ln = raw.trim(); if (!ln) return;
    let n = 1; const m = ln.match(/^(.*?)\s*[x×*]\s*(\d+)$/i); if (m && m[1].trim()) { ln = m[1].trim(); n = Math.max(1, +m[2]); }
    const r = ln.match(/\{(\d+)\.\.(\d+)\}/);
    if (r) { const a = +r[1], b = +r[2], pad = r[1].length > 1 && r[1][0] === '0' ? r[1].length : 0, st = a <= b ? 1 : -1;
      for (let i = a, k = 0; k < 500 && (st > 0 ? i <= b : i >= b); i += st, k++) out.push({ text: ln.replace(r[0], String(i).padStart(pad, '0')).replace(/\|/g, '\n'), n }); }
    else out.push({ text: ln.replace(/\|/g, '\n'), n });
  });
  /* the same tag twice → one part with the summed quantity */
  const M = new Map(); out.forEach(t => M.set(t.text, (M.get(t.text) || 0) + t.n)); return [...M].map(([text, n]) => ({ text, n }));
}
/* tag templates (door-hanger style). Outline + hanging opening are polygons, y up, origin bottom-left. */
const TAG_T = [['rect', 'Тэгш өнцөгт'], ['arch', 'Нуман орой'], ['pill', 'Капсул'], ['oval', 'Зууван'], ['slot', 'Ангархай нүх'], ['hook', 'Дэгээ'], ['window', 'Дөрвөлжин нүх'], ['bulb', 'Лааны хэлбэр']];
const tgArc = (cx, cy, rx, ry, a0, a1, out, n) => { n = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 36))); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return out; };
const tgRound = (x0, y0, x1, y1, r) => { r = Math.max(0, Math.min(r, (x1 - x0) / 2 - 0.01, (y1 - y0) / 2 - 0.01)); if (r < 0.05) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const o = []; tgArc(x1 - r, y0 + r, r, r, -Math.PI / 2, 0, o); tgArc(x1 - r, y1 - r, r, r, 0, Math.PI / 2, o); tgArc(x0 + r, y1 - r, r, r, Math.PI / 2, Math.PI, o); tgArc(x0 + r, y0 + r, r, r, Math.PI, Math.PI * 1.5, o); return o; };
const tgCircle = (cx, cy, r) => tgArc(cx, cy, r, r, 0, Math.PI * 2, [], 72).slice(0, -1);
/* returns {body:[rings], cut:[rings], area:{x0,y0,x1,y1}} */
function tagGeom(t, W, H, o) {
  const d = t === 'hook' ? Math.max(+o.hole || 0, W * 0.55) : Math.max(0, +o.hole || 0), r = Math.max(0, +o.radius || 0), m = Math.max(1, +o.margin || 4), e = Math.max(3, d * 0.45), cx = W / 2;
  let body = [], cut = [], hy = H - e - d / 2, area;
  if (t === 'arch') { const R = W / 2, yb = Math.max(0, H - R - r - 1); body = [tgRound(0, 0, W, H - R, r), [[0, yb], [W, yb], ...tgArc(cx, H - R, R, R, 0, Math.PI, [])]]; hy = H - R; }
  else if (t === 'pill') { const R = W / 2, p = []; tgArc(cx, H - R, R, R, 0, Math.PI, p); tgArc(cx, R, R, R, Math.PI, Math.PI * 2, p); body = [p]; hy = H - R; }
  else if (t === 'oval') { body = [tgArc(cx, H / 2, W / 2, H / 2, 0, Math.PI * 2, [], 120).slice(0, -1)]; hy = H - Math.max(e + d / 2, W * 0.42); }
  else if (t === 'bulb') { const R = W / 2, nw = Math.max(d + 2 * e, W * 0.62); body = [tgCircle(cx, R, R), tgRound(cx - nw / 2, R, cx + nw / 2, H, Math.max(r, nw * 0.2))]; }
  else body = [tgRound(0, 0, W, H, r)];
  if (d > 0) {
    if (t === 'window') cut.push(tgRound(cx - d / 2, hy - d / 2, cx + d / 2, hy + d / 2, d * 0.15));
    else if (t === 'bulb') { cut.push(tgCircle(cx, hy, d / 2)); const sw = d * 0.45; cut.push(tgRound(cx - sw / 2, hy - d * 1.05, cx + sw / 2, hy, sw / 2)); }
    else cut.push(tgCircle(cx, hy, d / 2));
    if (t === 'slot') { const sw = Math.max(2, d * 0.3); cut.push([[cx, hy - sw / 2], [W + 2, hy - sw / 2], [W + 2, hy + sw / 2], [cx, hy + sw / 2]]); }
    if (t === 'hook') { const sw = Math.max(3, d * 0.42), a = Math.PI * 1.2, L = W + d, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      cut.push([[cx + nx * sw / 2, hy + ny * sw / 2], [cx + ux * L + nx * sw / 2, hy + uy * L + ny * sw / 2], [cx + ux * L - nx * sw / 2, hy + uy * L - ny * sw / 2], [cx - nx * sw / 2, hy - ny * sw / 2]]); }
  }
  const holeBot = d > 0 ? hy - d / 2 - (t === 'bulb' ? d * 0.6 : t === 'hook' ? d * 0.9 : 0) : H - m;
  if (t === 'bulb') { const R = W / 2, s = R * 1.3; area = { x0: cx - s / 2, y0: R - s / 2.2, x1: cx + s / 2, y1: Math.min(holeBot - m, R + s / 2.2) }; }
  else if (t === 'oval') { const yTop = holeBot - m, yb = H * 0.12, wy = Math.min(yTop - H / 2, H / 2 - yb), hw = W / 2 * Math.sqrt(Math.max(0.05, 1 - (wy / (H / 2)) ** 2)) - m; area = { x0: cx - hw, y0: yb, x1: cx + hw, y1: yTop }; }
  else if (t === 'pill') area = { x0: m, y0: W * 0.22, x1: W - m, y1: holeBot - m };
  else area = { x0: m, y0: m, x1: W - m, y1: holeBot - m };
  return { body, cut, area };
}
const tagSvg = (t, w = 30, h = 54) => { const g = tagGeom(t, 40, 100, { hole: 14, radius: 5, margin: 4 }), k = Math.min(w / 40, h / 100), pth = R => R.map(r => 'M' + r.map(p => `${(p[0] * k).toFixed(1)} ${(h - p[1] * k).toFixed(1)}`).join('L') + 'Z').join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${pth(g.body)}" fill="currentColor" opacity=".85"/><path d="${pth(g.cut)}" fill="var(--surface,#fff)"/></svg>`; };
function buildTagParts(o) {
  const C = ClipperLib, warn = [], T = parseTagLines(o.text); if (!T.length) throw new Error('Шошгоны текст хоосон байна');
  if (T.length > 300) throw new Error('Нэг удаад 300-аас олон шошго — жагсаалтаа хуваана уу');
  const W = Math.max(10, +o.tagW || 40), H = Math.max(10, +o.tagH || 100), t = o.tagT || 'rect';
  if (t === 'bulb' && H < W * 1.4) warn.push('Лааны хэлбэрт өндөр нь өргөнөөс 1.4 дахин их байх ёстой');
  const G = tagGeom(t, W, H, o), A = G.area, aw = A.x1 - A.x0, ah = A.y1 - A.y0;
  if (aw < 3 || ah < 3) throw new Error('Текст орох зай алга — хэмжээгээ томруулах эсвэл нүхээ багасгана уу');
  const body = unionShapes(G.body.map(r => ({ outer: r, holes: [] })));
  let shrunk = 0, hMin = Infinity;
  /* text fitted into the area: shrinks until it fits; «auto» direction takes whichever (0° / 90°) gives the bigger text */
  const fit = (text, vert) => { let h = o.h, L, cut, bb;
    for (let k = 0; k < 5; k++) {
      L = layoutText(Object.assign({}, o, { text, h, mode: 'plate' })); if (!L.glyphs.length) return null;
      cut = unionShapes(L.glyphs.flatMap(g => g.shapes)); if (o.bridge > 0) cut = bridgeShapes(cut, o.bridge);
      if (vert) cut = cut.map(s => ({ outer: s.outer.map(p => [-p[1], p[0]]), holes: s.holes.map(q => q.map(p => [-p[1], p[0]])) }));
      bb = shapesBB(cut); const f = Math.min(1, aw / (bb.x1 - bb.x0), ah / (bb.y1 - bb.y0)); if (f > 0.985) break; h *= f * 0.98;
    } return { h, L, cut, bb }; };
  const parts = T.map(tt => {
    const dir = o.tagDir || 'auto'; let F = fit(tt.text, dir === 'v'); if (!F) return null;
    if (dir === 'auto') { const V = fit(tt.text, true); if (V && V.h > F.h * 1.05) F = V; }
    const { h, L, cut, bb } = F;
    if (L.missing.length) warn.push(`«${tt.text}»: фонтод байхгүй ${L.missing.join(' ')}`);
    if (h < o.h * 0.98) { shrunk++; hMin = Math.min(hMin, h); }
    if (h < 4) warn.push('Текст хэт жижиг (<4 мм) — лазерээр цэвэр зүсэгдэхгүй байж магадгүй');
    const dx = (A.x0 + A.x1) / 2 - (bb.x0 + bb.x1) / 2, dy = (A.y0 + A.y1) / 2 - (bb.y0 + bb.y1) / 2;
    const txt = cut.flatMap(s => [s.outer.map(p => [p[0] + dx, p[1] + dy]), ...s.holes.map(q => q.map(p => [p[0] + dx, p[1] + dy]))]);
    const res = clipRun(body.flatMap(shapeRings), G.cut.concat(txt), C.ClipType.ctDifference, C.PolyFillType.pftNonZero).sort((a, b) => Math.abs(polyArea(b.outer)) - Math.abs(polyArea(a.outer)));
    if (!res.length) return null;
    if (res.length > 1) warn.push(`«${tt.text}»: ${res.length - 1} жижиг хэсэг унана (үсгийн дотор) — stencil фонт эсвэл гүүр хэрэглэнэ үү`);
    return { name: 'Tag ' + tt.text.replace(/\n/g, ' / '), qty: tt.n, ...toPart(res[0], 0.02) };
  }).filter(Boolean);
  if (!parts.length) throw new Error('Текст хоосон байна');
  if (shrunk) warn.unshift(`${shrunk} шошгонд текст багтахгүй тул жижгэрүүлэв (хамгийн бага ${nf(hMin, 1)} мм)`);
  return { parts, warn: [...new Set(warn)].slice(0, 6) };
}
