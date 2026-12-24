/* ================= Excel output (.xlsx) for every document =================
   A small OOXML writer (JSZip) with real cell styles, merges, outline frames, pictures (logo, stamp, photos)
   and print setup in millimetres.
   • the company's own forms — quotation, invoice, delivery docket — are rebuilt cell by cell on the same
     millimetre grid, fonts, fills, rules and logo as the PDF, so the Excel looks like the template; the yellow-free
     cells hold real numbers and formulas (line totals, sums, VAT) so a change in Excel recalculates;
   • every other kdoc document (breakdown, costing, scope, reports …) is recorded while drawn and replayed as rows. */
const XL_ACC = '#e0650f', XL_INK = '#10161c', XL_MUTE = '#6a7684', XL_LINE = '#c6ced7';
function xlEsc(s) { return String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
const xlCol = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xlRef = (r, c) => xlCol(c) + (r + 1);
const xlArgb = h => { if (!h || typeof h !== 'string') return null; let m = h.trim().replace('#', ''); if (m.length === 3) m = m.split('').map(c => c + c).join(''); return /^[0-9a-f]{6}$/i.test(m) ? 'FF' + m.toUpperCase() : null; };
const XL_MM_W = mm => Math.max(0.3, (mm * 3.7795 - 5) / 7), XL_MM_PT = mm => mm * 2.83465, XL_S_PT = s => Math.round(s * 1.08 * 2.83465 * 2) / 2;   // canvas font size (mm) → points
/* «1 764 000 ₮», «2,608,941», «15.0%», «−3 200» → number + Excel format; anything else stays text */
function xlNum(v) {
  if (typeof v === 'number') return isFinite(v) ? { n: v, f: Number.isInteger(v) ? '#,##0' : '#,##0.00' } : null;
  let s = String(v ?? '').trim(); if (!s || s.length > 24) return null;
  let suf = ''; const m = s.match(/\s*(₮|%|кг|kg|мм|mm|м²|m²|ц|h|ш|pcs)$/i); if (m) { suf = m[1]; s = s.slice(0, -m[0].length).trim(); }
  s = s.replace(/[\u2212\u2013]/g, '-').replace(/[\s\u00a0\u202f]/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else if (s.includes(',')) return null;
  if (!/^-?\d+(\.\d+)?$/.test(s) || /^0\d/.test(s.replace('-', ''))) return null;
  const n = +s, dec = (s.split('.')[1] || '').length, base = dec ? '#,##0.' + '0'.repeat(Math.min(dec, 3)) : '#,##0';
  return { n, f: suf ? `${base}" ${suf}"` : base };
}
const xlSide = (t, spec) => { if (!spec) return `<${t}/>`; const [w, c] = String(spec).split('@'); return `<${t} style="${w || 'thin'}"><color rgb="${xlArgb(c || '#000000') || 'FF000000'}"/></${t}>`; };
/* workbook builder — style object keys: b i u sz c fn fill a va wrap ind f(numFmt|'date:…') bd bb bbc bt  L R T B (side 'thin@#hex') */
function xlBook() {
  const sheets = [], fonts = ['<font><sz val="10"/><name val="Arial"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'],
    borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], fmts = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], xfMap = new Map(), idx = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
  const style = (o = {}) => {
    const key = JSON.stringify(o); if (xfMap.has(key)) return xfMap.get(key);
    const col = xlArgb(o.c) || 'FF10161C', font = `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}${o.u ? '<u/>' : ''}<sz val="${o.sz || 10}"/><color rgb="${col}"/><name val="${xlEsc(o.fn || 'Arial')}"/></font>`;
    const fa = xlArgb(o.fill), fill = fa ? `<fill><patternFill patternType="solid"><fgColor rgb="${fa}"/><bgColor indexed="64"/></patternFill></fill>` : null;
    const LN = `thin@${XL_LINE}`, sL = o.L || (o.bd ? LN : null), sR = o.R || (o.bd ? LN : null), sT = o.T || (o.bd ? LN : o.bt ? 'thin@#8a95a1' : null), sB = o.B || (o.bd ? LN : o.bb ? `${o.bb === 2 ? 'medium' : 'thin'}@${o.bbc || '#8a95a1'}` : null);
    const bd = (sL || sR || sT || sB) ? `<border>${xlSide('left', sL)}${xlSide('right', sR)}${xlSide('top', sT)}${xlSide('bottom', sB)}<diagonal/></border>` : null;
    let nid = 0; if (o.f) { let k = fmts.indexOf(o.f); if (k < 0) { fmts.push(o.f); k = fmts.length - 1; } nid = 164 + k; }
    const fid = idx(fonts, font), flid = fill ? idx(fills, fill) : 0, bid = bd ? idx(borders, bd) : 0;
    const ha = o.a || (o.ind ? 'l' : ''), al = `<alignment${ha ? ` horizontal="${{ l: 'left', c: 'center', r: 'right' }[ha] || ha}"` : ''} vertical="${o.va || 'center'}"${o.wrap ? ' wrapText="1"' : o.shrink ? ' shrinkToFit="1"' : ''}${o.ind ? ` indent="${o.ind}"` : ''}/>`;
    xfs.push(`<xf numFmtId="${nid}" fontId="${fid}" fillId="${flid}" borderId="${bid}" xfId="0" applyFont="1"${flid ? ' applyFill="1"' : ''}${bid ? ' applyBorder="1"' : ''}${nid ? ' applyNumberFormat="1"' : ''} applyAlignment="1">${al}</xf>`);
    xfMap.set(key, xfs.length - 1); return xfs.length - 1;
  };
  const book = {
    style,
    sheet(name, o = {}) {
      const sh = { name: String(name || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sheet', rows: [], merges: [], widths: o.widths || [], land: !!o.land, foot: o.foot ?? '', footR: o.footR, printCols: o.printCols || 0, heights: {}, imgs: [],
        paper: o.paper || 9, margins: o.margins || { l: 0.5, r: 0.5, t: 0.6, b: 0.7 }, center: o.center !== false, grid: !!o.grid };
      const at = (r, c) => { const row = sh.rows[r] = sh.rows[r] || []; return row; };
      /* put a value: v = string | number | {f: formula, v: cached}; st = style object; span / rspan = merge */
      sh.set = (r, c, v, st = {}, span = 1, rspan = 1) => {
        for (let rr = 0; rr < rspan; rr++) for (let k = 0; k < span; k++) { const row = at(r + rr); row[c + k] = { v: rr || k ? null : v, st: Object.assign({}, st) }; }
        if (span > 1 || rspan > 1) sh.merges.push(`${xlRef(r, c)}:${xlRef(r + rspan - 1, c + span - 1)}`);
      };
      sh.st = (r, c) => { const row = at(r); row[c] = row[c] || { v: null, st: {} }; return row[c].st; };
      /* outline a block (thin black by default) without inner lines */
      sh.frame = (r0, c0, r1, c1, spec = 'thin@#000000') => { for (let c = c0; c <= c1; c++) { sh.st(r0, c).T = spec; sh.st(r1, c).B = spec; } for (let r = r0; r <= r1; r++) { sh.st(r, c0).L = spec; sh.st(r, c1).R = spec; } };
      sh.grid = (r0, c0, r1, c1, spec = 'thin@#000000') => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const s = sh.st(r, c); s.L = s.R = s.T = s.B = spec; } };
      sh.h = (r, pt) => { sh.heights[r] = Math.max(sh.heights[r] || 0, pt); };
      sh.hSet = (r, pt) => { sh.heights[r] = pt; };
      sh.img = (src, xmm, ymm, wmm, hmm) => { if (src) sh.imgs.push({ src, x: xmm, y: ymm, w: wmm, h: hmm }); };
      sheets.push(sh); return sh;
    },
    async blob() {
      if (!window.JSZip) await loadScript('vendor/jszip.min.js');
      const z = new JSZip(), media = [];
      sheets.forEach((s, i) => s.imgs.forEach(im => { const m = String(im.src).match(/^data:image\/(png|jpe?g);base64,(.*)$/i); if (!m) return; im.ext = m[1].toLowerCase().replace('jpg', 'jpeg'); im.n = media.length + 1; im.file = `image${im.n}.${im.ext === 'jpeg' ? 'jpeg' : 'png'}`; media.push(im); z.file('xl/media/' + im.file, m[2], { base64: true }); }));
      const drawn = sheets.map(s => s.imgs.some(im => im.file));
      z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>${drawn[i] ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : ''}`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
      z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
      z.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>Kh International</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`);
      const dn = sheets.map((s, i) => s.printCols ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${s.name.replace(/'/g, "''")}'!$A$1:$${xlCol(s.printCols - 1)}$${Math.max(1, s.rows.length)}</definedName>` : '').join('');
      z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${xlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${dn ? `<definedNames>${dn}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
      z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
      sheets.forEach((s, i) => {
        const nc = Math.max(1, s.widths.length, ...s.rows.map(r => (r || []).length)), nR = Math.max(s.rows.length, ...Object.keys(s.heights).map(k => +k + 1));
        const rows = Array.from({ length: nR }, (_, r) => s.rows[r]).map((row, r) => {
          const cells = (row || []).map((c, k) => {
            if (!c) return ''; const ref = xlRef(r, k), v = c.v, sx = style(c.st || {});
            if (v == null || v === '') return `<c r="${ref}" s="${sx}"/>`;
            if (typeof v === 'object' && v.rich) { const st = c.st || {}; return `<c r="${ref}" s="${sx}" t="inlineStr"><is>${v.rich.map(run => `<r><rPr>${run.b ? '<b/>' : ''}<sz val="${st.sz || 10}"/><color rgb="${xlArgb(st.c) || 'FF000000'}"/><rFont val="${xlEsc(st.fn || 'Arial')}"/></rPr><t xml:space="preserve">${xlEsc(run.t)}</t></r>`).join('')}</is></c>`; }
            if (typeof v === 'object' && v.f) return `<c r="${ref}" s="${sx}"><f>${xlEsc(v.f)}</f>${typeof v.v === 'number' && isFinite(v.v) ? `<v>${v.v}</v>` : ''}</c>`;
            if (typeof v === 'number') return isFinite(v) ? `<c r="${ref}" s="${sx}"><v>${v}</v></c>` : `<c r="${ref}" s="${sx}"/>`;
            return `<c r="${ref}" s="${sx}" t="inlineStr"><is><t xml:space="preserve">${xlEsc(v)}</t></is></c>`;
          }).join('');
          const ht = s.heights[r]; return `<row r="${r + 1}"${ht ? ` ht="${Math.round(ht * 100) / 100}" customHeight="1"` : ''}>${cells}</row>`;
        }).join('');
        const cols = s.widths.length ? `<cols>${s.widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${Math.round(w * 1000) / 1000}" customWidth="1"/>`).join('')}</cols>` : '';
        const foot = s.foot || s.footR ? `<headerFooter><oddFooter>${s.foot ? '&amp;L&amp;8' + xlEsc(s.foot) : ''}${s.footR !== '' ? '&amp;R&amp;8' + (s.footR ? xlEsc(s.footR) : '&amp;P / &amp;N') : ''}</oddFooter></headerFooter>` : '';
        const M = s.margins;
        z.file(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${xlRef(Math.max(0, nR - 1), nc - 1)}"/><sheetViews><sheetView workbookViewId="0" showGridLines="${s.grid ? 1 : 0}"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${rows}</sheetData>${s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}${s.center ? '<printOptions horizontalCentered="1"/>' : ''}<pageMargins left="${M.l}" right="${M.r}" top="${M.t}" bottom="${M.b}" header="0.2" footer="0.2"/><pageSetup paperSize="${s.paper}" orientation="${s.land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>${foot}${drawn[i] ? '<drawing r:id="rId1"/>' : ''}</worksheet>`);
        if (drawn[i]) {
          const E = mm => Math.round(mm * 36000), ims = s.imgs.filter(im => im.file);
          z.file(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`);
          z.file(`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ims.map((im, k) => `<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${im.file}"/>`).join('')}</Relationships>`);
          z.file(`xl/drawings/drawing${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${ims.map((im, k) => `<xdr:absoluteAnchor><xdr:pos x="${E(im.x)}" y="${E(im.y)}"/><xdr:ext cx="${E(im.w)}" cy="${E(im.h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${k + 2}" name="Picture ${k + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${k + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="${E(im.x)}" y="${E(im.y)}"/><a:ext cx="${E(im.w)}" cy="${E(im.h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:absoluteAnchor>`).join('')}</xdr:wsDr>`);
        }
      });
      z.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((f, k) => `<numFmt numFmtId="${164 + k}" formatCode="${xlEsc(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
      return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
    },
    async save(name) { const b = await book.blob(); saveFile(safeName(tr(String(name || 'Kh_International').replace(/_/g, ' '))) + '.xlsx', b, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
  };
  return book;
}
const xlT = s => { try { return trDoc(String(s ?? '')); } catch (e) { return String(s ?? ''); } };
const xlLines = (s, wch) => String(s ?? '').split('\n').reduce((a, p) => a + Math.max(1, Math.ceil(p.length / Math.max(4, wch * 1.15))), 0);
const xlISO = d => { const t = new Date(String(d || '') + 'T00:00:00Z'); return isNaN(t) ? null : t.getTime() / 864e5 + 25569; };
/* a picture (data URL) with its aspect, for logo / stamp / photos */
const xlPic = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => { let u = src; if (!/^data:image\/(png|jpe?g)/i.test(src)) { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); u = c.toDataURL('image/png'); } res({ src: u, k: im.naturalWidth / im.naturalHeight }); }; im.onerror = () => res(null); im.src = src; });

/* ---------- a sheet laid out on the PDF's own millimetre grid ----------
   X: column edges (mm, page coordinates), rows are added with their height in mm; put(x1, x2, …) finds the columns. */
function xlForm(B, name, { X, W, H, top = 8, paper = 9, foot = '' }) {
  const xs = [...new Set(X.map(v => Math.round(v * 10) / 10))].sort((a, b) => a - b), L0 = xs[0], R0 = xs[xs.length - 1];
  const sh = B.sheet(name, { widths: xs.slice(1).map((v, i) => XL_MM_W(v - xs[i])), paper, foot, footR: '', center: false, printCols: xs.length - 1, margins: { l: +(L0 / 25.4).toFixed(3), r: +((W - R0) / 25.4).toFixed(3), t: +(top / 25.4).toFixed(3), b: 0.4 } });
  const ci = mm => { const v = Math.round(mm * 10) / 10; let k = xs.indexOf(v); if (k < 0) k = xs.reduce((b, x, j) => Math.abs(x - v) < Math.abs(xs[b] - v) ? j : b, 0); return k; };
  const F = { sh, xs, L0, R0, y: top, r: 0, rowY: [], ci,
    row(hmm) { const r = F.r++; F.rowY[r] = F.y; sh.hSet(r, XL_MM_PT(hmm)); F.y += hmm; return r; },
    gap(hmm) { if (hmm > 0.05) F.row(hmm); },
    to(ymm) { F.gap(ymm - F.y); },
    put(r, x1, x2, v, st = {}, rspan = 1) { const c1 = ci(x1), c2 = ci(x2); sh.set(r, c1, v, st, Math.max(1, c2 - c1), rspan); return c1; },
    col: x => ci(x), frame(r0, x1, r1, x2, spec) { sh.frame(r0, ci(x1), r1, ci(x2) - 1, spec); },
    img(pic, xmm, ymm, hmm, wmm) { if (!pic) return; const w = wmm || hmm * pic.k; sh.img(pic.src, xmm - L0, ymm - top, w, hmm); }
  };
  return F;
}
/* ---------- kdoc → sheet: the drawing calls are recorded (kdoc wraps them) and replayed as rows ---------- */
async function docXlsxBook(D, name) {
  const L = D.xlog || [], opt = D.xopt || {}, mm2w = mm => Math.max(5, mm / 1.95);
  const tabs = L.filter(o => o.k === 'table'), widest = tabs.reduce((b, t) => t.cols.length > (b ? b.cols.length : 0) ? t : b, null);
  const tw = t => { const W = t.o.w || D.W, sum = t.cols.reduce((a, c) => a + (c.w || 0), 0), free = t.cols.filter(c => !c.w).length, fw = free ? Math.max(10, (W - sum) / free) : 0, ws = t.cols.map(c => c.w || fw), sc = W / ws.reduce((a, b) => a + b, 0); return ws.map(w => w * sc); };
  let widths = widest && widest.cols.length >= 4 ? tw(widest).map(mm2w) : [D.W * .22, D.W * .28, D.W * .22, D.W * .28].map(mm2w);
  const N = widths.length, tot = widths.reduce((a, b) => a + b, 0), wOf = (c, n) => widths.slice(c, c + n).reduce((a, b) => a + b, 0);
  const B = xlBook(), sh = B.sheet(name || opt.title || 'Kh International', { widths, land: D.land, foot: D.foot, footR: opt.code || undefined, printCols: N });
  let r = 0; const full = (v, st, h) => { sh.set(r, 0, v, Object.assign({ wrap: 1, va: 'top' }, st), N); sh.h(r, h || 13.5 * xlLines(v, tot) + 2); r++; };
  // header: company · title · sub
  { const hc = Math.max(1, Math.floor(N / 2)), ST = (() => { try { return docStyle((DOC_KINDS.find(d => d.title && d.title === opt.title) || {}).k || opt.kind || ''); } catch (e) { return {}; } })(), pic = ST.logo === 'none' ? null : await xlPic(logoSrc()), lh = Math.min(12.5, 10 * (() => { try { return docLogoK(''); } catch (e) { return 1; } })());
    if (pic) sh.img(pic.src, 0, 1, lh * pic.k, lh); else sh.set(r, 0, 'Kh International', { b: 1, sz: 14, c: XL_ACC }, hc); sh.h(r, XL_MM_PT(lh + 2)); sh.set(r, hc, xlT(opt.title || ''), { b: 1, sz: 13, a: 'r', wrap: 1, va: 'bottom' }, N - hc); sh.h(r, 13 * xlLines(xlT(opt.title || ''), wOf(hc, N - hc) * 0.85) + 10); r++; }
  if (opt.sub) { sh.set(r, 0, xlT(opt.sub), { c: XL_MUTE, sz: 9, a: 'r' }, N); r++; }
  for (let k = 0; k < N; k++) sh.set(r, k, '', { bb: 2, bbc: XL_ACC }); sh.h(r, 6); r++; r++;
  const cell = (rr, c, v, st, span) => { const n = xlNum(v); if (n && !st.txt) sh.set(rr, c, n.n, Object.assign({}, st, { f: n.f, a: st.a || 'r' }), span); else sh.set(rr, c, xlT(v), st, span); };
  L.forEach(o => {
    if (o.k === 'h2') { sh.set(r, 0, xlT(o.t), { b: 1, sz: 11.5, bb: 1, bbc: XL_ACC }, o.right ? Math.max(1, N - 2) : N); if (o.right && N > 2) sh.set(r, N - 2, xlT(o.right), { c: XL_MUTE, sz: 9, a: 'r', bb: 1, bbc: XL_ACC }, 2); sh.h(r, 19); r++; return; }
    if (o.k === 'para') { full(xlT(o.t), { b: o.o.bold ? 1 : 0, c: o.o.color && xlArgb(o.o.color) ? o.o.color : XL_INK, sz: o.o.size && o.o.size < 2.8 ? 9 : 10 }); return; }
    if (o.k === 'kv') {
      const ksOf = (c0, gs) => { let ks = 1; while (ks < gs - 1 && wOf(c0, ks) < 13) ks++; return ks; };
      let nc = N >= 2 * o.ncol ? o.ncol : 1; if (nc > 1) { const g0 = Math.floor(N / nc); for (let j = 0; j < nc; j++) { const c0 = j * g0, gs = j === nc - 1 ? N - c0 : g0, ks = ksOf(c0, gs); if (wOf(c0 + ks, gs - ks) < 16) { nc = 1; break; } } } const g = Math.floor(N / nc);
      for (let i = 0; i < o.pairs.length; i += nc) { let mh = 15;
        for (let j = 0; j < nc && i + j < o.pairs.length; j++) { const [k, v] = o.pairs[i + j], c0 = j * g, gs = j === nc - 1 ? N - c0 : g, ks = ksOf(c0, gs);
          sh.set(r, c0, xlT(k), { b: 1, fill: '#f3f5f8', bd: 1, sz: 9, wrap: 1 }, ks); cell(r, c0 + ks, v, { bd: 1, wrap: 1, a: 'l', txt: 1 }, gs - ks); mh = Math.max(mh, 13.5 * xlLines(xlT(v), wOf(c0 + ks, gs - ks)) + 2, 13 * xlLines(xlT(k), wOf(c0, ks)) + 2); }
        sh.h(r, mh); r++; }
      r++; return;
    }
    if (o.k === 'table') {
      const k = o.cols.length, mw = tw(o), mt = mw.reduce((a, b) => a + b, 0), gc = [0]; widths.forEach(w => gc.push(gc[gc.length - 1] + w / tot));
      const st0 = [0]; { let acc = 0; for (let j = 0; j < k - 1; j++) { acc += mw[j] / mt; let best = 1, bd = 9; for (let g = 1; g < N; g++) { const d = Math.abs(gc[g] - acc); if (d < bd) { bd = d; best = g; } } st0.push(Math.min(N - (k - 1 - j), Math.max(st0[j] + 1, best))); } } st0.push(N);
      const at = j => st0[j], spanOf = j => st0[j + 1] - st0[j], hf = o.o.headFill || '#2b2f33', hc = o.o.headColor || '#ffffff';
      let hh = 15; o.cols.forEach((c, j) => { sh.set(r, at(j), xlT(c.t).replace(/\n/g, ' '), { b: 1, fill: hf, c: hc, bd: 1, wrap: 1, a: c.a === 'r' ? 'r' : c.a === 'c' ? 'c' : 'l', sz: 9 }, spanOf(j)); hh = Math.max(hh, 12.5 * xlLines(xlT(c.t), wOf(at(j), spanOf(j))) + 3); }); sh.h(r, hh); r++;
      o.rows.forEach((row, ri) => {
        const cells = Array.isArray(row) ? row : row.cells || [], bold = !Array.isArray(row) && row.bold, fill = (!Array.isArray(row) && row.fill) || (ri % 2 && o.o.zebra !== false ? '#f3f6fa' : null), col = (!Array.isArray(row) && row.color) || XL_INK;
        let mh = 15; o.cols.forEach((c, j) => { const v = cells[j]; cell(r, at(j), v ?? '', { b: bold ? 1 : 0, fill, c: col, bd: 1, wrap: 1, a: c.a === 'r' ? 'r' : c.a === 'c' ? 'c' : undefined }, spanOf(j)); mh = Math.max(mh, 13.5 * xlLines(xlT(v), wOf(at(j), spanOf(j))) + 2); });
        sh.h(r, mh); r++;
      });
      r++; return;
    }
    if (o.k === 'totals') {
      const lc = Math.max(0, N - 3); o.lines.forEach(([k, v, b, f, tc]) => { sh.set(r, lc, xlT(k), { b: b ? 1 : 0, fill: f || (b ? '#fdf1e8' : null), c: tc || XL_INK, bd: 1 }, N - 1 - lc); cell(r, N - 1, v, { b: b ? 1 : 0, fill: f || (b ? '#fdf1e8' : null), c: tc || XL_INK, bd: 1, a: 'r' }); sh.h(r, 17); r++; });
      r++; return;
    }
    if (o.k === 'sigs') {
      const n = o.labels.length, g = Math.max(1, Math.floor(N / n)); r++;
      o.labels.forEach((t, i) => { const c0 = i * g, span = i === n - 1 ? N - c0 : g; sh.set(r, c0, xlT(t), { b: 1, wrap: 1, va: 'top' }, span); sh.h(r, 13 * xlLines(xlT(t), wOf(c0, span)) + 2); if (o.names && o.names[i]) sh.set(r + 1, c0, xlT(o.names[i]), {}, span); sh.set(r + 2, c0, '', { bb: 1 }, span); sh.set(r + 3, c0, 'нэр, гарын үсэг / огноо', { c: XL_MUTE, sz: 8 }, span); });
      sh.h(r + 2, 26); r += 5; return;
    }
    if (o.k === 'box') { sh.set(r, 0, xlT(o.title), { b: 1, c: XL_ACC, fill: '#fafbfc' }, N); r++; o.lines.forEach(l => full(xlT(l), { c: '#4f5b68', fill: '#fafbfc' })); r++; return; }
  });
  r++; sh.set(r, 0, xlT(D.foot), { c: XL_MUTE, sz: 8, i: 1 }, N);
  return B;
}
async function docXlsx(D, name) { if (!D || !D.xlog) { toast('Энэ баримтыг Excel болгох боломжгүй'); return; } await (await docXlsxBook(D, name)).save(name); toast('Excel файл хадгалагдлаа'); }

/* ---------- customer quotation — same grid as quoteFormImgs (Letter, Times New Roman) ---------- */
async function quoteXlsx(job) {
  try { await logoImg(); } catch (e) { }
  const q = job.quote, f = qfDefaults(job), MN = f.lang === 'mn', C = MN ? Object.assign({}, company(), CO_MN) : company(), Lb = t => MN ? (QF_MN[t] || t) : t, ST = docStyle('quote');
  window.__noTr = MN; let lines, subs = []; try { lines = qfLines(job); if (!lines.some(l => l.sub)) subs = qfSubRows(job); } finally { window.__noTr = false; }
  const W = 215.9, L0 = 23.9, R0 = 198.0, qd = MN ? 163.5 : 157.1, FN = 'Times New Roman', PT = XL_S_PT, BLK = 'thin@#000000', FILL = QFS.fill;
  const B = xlBook(), F = xlForm(B, MN ? 'Үнийн санал' : 'Quotation', { X: [L0, 29.8, 55.7, 128.9, 137.3, 143.7, 157.1, qd, 176.4, R0], W, H: 279.4, top: 8, paper: 1 }), sh = F.sh;
  const t = (o = {}) => Object.assign({ fn: FN, sz: PT(o.s || 2.55), c: '#000000' }, o, { s: undefined });
  // header: logo + tagline left, company block right, purple rule
  const pic = await xlPic(logoSrc()), lh = Math.min(19, 15.4 * docLogoK('quote')), Rlogo = ST.logo === 'right', ta = Rlogo ? 'l' : 'r';
  F.to(27.8); const rN = F.row(4.05), rA = [F.row(4.05), F.row(4.05), F.row(4.05)]; F.to(46.1);
  const hx = Rlogo ? [L0, 29.8] : [176.4, R0];
  F.put(rN, hx[0], hx[1], C.name, t({ b: 1, s: 3.25, a: ta }));
  [C.a1, C.a2, C.a3].forEach((a, i) => F.put(rA[i], hx[0], hx[1], a || '', t({ s: 2.55, a: ta })));
  if (ST.logo !== 'none') { if (pic) F.img(pic, Rlogo ? R0 - lh * pic.k : 25.0, 39.2 - lh, lh); F.put(rA[2], Rlogo ? 176.4 : 29.8, Rlogo ? R0 : 55.7, C.tag || '', t({ b: 1, s: 2.75, c: QFS.blue, a: Rlogo ? 'r' : 'l' })); }
  const rule = F.row(0.35); for (let c = 0; c < F.xs.length - 1; c++) sh.st(rule, c).fill = QFS.purple;
  F.to(52.5);
  // customer box + QUOTATION box
  const rH = F.row(5.5), rr = [0, 1, 2, 3, 4].map(i => F.row(i < 4 ? 4.08 : 78.6 - 58.0 - 4 * 4.08));
  F.put(rH, L0, 55.7, Lb("Customer's name"), t({ b: 1, a: 'c', fill: FILL })); F.put(rH, 55.7, 128.9, job.customer || '', t({ b: 1, s: 2.6, fill: FILL, ind: 1 }));
  const CR = [[Lb('RFQ name'), f.rfqName, 1], [Lb('RFQ number'), f.rfqNo], [Lb('Name/Position'), f.person], ['Email', f.email, 0, 1], [Lb('Phone number'), f.phone, 0, 1]];
  CR.forEach(([k, v, b, u], i) => { F.put(rr[i], L0, 55.7, k, t({ s: 2.5, a: 'r', ind: 1 })); F.put(rr[i], 55.7, 128.9, v || '', t({ b: b ? 1 : 0, s: b ? 2.6 : 2.5, ind: 1, c: u && v ? QFS.link : '#000000', u: u && v ? 1 : 0 })); });
  F.frame(rH, L0, rr[4], 55.7, BLK); F.frame(rH, 55.7, rr[4], 128.9, BLK); F.frame(rH, L0, rH, 128.9, BLK);
  F.put(rH, 137.3, R0, Lb('QUOTATION'), t({ b: 1, s: 2.6, a: 'c', fill: FILL }));
  const dv = xlISO(q.date || today()), DF = 'd-mmm-yy';
  const QR = [[Lb('Date'), dv ?? fmtD(q.date || today()), DF], [Lb('Valid Until'), dv != null ? { f: `${xlRef(rr[0], F.col(qd))}+${+q.valid || 0}`, v: dv + (+q.valid || 0) } : fmtD(q.date ? addDays(q.date, +q.valid || 0) : ''), DF], [Lb('Quote #'), q.no || job.no || ''], [Lb('Customer ID'), f.custId || ''], [Lb('Lead time'), f.lead || q.delivery || '']];
  QR.forEach(([k, v, nf], i) => { F.put(rr[i], 137.3, qd, k, t({ s: MN ? 2.35 : 2.5, a: 'r', ind: 1, shrink: 1 })); F.put(rr[i], qd, R0, v, t({ s: 2.5, a: 'l', ind: 1, f: nf })); });
  F.frame(rH, 137.3, rH, R0, BLK); F.frame(rr[0], 137.3, rr[4], qd, BLK); F.frame(rr[0], qd, rr[4], R0, BLK); F.frame(rH, 137.3, rr[4], R0, BLK);
  F.to(82.7);
  const rAd = F.row(6.2); F.put(rAd, L0, 55.7, Lb("Customer's address:"), t({ b: 1, a: 'c', fill: FILL })); F.put(rAd, 55.7, R0, f.address || '', t({ s: 2.5, ind: 1 }));
  sh.grid(rAd, F.col(L0), rAd, F.col(55.7) - 1, BLK); F.frame(rAd, 55.7, rAd, R0, BLK);
  F.to(93.4);
  // items
  const IC = [[L0, 29.8], [29.8, 128.9], [128.9, 143.7], [143.7, 157.1], [157.1, 176.4], [176.4, R0]];
  const head = () => { const r = F.row(6.8); [['№'], [Lb('Description')], [Lb('UOM')], [Lb('QTY')], [Lb('Unit price')], [Lb('Total excluded\nVAT')]].forEach(([s], k) => { const c = F.put(r, IC[k][0], IC[k][1], s, t({ b: 1, a: 'c', fill: FILL, wrap: 1 })); F.frame(r, IC[k][0], r, IC[k][1], BLK); }); };
  head();
  const cE = F.col(143.7), cP = F.col(157.1), cT = F.col(176.4), box = r => IC.forEach(([a, b]) => F.frame(r, a, r, b, BLK)), first = F.r;
  const rowFont = 2.55 * 1.08, cpl = (128.9 - 29.8 - 3) / (rowFont * 0.5);
  lines.forEach((l, i) => {
    const ds = Math.max(1, Math.ceil(String(l.d || '').length / cpl)), rh = Math.max(4.1, ds * 3.1 + 1), r = F.row(rh), p = Math.round(l.p), qq = Math.round(l.q * 100) / 100;
    F.put(r, L0, 29.8, i + 1, t({ b: 1, a: 'c' })); F.put(r, 29.8, 128.9, l.d || '', t({ b: 1, wrap: 1, ind: 1 })); F.put(r, 128.9, 143.7, l.u || '', t({ b: 1, a: 'c' }));
    F.put(r, 143.7, 157.1, qq, t({ b: 1, a: 'c', f: '#,##0.##' })); F.put(r, 157.1, 176.4, p, t({ b: 1, a: 'r', f: '#,##0' }));
    F.put(r, 176.4, R0, { f: `ROUND(${xlRef(r, cE)}*${xlRef(r, cP)},0)`, v: Math.round(p * qq) }, t({ b: 1, a: 'r', f: '#,##0' })); box(r);
    (l.sub || []).forEach(sr => subRow(sr));
  });
  function subRow(sr) { const r = F.row(3.8); F.put(r, 29.8, 128.9, '– ' + sr.d, t({ s: 2.35, c: '#333333', ind: 3 })); F.put(r, 157.1, 176.4, Math.round(sr.p), t({ s: 2.35, c: '#333333', a: 'r', f: '#,##0' })); box(r); }
  subs.forEach(subRow);
  const last = F.r - 1;
  // notes block (left), the two right columns run on empty
  const SN = Lb('Special Note :'), note = SN + ' ' + (f.note || ''), ncpl = (157.1 - L0 - 8) / (2.3 * 1.08 * 0.5), nh = Math.max(1, Math.ceil(note.length / ncpl)) * 2.75 + 2.6;
  const inc = String(f.incl || '').split('\n').filter(Boolean), exc = String(f.excl || '').split('\n').filter(Boolean), b0 = F.r;
  const rBlank = F.row(4.1); F.frame(rBlank, L0, rBlank, 157.1, BLK);
  const rNote = F.row(nh); F.put(rNote, L0, 157.1, { rich: [{ t: SN, b: 1 }, { t: ' ' + (f.note || '') }] }, t({ s: 2.3, a: 'c', wrap: 1, fill: FILL })); F.frame(rNote, L0, rNote, 157.1, BLK);
  const lbl = s => { const r = F.row(6.2); F.put(r, L0, 157.1, s, t({ b: 1, s: 2.45, ind: 1 })); };
  const clause = arr => { let n = 0; arr.forEach(x => { const sub = /^\s*[-–•]\s*/.test(x), v = x.replace(/^\s*[-–•]\s*/, ''), sz = sub ? 2.2 : 2.3, ccpl = (157.1 - (sub ? 41 : 34.8) - 4) / (sz * 1.08 * 0.5), nl = Math.max(1, Math.ceil(v.length / ccpl)), r = F.row((nl - 1) * 3.1 + (sub ? 3.5 : 4.1));
    F.put(r, L0, 157.1, (sub ? '• ' : `${++n}. `) + v, t({ s: sz, wrap: 1, ind: sub ? 6 : 4 })); }); };
  lbl(Lb('Quote included:')); clause(inc); const rx = F.row(3.4); F.put(rx, L0, 157.1, Lb('Quote excluded:'), t({ b: 1, s: 2.45, ind: 1 })); clause(exc); F.row(1.5);
  const b1 = F.r - 1; F.frame(b0, L0, b1, 157.1, BLK); F.frame(b0, 157.1, b1, 176.4, BLK); F.frame(b0, 176.4, b1, R0, BLK);
  // terms + totals
  const terms = [[Lb('Payment Term'), f.pay], [Lb('Delivery Term'), f.delivery], [Lb('Bank account'), C.bank], [Lb('Currency'), C.currency], [Lb('Registration of Company'), C.reg]];
  const tr0 = F.r, TR = terms.map(() => F.row(4.1)), vatR = +q.vat || 0, disc = +f.discount || 0;
  const excl = lines.reduce((a, l) => a + Math.round(l.p) * Math.round(l.q * 100) / 100, 0), vat = Math.round((excl - disc) * vatR / 100);
  terms.forEach(([k, v], i) => { F.put(TR[i], L0, 55.7, k, t({ b: 1, s: 2.4, ind: 0, shrink: 1 })); F.put(TR[i], 55.7, 128.9, v || '', t({ s: 2.5, ind: 2 })); });
  const tc = F.col(157.1), V = i => xlRef(TR[i], tc);
  const tots = [[Lb('Total excluded VAT'), { f: `SUM(${xlRef(first, cT)}:${xlRef(last, cT)})`, v: excl }, '#,##0'], [Lb('Discount'), disc || 0, '#,##0;-#,##0;"-"'], [Lb('VAT rate'), vatR, '0"%"'], [Lb('VAT'), { f: `ROUND((${V(0)}-${V(1)})*${V(2)}/100,0)`, v: vat }, '#,##0'], [Lb('Total included VAT'), { f: `${V(0)}-${V(1)}+${V(3)}`, v: excl - disc + vat }, '#,##0']];
  tots.forEach(([k, v, nf], i) => { F.put(TR[i], 128.9, 157.1, k, t({ b: 1, s: 2.45, ind: 1, shrink: 1 })); F.put(TR[i], 157.1, R0, v, t({ b: 1, s: 2.5, a: 'r', f: nf })); });
  const tr1 = F.r - 1; F.frame(tr0, L0, tr1, 55.7, BLK); F.frame(tr0, 55.7, tr1, 128.9, BLK); F.frame(tr0, 128.9, tr1, 157.1, BLK); F.frame(tr0, 157.1, tr1, R0, BLK);
  const rTy = F.row(8.1); F.put(rTy, L0, R0, Lb('THANK YOU FOR YOUR COOPERATION!'), t({ b: 1, s: 3.35, a: 'c', fill: FILL })); F.frame(rTy, L0, rTy, R0, BLK);
  // photos under the quotation
  const P = (await Promise.all((f.photos || []).slice(0, 4).map(async p => ({ pic: await xlPic(p.src), cap: p.cap || '' })))).filter(p => p.pic);
  if (P.length) { F.gap(3); const rI = F.row(6.2); F.put(rI, L0, R0, MN ? 'Зураг' : 'Illustrations', t({ b: 1, s: 2.6, a: 'c', fill: FILL })); F.frame(rI, L0, rI, R0, BLK); F.gap(2.8);
    const n = P.length, cols = n > 1 ? 2 : 1, gw = (R0 - L0 - (cols - 1) * 4) / cols, ch = n === 1 ? 110 : 70;
    for (let k = 0; k < n; k += cols) { const y0 = F.y; P.slice(k, k + cols).forEach((p, j) => { const sc = Math.min(gw / p.pic.k, ch), w = sc * p.pic.k, h = sc; F.img(p.pic, L0 + j * (gw + 4) + (gw - w) / 2, y0 + (ch - h) / 2, h, w); }); F.row(ch);
      const rc = F.row(4.5); P.slice(k, k + cols).forEach((p, j) => { if (p.cap) F.put(rc, j ? (L0 + R0) / 2 : L0, j || cols === 1 ? R0 : (L0 + R0) / 2, p.cap, t({ s: 2.35, a: 'c' })); }); }
  }
  const name = `${q.no || job.no} - ${job.customer || 'Customer'} - Quotation for ${f.title || job.title || ''}`.trim();
  await B.save(name); toast('Excel файл хадгалагдлаа');
}

/* ---------- invoice — same grid as invoiceImgs (A4) ---------- */
async function invXlsx(i) {
  try { await logoImg(); } catch (e) { }
  const C = company(), ST = docStyle('invoice'), Bi = i.bill || {}, tt = invTotals(i), L = 24, R = 186, BL = '#1270c0', FN = QFS.F.includes('Times') ? 'Times New Roman' : 'Arial', PT = XL_S_PT, BLK = 'thin@#000000', G = '#f2f2f2';
  const B = xlBook(), F = xlForm(B, 'Invoice', { X: [L, 33, 37, 39, 42, 45, 54, 92, 105, 108, 124, 135, 154, 165, R], W: 210, H: 297, top: 8 }), sh = F.sh;
  const t = (o = {}) => Object.assign({ fn: FN, sz: PT(o.s || 2.9), c: '#000000' }, o, { s: undefined });
  const RL = ST.logo === 'right', pic = await xlPic(logoSrc()), lh = Math.min(18, 13 * docLogoK('invoice'));
  if (ST.logo !== 'none' && pic) F.img(pic, RL ? R - lh * pic.k : L, 30 - lh, lh);
  F.to(21.4); const rI = F.row(7.2); F.put(rI, RL ? L : 105, RL ? 92 : R, 'INVOICE', t({ b: 1, s: 6.2, c: BL, a: 'c' }));
  F.to(33.9); const rl = [F.row(4.2), F.row(4.2), F.row(4.2), F.row(4.2)];
  const A = [((C.a1 || '') + ' ' + (C.a2 || '').replace(/^\s+/, '')).trim(), C.a3 || ''].filter(Boolean);
  A.forEach((a, k) => F.put(rl[k], L, 124, a, t({}))); F.put(rl[2], L, 108, 'Contact: ' + (C.phone || ''), t({})); F.put(rl[3], L, 33, 'Mail: ', t({})); F.put(rl[3], 33, 108, C.mail || '', t({ c: QFS.link }));
  // INVOICE # / DATE bar sits on rows 3-4 (y 43.2–47.4) — the address rows above are 4.2 mm, so use rl[2] for the bar and an extra row for values
  F.put(rl[2], 124, 154, 'INVOICE #', t({ b: 1, s: 2.8, c: '#ffffff', a: 'c', fill: BL })); F.put(rl[2], 154, R, 'DATE', t({ b: 1, s: 2.8, c: '#ffffff', a: 'c', fill: BL }));
  const dv = xlISO(i.date); F.put(rl[3], 124, 154, i.no || '', t({ a: 'c' })); F.put(rl[3], 154, R, dv ?? fmtD(i.date), t({ a: 'c', f: 'd-mmm-yy' }));
  F.to(54.5); const rp = F.row(0.45); for (let c = F.col(L); c < F.col(165); c++) sh.st(rp, c).fill = QFS.purple;
  F.to(60); const rB = F.row(4.2); F.put(rB, L, 108, 'BILL TO', t({ b: 1, s: 2.8, c: '#ffffff', fill: BL, ind: 1 })); F.put(rB, 124, 154, 'CUSTOMER PO', t({ b: 1, s: 2.8, c: '#ffffff', a: 'c', fill: BL })); F.put(rB, 154, R, 'TERMS', t({ b: 1, s: 2.8, c: '#ffffff', a: 'c', fill: BL }));
  F.to(65.6); const kv0 = F.r, KX = { 'Name:': 37, 'Company Name:': 54, 'Address:': 42, 'Phone:': 39, 'Mail:': 37 }, KR = [['Name:', Bi.name], ['Company Name:', Bi.company], ['Address:', Bi.address]].map(([k, v]) => { const n = Math.max(1, Math.ceil(String(v || '').length / 52)), r = F.row(Math.max(1, n) * 3.8); F.put(r, L, KX[k], k, t({ b: 1, va: 'top' })); F.put(r, KX[k], 108, v || '', t({ wrap: 1, va: 'top' })); return r; });
  F.to(Math.max(F.y + 4, 90.1)); [['Phone:', Bi.phone], ['Mail:', Bi.mail]].forEach(([k, v]) => { const r = F.row(3.8); F.put(r, L, KX[k], k, t({ b: 1 })); F.put(r, KX[k], 108, v || '', t({})); });
  F.put(kv0, 124, 154, i.po || '', t({ s: 2.8, a: 'c', va: 'top', wrap: 1 }), 2); F.put(kv0, 154, R, i.terms || '', t({ s: 2.8, a: 'c', va: 'top', wrap: 1 }), Math.min(4, F.r - kv0));
  F.to(Math.max(F.y + 6, 108));
  const IC = [[L, 33], [33, 92], [92, 105], [105, 135], [135, R]], rh0 = F.row(5.4);
  ['No.', 'Description', 'QTY', 'EACH PRICE', 'AMOUNT'].forEach((s, k) => { F.put(rh0, IC[k][0], IC[k][1], s, t({ b: 1, s: 2.8, c: '#ffffff', fill: BL, a: k === 1 ? 'l' : 'c', ind: k === 1 ? 1 : 0 })); F.frame(rh0, IC[k][0], rh0, IC[k][1], BLK); });
  const cQ = F.col(92), cP = F.col(105), cA = F.col(135), i0 = F.r;
  (i.items || []).forEach((it, k) => { const n = Math.max(1, Math.ceil(String(it.d || '').length / 36)), r = F.row(Math.max(7.6, n * 3.5 + 3));
    F.put(r, L, 33, k + 1, t({ s: 2.8, a: 'c' })); F.put(r, 33, 92, it.d || '', t({ s: 2.8, a: 'c', wrap: 1 })); F.put(r, 92, 105, +it.q || 0, t({ s: 2.8, a: 'c', f: '#,##0.##' }));
    F.put(r, 105, 135, +it.p || 0, t({ s: 2.8, a: 'r', f: '#,##0;-#,##0;""' })); F.put(r, 135, R, { f: `ROUND(${xlRef(r, cQ)}*${xlRef(r, cP)},0)`, v: Math.round((+it.q || 0) * (+it.p || 0)) }, t({ s: 2.7, a: 'r', f: '#,##0' })); IC.forEach(([a, b]) => F.frame(r, a, r, b, BLK)); });
  const i1 = F.r - 1, rows = [];
  [['Total', { f: `SUM(${xlRef(i0, cA)}:${xlRef(i1, cA)})`, v: tt.sub }], ['VAT', null], ['TOTAL WITH VAT', null]].forEach(([k, v], j) => { const r = F.row(4.4); rows.push(r); F.put(r, L, 105, k, t({ b: 1, s: 2.8, a: 'c', fill: G })); F.put(r, 105, 135, '', t({ fill: G })); F.put(r, 135, R, v, t({ s: 2.8, a: 'r', fill: G, f: '#,##0' })); [[L, 105], [105, 135], [135, R]].forEach(([a, b]) => F.frame(r, a, r, b, BLK)); });
  /* VAT % sits in the empty middle cell of the VAT row (shown small, the PDF leaves it blank) so the rate can be changed */
  F.put(rows[1], 105, 135, +i.vat || 0, t({ s: 2.4, a: 'c', fill: G, f: ';;;' })); F.frame(rows[1], 105, rows[1], 135, BLK);
  sh.set(rows[1], cA, { f: `ROUND(${xlRef(rows[0], cA)}*${xlRef(rows[1], cP)}/100,0)`, v: tt.vat }, t({ s: 2.8, a: 'r', fill: G, f: '#,##0' }), F.col(R) - cA); F.frame(rows[1], 135, rows[1], R, BLK);
  sh.set(rows[2], cA, { f: `${xlRef(rows[0], cA)}+${xlRef(rows[1], cA)}`, v: tt.tot }, t({ s: 2.8, a: 'r', fill: G, f: '#,##0' }), F.col(R) - cA); F.frame(rows[2], 135, rows[2], R, BLK);
  const rc = F.row(4.4); F.put(rc, L, 45, 'COMMENT:', t({ b: 1, s: 2.8, a: 'c', fill: G })); F.put(rc, 45, R, i.comment || '', t({ s: 2.7, ind: 1 })); F.frame(rc, L, rc, 45, BLK); F.frame(rc, 45, rc, R, BLK);
  // bank
  const yB = F.y + 14 - 2; F.to(yB); const bk = String(C.bank || '').split(/\s+/);
  const r1 = F.row(4), r2 = F.row(7), r3 = F.row(4), r4 = F.row(4);
  F.put(r1, L, 108, 'Bank: ' + (bk[0] || ''), t({})); F.put(r2, L, 108, 'Account:' + bk.slice(1).join(' '), t({ va: 'top' })); F.put(r3, L, 108, 'Name: ' + (C.name || ''), t({})); F.put(r4, L, 108, 'Register: ' + (C.reg || ''), t({}));
  F.gap(8); const yInv = F.y + 2; const rv = F.row(4); F.put(rv, 33, 165, 'Invoiced by ….............................................', t({ a: 'c' }));
  if (i.stamp !== false && C.stamp) { const sp = stampPos(i), st = await xlPic(C.stamp); if (st) { const h = sp.h, w = h * st.k; F.img(st, 105 + sp.dx - w / 2, yInv + sp.dy - h / 2, h, w); } }
  F.gap(18);
  await B.save(`${i.no || 'INV'} - ${Bi.company || 'Customer'} - Invoice`); toast('Excel файл хадгалагдлаа');
}

/* ---------- delivery docket — same grid as docketImgs (A4) ---------- */
async function dockXlsx(job) {
  try { await logoImg(); } catch (e) { }
  const D = dockDefaults(job), C = company(), ST = docStyle('docket'), L0 = 18, R0 = 192, FN = 'Times New Roman', PT = XL_S_PT, BLK = 'thin@#000000', LG = 'thin@#c9d1dc';
  const B = xlBook(), F = xlForm(B, 'Delivery Docket', { X: [L0, 21, 30, 42, 49, 95, 113, 117, 118, 132, 139, 141, 152, 172, R0], W: 210, H: 297, top: 8 }), sh = F.sh;
  const t = (o = {}) => Object.assign({ fn: FN, sz: PT(o.s || 3.1), c: '#000000' }, o, { s: undefined });
  const R = ST.logo === 'right', ta = R ? 'l' : 'r', pic = await xlPic(logoSrc()), lh = Math.min(23, 19 * docLogoK('docket'));
  if (ST.logo !== 'none' && pic) F.img(pic, R ? R0 - lh * pic.k : L0, 31 - lh, lh);
  F.to(12.8); const rN = F.row(4.4), rl = [0, 1, 2, 3].map(() => F.row(4.4)); F.to(33.3); const rTag = F.row(4.4);
  F.put(rN, R ? L0 : 113, R ? 113 : R0, C.name, t({ b: 1, s: 4.1, a: ta }));
  [((C.a1 || '') + ' ' + (C.a2 || '')).trim(), C.a3, C.phone, C.mail].filter(Boolean).forEach((a, k) => F.put(rl[k], R ? L0 : 49, R ? 113 : R0, a, t({ s: 2.95, a: ta, c: a === C.mail ? QFS.link : '#000000' })));
  if (ST.logo !== 'none') F.put(rTag, R ? 117 : L0, R ? R0 : 113, C.tag || '', t({ b: 1, s: 3.0, c: QFS.blue, a: R ? 'r' : 'l', ind: 1 }));
  F.to(41.2); const rp = F.row(0.7); for (let c = 0; c < F.xs.length - 1; c++) sh.st(rp, c).fill = QFS.purple;
  F.to(48.3); const rT = F.row(5.4); F.put(rT, 113, R0, 'DELIVERY DOCKET', t({ b: 1, s: 4.6, a: 'r' }));
  F.to(55.3); const rD = F.row(4.4); F.put(rD, 113, R0, 'DOCKET NO: ' + (D.no || ''), t({ b: 1, s: 3.6, a: 'r' }));
  // info block
  F.to(64); const DL = 'd mmm yyyy', dt = v => { const n = xlISO(v); return n ?? fmtDL(v); };
  const LL = [['DATE:', dt(D.date), 1], ['Delivery to:', D.to], ['Customer PO#:', D.po || 'N/A'], ['Order Date:', dt(D.orderDate), 1], ['Delivery Date:', dt(D.delDate), 1]];
  const RR = [['Supplied by:', D.supplied], ['Phone No:', D.phone], ['Contact:', D.contact], ['Address:', D.address]].filter(r => r[1]);
  const RW = []; RR.forEach(([k, v]) => { const s = xlT(v), two = s.length > 30; RW.push([k, s, two]); });
  const units = RW.reduce((a, r) => a + (r[2] ? 2 : 1), 0), n = Math.max(LL.length, units), RP = 6.6;
  const r0 = F.row(1.7), IR = []; for (let k = 0; k < n; k++) IR.push(F.row(RP)); const rEnd = F.row(1.7);
  for (let r = r0; r <= rEnd; r++) for (let c = 0; c < F.xs.length - 1; c++) sh.st(r, c).fill = '#f6f8fb';
  LL.forEach(([k, v, d], j) => { F.put(IR[j], 21, 49, k, t({ b: 1, s: 3.15, fill: '#f6f8fb' })); F.put(IR[j], 49, 113, v || '—', t({ s: 3.15, fill: '#f6f8fb', f: d && typeof v === 'number' ? DL : undefined, a: 'l' })); });
  { let u = 0; RW.forEach(([k, s, two]) => { F.put(IR[u], 117, 139, k, t({ b: 1, s: 3.15, fill: '#f6f8fb', va: two ? 'top' : 'center' })); F.put(IR[u], 139, R0, s, t({ s: 3.15, fill: '#f6f8fb', wrap: two ? 1 : 0, va: two ? 'top' : 'center' }), two ? 2 : 1); u += two ? 2 : 1; }); }
  F.frame(r0, L0, rEnd, R0, LG); for (let r = r0 + 1; r < rEnd; r++) sh.st(r, F.col(113) - 1).R = LG;
  F.gap(7);
  // items
  const h1 = F.row(7), h2 = F.row(6.5);
  [[L0, 30], [30, 132], [132, R0]].forEach(([a, b]) => { for (const r of [h1, h2]) for (let c = F.col(a); c < F.col(b); c++) sh.st(r, c).fill = QFS.fill; });
  F.put(h1, L0, 30, '№', t({ b: 1, s: 3.3, a: 'c', fill: QFS.fill }), 2); F.put(h1, 30, 132, 'Description', t({ b: 1, s: 3.3, a: 'c', fill: QFS.fill }), 2); F.put(h1, 132, R0, 'Quantity', t({ b: 1, s: 3.3, a: 'c', fill: QFS.fill }));
  ['Ordered', 'Shipped', 'Backorder'].forEach((s, k) => F.put(h2, [132, 152, 172][k], [152, 172, R0][k], s, t({ b: 1, s: 3.0, a: 'c', fill: QFS.fill })));
  F.frame(h1, L0, h2, 30, BLK); F.frame(h1, 30, h2, 132, BLK); F.frame(h1, 132, h1, R0, BLK); [[132, 152], [152, 172], [172, R0]].forEach(([a, b]) => F.frame(h2, a, h2, b, BLK));
  const items = (D.items || []).filter(r => r.desc || +r.ordered), cO = F.col(132), cS = F.col(152);
  items.forEach((it, k) => { const s = xlT(it.desc || ''), nl = Math.max(1, Math.ceil(s.length / 58)), r = F.row(Math.max(7, nl * 4 + 3));
    F.put(r, L0, 30, k + 1, t({ s: 3.2, a: 'c' })); F.put(r, 30, 132, s, t({ s: 3.1, wrap: 1, ind: 1, a: 'l' }));
    F.put(r, 132, 152, Math.round((+it.ordered || 0) * 100) / 100, t({ s: 3.2, a: 'c', f: '0.##' })); F.put(r, 152, 172, Math.round((+it.shipped || 0) * 100) / 100, t({ s: 3.2, a: 'c', f: '0.##' }));
    F.put(r, 172, R0, { f: `MAX(0,ROUND(${xlRef(r, cO)}-${xlRef(r, cS)},2))`, v: dockBack(it) }, t({ s: 3.2, a: 'c', f: '0.##' }));
    [[L0, 30], [30, 132], [132, 152], [152, 172], [172, R0]].forEach(([a, b]) => F.frame(r, a, r, b, BLK)); });
  F.gap(3); if (D.note) { const r = F.row(4); F.put(r, L0, R0, 'Note: ' + D.note, t({ s: 2.9 })); }
  // photos
  const ph = (await Promise.all((D.photos || []).slice(0, 4).map(xlPic))).filter(Boolean), sigY = 297 - 22;
  if (ph.length) { const avail = Math.max(40, sigY - 14 - F.y), nn = ph.length, cols = nn > 1 ? 2 : 1, rows = Math.ceil(nn / cols), gw = (R0 - L0 - (cols - 1) * 6) / cols, gh = (avail - (rows - 1) * 6) / rows;
    for (let k = 0; k < nn; k += cols) { const y0 = F.y; let mh = 0; ph.slice(k, k + cols).forEach((p, j) => { const s = Math.min(gw / p.k, gh), w = s * p.k; mh = Math.max(mh, s); F.img(p, L0 + j * (gw + 6) + (gw - w) / 2, y0, s, w); }); F.row(mh + 6); } }
  // signatures at the foot of the page (or after the content)
  F.to(Math.max(F.y + 6, sigY - 2.2)); const rs = F.row(4.4), rn = F.row(4.4);
  F.put(rs, L0, 42, 'Delivered sign:', t({ b: 1, s: 3.3 })); F.put(rs, 42, 95, '', { B: 'thin@#000000' }); F.put(rs, 118, 141, 'Received sign:', t({ b: 1, s: 3.3 })); F.put(rs, 141, R0, '', { B: 'thin@#000000' });
  if (D.delivered) F.put(rn, 42, 95, D.delivered, t({ s: 2.8, c: '#444444' })); if (D.received) F.put(rn, 141, R0, D.received, t({ s: 2.8, c: '#444444' }));
  await B.save(`DD${D.no} - ${D.to || 'Customer'} - Delivery Docket`); toast('Excel файл хадгалагдлаа');
}
/* ---------- wiring ---------- */
/* 1) docOut understands mode 'xlsx' (and an Excel click on any PDF button family below) */
{ const _docOut = docOut;
  docOut = async function (mode, build, name) {
    if (window.__xlNext) { window.__xlNext = 0; mode = 'xlsx'; }
    if (mode !== 'xlsx') return _docOut(mode, build, name);
    try { const D = await build(); if (D) await docXlsx(D, name || 'Kh_International'); } catch (e) { console.error(e); toast('Алдаа: ' + e.message); }
  };
  const _jdo = jobDocOut; jobDocOut = function (job, id, mode) { if (window.__xlNext) { window.__xlNext = 0; mode = 'xlsx'; } if (mode === 'xlsx') { const en = ['quote', 'cost'].includes(id) && qDocLang() === 'en'; window.__docEn = en; const B = { scope: [scopeDoc, 'Хамрах_хүрээ_хуваарь'], quote: [quoteDoc, en ? 'Quotation breakdown' : 'Үнийн_санал_задаргаа'], cost: [costDoc, en ? 'Internal costing' : 'Зардлын_тооцоо'], prog: [progDoc, 'Явцын_тайлан'], acc: [accDoc, 'Хүлээн_авалтын_акт'] }[id]; if (!B) return; return docOut('xlsx', () => B[0](job), `${job.no}_${B[1]}`).finally(() => { window.__docEn = false; }); } return _jdo(job, id, mode); };
  const _qfo = quoteFormOut; quoteFormOut = function (job, mode) { if (window.__xlNext) { window.__xlNext = 0; mode = 'xlsx'; } if (mode === 'xlsx') return quoteXlsx(job).catch(e => { console.error(e); toast('Алдаа: ' + e.message); }); if (mode === 'print') window.__pvXl = () => quoteXlsx(job); return _qfo(job, mode); };
  const _ivo = invOut; invOut = function (i, mode) { if (window.__xlNext) { window.__xlNext = 0; mode = 'xlsx'; } if (mode === 'xlsx') return invXlsx(i).catch(e => { console.error(e); toast('Алдаа: ' + e.message); }); if (mode === 'print') window.__pvXl = () => invXlsx(i); return _ivo(i, mode); };
  const _dko = dockOut; dockOut = function (job, what, mode) { if (window.__xlNext) { window.__xlNext = 0; mode = what === 'tag' ? 'pdf' : 'xlsx'; } if (mode === 'xlsx') return dockXlsx(job).catch(e => { console.error(e); toast('Алдаа: ' + e.message); }); if (mode === 'print' && what !== 'tag') window.__pvXl = () => dockXlsx(job); return _dko(job, what, mode); };
  /* the print preview gets an «Excel» button when the open document can be made into one */
  const _docPrint = docPrint; docPrint = function (D, name) { window.__pvXl = D && D.xlog ? () => docXlsx(D, name) : null; return _docPrint(D, name); };
  const _pi = printImgs; printImgs = function (imgs, land, fmt, name, ...rest) {
    const xl = window.__pvXl; window.__pvXl = null; const out = _pi(imgs, land, fmt, name, ...rest), m = document.getElementById('pvModal');
    if (m && xl) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = '⊞ Excel'; b.title = 'Excel (.xlsx) болгож хадгалах'; b.addEventListener('click', e => { e.stopPropagation(); xl(); }); const pdf = m.querySelector('[data-pv="pdf"]'); if (pdf) pdf.after(b); }
    return out;
  };
}
/* 2) an «Excel» button next to every PDF button: it presses the PDF button with the Excel flag set */
const XL_KEYS = ['out', 'iout', 'moout', 'qlout', 'qcout', 'nlout', 'ncout', 'gout', 'tout', 'poout', 'spout', 'rpo', 'qf', 'ivo', 'dko', 'dk'];
function xlInject(root) {
  (root || document).querySelectorAll('button').forEach(b => {
    if (b.__xl || b.dataset.xlx) return; const key = b.dataset.dk === 'dock:pdf' ? 'dk' : XL_KEYS.find(k => b.dataset[k] === 'pdf'); if (!key) return;
    if (b.closest('#inspView,[data-noxl]') || (key === 'iout' && b.dataset.k)) return;   // drawn-only documents (inspection sheets) have no table to give
    b.__xl = 1; const x = document.createElement('button'); x.className = 'btn ghost xl-b'; x.dataset.xlx = '1'; x.type = 'button'; x.textContent = '⊞ Excel'; x.title = 'Excel (.xlsx) болгож хадгалах — тоонууд тоо хэлбэрээр, засаж болохоор';
    x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); window.__xlNext = 1; b.click(); setTimeout(() => { window.__xlNext = 0; }, 400); });
    const after = b.nextElementSibling && b.nextElementSibling.dataset && (b.nextElementSibling.dataset.dk === 'dock:print' || XL_KEYS.some(k => b.nextElementSibling.dataset[k] === 'print')) ? b.nextElementSibling : b; after.after(x);
  });
}
{ let t = 0; new MutationObserver(() => { if (t) return; t = requestAnimationFrame(() => { t = 0; xlInject(document.getElementById('app') || document.body); }); }).observe(document.body, { childList: true, subtree: true }); setTimeout(() => xlInject(), 500); }
