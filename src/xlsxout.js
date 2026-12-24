/* ================= Excel output (.xlsx) for every document =================
   One small OOXML writer (JSZip) with real cell styles: fills, bold, borders, number formats, merges,
   column widths, A4 fit-to-width print setup and a printed footer.
   • every kdoc document (quote breakdown, costing, scope, progress, acceptance, PO, MO, QC, NCR, reports …) is
     recorded while it is drawn and turned into a sheet — numbers become real numbers;
   • the customer quotation, the invoice and the delivery docket get their own sheets with formulas:
     the yellow cells can be changed and the totals follow. */
const XL_ACC = '#e0650f', XL_INK = '#10161c', XL_MUTE = '#6a7684', XL_IN = '#fff6d6', XL_LINE = '#c6ced7';
function xlEsc(s) { return String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
const xlCol = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xlRef = (r, c) => xlCol(c) + (r + 1);
const xlArgb = h => { if (!h || typeof h !== 'string') return null; let m = h.trim().replace('#', ''); if (m.length === 3) m = m.split('').map(c => c + c).join(''); return /^[0-9a-f]{6}$/i.test(m) ? 'FF' + m.toUpperCase() : null; };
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
/* workbook builder */
function xlBook() {
  const sheets = [], fonts = ['<font><sz val="10"/><name val="Arial"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'],
    borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], fmts = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], xfMap = new Map(), idx = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
  const style = (o = {}) => {
    const key = JSON.stringify(o); if (xfMap.has(key)) return xfMap.get(key);
    const col = xlArgb(o.c) || 'FF10161C', font = `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}${o.u ? '<u/>' : ''}<sz val="${o.sz || 10}"/><color rgb="${col}"/><name val="Arial"/></font>`;
    const fa = xlArgb(o.fill), fill = fa ? `<fill><patternFill patternType="solid"><fgColor rgb="${fa}"/><bgColor indexed="64"/></patternFill></fill>` : null;
    const L = xlArgb(XL_LINE);
    const bd = o.bd ? `<border><left style="thin"><color rgb="${L}"/></left><right style="thin"><color rgb="${L}"/></right><top style="thin"><color rgb="${L}"/></top><bottom style="thin"><color rgb="${L}"/></bottom><diagonal/></border>`
      : o.bb ? `<border><left/><right/><top/><bottom style="${o.bb === 2 ? 'medium' : 'thin'}"><color rgb="${xlArgb(o.bbc) || 'FF8A95A1'}"/></bottom><diagonal/></border>`
      : o.bt ? `<border><left/><right/><top style="thin"><color rgb="FF8A95A1"/></top><bottom/><diagonal/></border>` : null;
    let nid = 0; if (o.f) { if (o.f === 'date') nid = 14; else { let k = fmts.indexOf(o.f); if (k < 0) { fmts.push(o.f); k = fmts.length - 1; } nid = 164 + k; } }
    const fid = idx(fonts, font), flid = fill ? idx(fills, fill) : 0, bid = bd ? idx(borders, bd) : 0;
    const al = (o.a || o.va || o.wrap || o.ind) ? `<alignment${o.a ? ` horizontal="${{ l: 'left', c: 'center', r: 'right' }[o.a] || o.a}"` : ''} vertical="${o.va || 'center'}"${o.wrap ? ' wrapText="1"' : ''}${o.ind ? ` indent="${o.ind}"` : ''}/>` : '<alignment vertical="center"/>';
    xfs.push(`<xf numFmtId="${nid}" fontId="${fid}" fillId="${flid}" borderId="${bid}" xfId="0" applyFont="1"${flid ? ' applyFill="1"' : ''}${bid ? ' applyBorder="1"' : ''}${nid ? ' applyNumberFormat="1"' : ''} applyAlignment="1">${al}</xf>`);
    xfMap.set(key, xfs.length - 1); return xfs.length - 1;
  };
  const book = {
    style,
    sheet(name, o = {}) {
      const sh = { name: String(name || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sheet', rows: [], merges: [], widths: o.widths || [], land: !!o.land, foot: o.foot || '', printCols: o.printCols || 0, r: 0, heights: {} };
      /* put a value: v = string | number | {f: formula, v: cached}; st = style object; span = columns to merge */
      sh.set = (r, c, v, st = {}, span = 1, rspan = 1) => {
        const row = sh.rows[r] = sh.rows[r] || []; row[c] = { v, s: style(st) };
        for (let k = 1; k < span; k++) row[c + k] = row[c + k] || { v: null, s: style(st) };
        for (let rr = 1; rr < rspan; rr++) { const R2 = sh.rows[r + rr] = sh.rows[r + rr] || []; for (let k = 0; k < span; k++) R2[c + k] = R2[c + k] || { v: null, s: style(st) }; }
        if (span > 1 || rspan > 1) sh.merges.push(`${xlRef(r, c)}:${xlRef(r + rspan - 1, c + span - 1)}`);
      };
      sh.h = (r, pt) => { sh.heights[r] = Math.max(sh.heights[r] || 0, pt); };
      sheets.push(sh); return sh;
    },
    async blob() {
      if (!window.JSZip) await loadScript('vendor/jszip.min.js');
      const z = new JSZip();
      z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
      z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
      z.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>Kh International</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`);
      const dn = sheets.map((s, i) => s.printCols ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${s.name.replace(/'/g, "''")}'!$A$1:$${xlCol(s.printCols - 1)}$${Math.max(1, s.rows.length)}</definedName>` : '').join('');
      z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${xlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${dn ? `<definedNames>${dn}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
      z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
      sheets.forEach((s, i) => {
        const nc = Math.max(1, s.widths.length, ...s.rows.map(r => (r || []).length));
        const rows = s.rows.map((row, r) => {
          const cells = (row || []).map((c, k) => {
            if (!c) return ''; const ref = xlRef(r, k), v = c.v;
            if (v == null || v === '') return `<c r="${ref}" s="${c.s}"/>`;
            if (typeof v === 'object' && v.f) return `<c r="${ref}" s="${c.s}"><f>${xlEsc(v.f)}</f>${typeof v.v === 'number' && isFinite(v.v) ? `<v>${v.v}</v>` : ''}</c>`;
            if (typeof v === 'number') return isFinite(v) ? `<c r="${ref}" s="${c.s}"><v>${v}</v></c>` : `<c r="${ref}" s="${c.s}"/>`;
            return `<c r="${ref}" s="${c.s}" t="inlineStr"><is><t xml:space="preserve">${xlEsc(v)}</t></is></c>`;
          }).join('');
          const ht = s.heights[r]; return `<row r="${r + 1}"${ht ? ` ht="${Math.round(ht * 10) / 10}" customHeight="1"` : ''}>${cells}</row>`;
        }).join('');
        const cols = s.widths.length ? `<cols>${s.widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${Math.round(w * 100) / 100}" customWidth="1"/>`).join('')}</cols>` : '';
        const foot = `&amp;L&amp;8${xlEsc(s.foot)}&amp;R&amp;8&amp;P / &amp;N`;
        z.file(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${xlRef(Math.max(0, s.rows.length - 1), nc - 1)}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${rows}</sheetData>${s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${s.land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>${foot}</oddFooter></headerFooter></worksheet>`);
      });
      z.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((f, k) => `<numFmt numFmtId="${164 + k}" formatCode="${xlEsc(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
      return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
    },
    async save(name) { const b = await book.blob(); saveFile(safeName(tr(String(name || 'Kh_International').replace(/_/g, ' '))) + '.xlsx', b, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
  };
  return book;
}
const xlT = s => { try { return trDoc(String(s ?? '')); } catch (e) { return String(s ?? ''); } };
/* rough row height for wrapped text: chars that fit in the merged width (Excel width units ≈ characters) */
const xlLines = (s, wch) => String(s ?? '').split('\n').reduce((a, p) => a + Math.max(1, Math.ceil(p.length / Math.max(4, wch * 1.15))), 0);
const xlISO = d => { const t = new Date(String(d || '') + 'T00:00:00Z'); return isNaN(t) ? null : t.getTime() / 864e5 + 25569; };

/* ---------- kdoc → sheet: the drawing calls are recorded (kdoc wraps them) and replayed as rows ---------- */
function docXlsxBook(D, name) {
  const L = D.xlog || [], opt = D.xopt || {}, mm2w = mm => Math.max(5, mm / 1.95);
  const tabs = L.filter(o => o.k === 'table'), widest = tabs.reduce((b, t) => t.cols.length > (b ? b.cols.length : 0) ? t : b, null);
  const tw = t => { const W = t.o.w || D.W, sum = t.cols.reduce((a, c) => a + (c.w || 0), 0), free = t.cols.filter(c => !c.w).length, fw = free ? Math.max(10, (W - sum) / free) : 0, ws = t.cols.map(c => c.w || fw), sc = W / ws.reduce((a, b) => a + b, 0); return ws.map(w => w * sc); };
  let widths = widest && widest.cols.length >= 4 ? tw(widest).map(mm2w) : [D.W * .22, D.W * .28, D.W * .22, D.W * .28].map(mm2w);
  const N = widths.length, tot = widths.reduce((a, b) => a + b, 0), wOf = (c, n) => widths.slice(c, c + n).reduce((a, b) => a + b, 0);
  const B = xlBook(), sh = B.sheet(name || opt.title || 'Kh International', { widths, land: D.land, foot: D.foot, printCols: N });
  let r = 0; const full = (v, st, h) => { sh.set(r, 0, v, Object.assign({ wrap: 1, va: 'top' }, st), N); sh.h(r, h || 13.5 * xlLines(v, tot) + 2); r++; };
  // header: company · title · sub
  { const hc = Math.max(1, Math.floor(N / 2)); sh.set(r, 0, 'Kh International', { b: 1, sz: 14, c: XL_ACC }, hc); sh.set(r, hc, xlT(opt.title || ''), { b: 1, sz: 12, a: 'r', wrap: 1 }, N - hc); sh.h(r, 13 * xlLines(xlT(opt.title || ''), wOf(hc, N - hc) * 0.85) + 10); r++; }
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
async function docXlsx(D, name) { if (!D || !D.xlog) { toast('Энэ баримтыг Excel болгох боломжгүй'); return; } await docXlsxBook(D, name).save(name); toast('Excel файл хадгалагдлаа'); }

/* ---------- customer quotation (Kh International form) with formulas ---------- */
async function quoteXlsx(job) {
  const q = job.quote, f = qfDefaults(job), MN = f.lang === 'mn', C = MN ? Object.assign({}, company(), CO_MN) : company(), Lb = t => MN ? (QF_MN[t] || t) : t;
  window.__noTr = MN; let lines; try { lines = qfLines(job); } finally { window.__noTr = false; }
  const W = [5, 52, 8, 8, 15, 17], B = xlBook(), sh = B.sheet(MN ? 'Үнийн санал' : 'Quotation', { widths: W, foot: 'Kh International · ISO 9001', printCols: 6 });
  const PU = '#7030a0', BL = '#1f4e9c', HF = '#d9e1f2', IN = { fill: XL_IN, bd: 1 };
  let r = 0;
  sh.set(r, 0, C.name, { b: 1, sz: 14, c: BL }, 3); sh.set(r, 3, Lb('QUOTATION'), { b: 1, sz: 16, c: PU, a: 'r' }, 3); sh.h(r, 24); r++;
  [C.a1, C.a2, C.a3, C.phone, C.mail].filter(Boolean).forEach(a => { sh.set(r, 0, a, { sz: 9, c: '#333333' }, 3); r++; });
  sh.set(r, 0, C.tag || '', { b: 1, i: 1, sz: 9, c: BL }, 3); r++;
  for (let k = 0; k < 6; k++) sh.set(r, k, '', { bb: 2, bbc: PU }); sh.h(r, 6); r += 2;
  const sec = t => { sh.set(r, 0, t, { b: 1, fill: HF, bd: 1 }, 6); r++; };
  const kv = (k, v, st = {}) => { sh.set(r, 0, k, { b: 1, bd: 1, sz: 9, fill: '#f3f5f8' }, 2); sh.set(r, 2, v, Object.assign({ bd: 1, wrap: 1 }, IN, st), 4); sh.h(r, Math.max(15, 13.5 * xlLines(typeof v === 'string' ? v : '', 48) + 2)); r++; };
  sec(Lb("Customer's name") + ' / RFQ');
  kv(Lb("Customer's name"), job.customer || '', { b: 1 }); kv(Lb('RFQ name'), f.rfqName || ''); kv(Lb('RFQ number'), f.rfqNo || ''); kv(Lb('Name/Position'), f.person || ''); kv('Email', f.email || ''); kv(Lb('Phone number'), f.phone || ''); kv(Lb("Customer's address:").replace(/:$/, ''), f.address || '');
  r++; sec(Lb('QUOTATION'));
  const dR = r, dv = xlISO(q.date || today()); kv(Lb('Date'), dv ?? (q.date || ''), { f: 'yyyy-mm-dd', a: 'l' });
  const vR = r; kv(MN ? 'Хүчинтэй хоног' : 'Validity (days)', +q.valid || 0, { a: 'l' });
  sh.set(r, 0, Lb('Valid Until'), { b: 1, bd: 1, sz: 9, fill: '#f3f5f8' }, 2); sh.set(r, 2, { f: `IF(${xlRef(dR, 2)}="","",${xlRef(dR, 2)}+${xlRef(vR, 2)})`, v: dv != null ? dv + (+q.valid || 0) : undefined }, { bd: 1, f: 'yyyy-mm-dd', a: 'l' }, 4); r++;
  kv(Lb('Quote #'), q.no || job.no || ''); kv(Lb('Customer ID'), f.custId || ''); kv(Lb('Lead time'), f.lead || q.delivery || '');
  r++;
  // items
  const hd = ['№', Lb('Description'), Lb('UOM'), Lb('QTY'), Lb('Unit price'), Lb('Total excluded\nVAT').replace('\n', ' ')];
  hd.forEach((t, k) => sh.set(r, k, t, { b: 1, fill: HF, bd: 1, a: k === 1 ? 'l' : 'c', wrap: 1, sz: 9 })); sh.h(r, 28); r++;
  const i0 = r; let n = 0;
  const subs = lines.some(l => l.sub) ? null : qfSubRows(job);
  lines.forEach(l => {
    n++; const p = Math.round(l.p), qq = Math.round(l.q * 100) / 100;
    sh.set(r, 0, n, { bd: 1, a: 'c', b: 1 }); sh.set(r, 1, l.d, { bd: 1, b: 1, wrap: 1 }); sh.set(r, 2, l.u || '', Object.assign({ a: 'c' }, IN));
    sh.set(r, 3, qq, Object.assign({ a: 'c', f: '#,##0.##' }, IN)); sh.set(r, 4, p, Object.assign({ f: '#,##0' }, IN));
    sh.set(r, 5, { f: `ROUND(${xlRef(r, 3)}*${xlRef(r, 4)},0)`, v: Math.round(p * qq) }, { bd: 1, f: '#,##0', b: 1 }); sh.h(r, Math.max(16, 13.5 * xlLines(l.d, 52) + 3)); r++;
    (l.sub || []).forEach(sr => { sh.set(r, 0, '', { bd: 1 }); sh.set(r, 1, '– ' + sr.d, { bd: 1, c: '#444444', sz: 9, ind: 1, wrap: 1 }); sh.set(r, 2, '', { bd: 1 }); sh.set(r, 3, '', { bd: 1 }); sh.set(r, 4, Math.round(sr.p), { bd: 1, f: '#,##0', c: '#444444', sz: 9 }); sh.set(r, 5, '', { bd: 1 }); r++; });
  });
  (subs || []).forEach(sr => { sh.set(r, 0, '', { bd: 1 }); sh.set(r, 1, '– ' + sr.d, { bd: 1, c: '#444444', sz: 9, ind: 1, wrap: 1 }); sh.set(r, 2, '', { bd: 1 }); sh.set(r, 3, '', { bd: 1 }); sh.set(r, 4, Math.round(sr.p), { bd: 1, f: '#,##0', c: '#444444', sz: 9 }); sh.set(r, 5, '', { bd: 1 }); r++; });
  const i1 = r - 1, excl = lines.reduce((a, l) => a + Math.round(l.p) * Math.round(l.q * 100) / 100, 0), disc = +f.discount || 0, vatR = +q.vat || 0;
  // totals (right) + terms (left)
  const tl = (k, v, st = {}) => { sh.set(r, 3, k, { b: 1, bd: 1, fill: '#f3f5f8', sz: 9 }, 2); sh.set(r, 5, v, Object.assign({ bd: 1, f: '#,##0', b: 1 }, st)); };
  const sR = r; tl(Lb('Total excluded VAT'), { f: `SUM(${xlRef(i0, 5)}:${xlRef(i1, 5)})`, v: excl }); r++;
  const dcR = r; tl(Lb('Discount'), disc, Object.assign({}, IN, { b: 1, f: '#,##0' })); r++;
  const vrR = r; tl(Lb('VAT rate'), vatR, Object.assign({}, IN, { b: 1, f: '0"%"' })); r++;
  const vat = Math.round((excl - disc) * vatR / 100); const vR2 = r; tl(Lb('VAT'), { f: `ROUND((${xlRef(sR, 5)}-${xlRef(dcR, 5)})*${xlRef(vrR, 5)}/100,0)`, v: vat }); r++;
  tl(Lb('Total included VAT'), { f: `${xlRef(sR, 5)}-${xlRef(dcR, 5)}+${xlRef(vR2, 5)}`, v: excl - disc + vat }, { fill: '#c6efce', c: '#006100', sz: 11 }); sh.h(r, 18); r++;
  r++; [[Lb('Payment Term'), f.pay], [Lb('Delivery Term'), f.delivery], [Lb('Bank account'), C.bank], [Lb('Currency'), C.currency], [Lb('Registration of Company'), C.reg]].forEach(([k, v]) => kv(k, v || ''));
  r++;
  // notes / included / excluded
  const wrapRow = (t, st = {}) => { sh.set(r, 0, t, Object.assign({ wrap: 1, va: 'top', sz: 9 }, st), 6); sh.h(r, 12.5 * xlLines(t, 100) + 3); r++; };
  if (f.note) wrapRow(Lb('Special Note :') + ' ' + f.note, { fill: HF });
  const inc = String(f.incl || '').split('\n').filter(Boolean), exc = String(f.excl || '').split('\n').filter(Boolean);
  if (inc.length) { wrapRow(Lb('Quote included:'), { b: 1 }); let k = 0; inc.forEach(t => { const sub = /^\s*[-–•]\s*/.test(t), v = t.replace(/^\s*[-–•]\s*/, ''); wrapRow((sub ? '      • ' : `${++k}. `) + v); }); }
  if (exc.length) { wrapRow(Lb('Quote excluded:'), { b: 1 }); let k = 0; exc.forEach(t => { const sub = /^\s*[-–•]\s*/.test(t), v = t.replace(/^\s*[-–•]\s*/, ''); wrapRow((sub ? '      • ' : `${++k}. `) + v); }); }
  r++;
  sh.set(r, 0, Lb('THANK YOU FOR YOUR COOPERATION!'), { b: 1, sz: 12, fill: HF, a: 'c', bd: 1 }, 6); sh.h(r, 22); r += 2;
  sh.set(r, 0, (C.prepLbl || 'Prepared by:'), { b: 1, sz: 9 }, 2); sh.set(r, 3, (C.apprLbl || 'Reviewed and approved by:'), { b: 1, sz: 9 }, 3); r++;
  sh.set(r, 0, MN ? (C.prepMn || C.prep) : C.prep, {}, 2); sh.set(r, 3, MN ? (C.apprMn || C.appr) : C.appr, {}, 3); r++;
  sh.set(r, 0, '', { bb: 1 }, 2); sh.set(r, 3, '', { bb: 1 }, 3); sh.h(r, 26); r++;
  // help note outside the print area
  sh.set(1, 7, MN ? 'Шар нүдийг засвал дүн, НӨАТ, нийт дүн автоматаар бодогдоно.' : 'Yellow cells are editable — totals, VAT and the grand total follow.', { i: 1, c: XL_MUTE, sz: 9 });
  const name = `${q.no || job.no} - ${job.customer || 'Customer'} - Quotation for ${f.title || job.title || ''}`.trim();
  await B.save(name); toast('Excel файл хадгалагдлаа');
}

/* ---------- invoice with formulas ---------- */
async function invXlsx(i) {
  const C = company(), Bi = i.bill || {}, tt = invTotals(i), BL = '#1270c0', IN = { fill: XL_IN, bd: 1 };
  const B = xlBook(), sh = B.sheet('Invoice', { widths: [14, 34, 9, 16, 18], foot: 'Kh International', printCols: 5 }); let r = 0;
  sh.set(r, 0, C.name, { b: 1, sz: 13 }, 3); sh.set(r, 3, 'INVOICE', { b: 1, sz: 20, c: BL, a: 'r' }, 2); sh.h(r, 28); r++;
  [C.a1 + ' ' + (C.a2 || '').trim(), C.a3, 'Contact: ' + (C.phone || ''), 'Mail: ' + (C.mail || '')].forEach(a => { sh.set(r, 0, a, { sz: 9 }, 3); r++; });
  const hR = 1; sh.set(hR, 3, 'INVOICE #', { b: 1, c: '#ffffff', fill: BL, a: 'c', bd: 1, sz: 9 }); sh.set(hR, 4, 'DATE', { b: 1, c: '#ffffff', fill: BL, a: 'c', bd: 1, sz: 9 });
  sh.set(hR + 1, 3, i.no || '', Object.assign({ a: 'c' }, IN)); const dv = xlISO(i.date); sh.set(hR + 1, 4, dv ?? (i.date || ''), Object.assign({ a: 'c', f: 'yyyy-mm-dd' }, IN));
  for (let k = 0; k < 5; k++) sh.set(r, k, '', { bb: 2, bbc: '#7030a0' }); sh.h(r, 6); r += 2;
  sh.set(r, 0, 'BILL TO', { b: 1, c: '#ffffff', fill: BL, sz: 9 }, 2); sh.set(r, 3, 'CUSTOMER PO', { b: 1, c: '#ffffff', fill: BL, a: 'c', sz: 9, bd: 1 }); sh.set(r, 4, 'TERMS', { b: 1, c: '#ffffff', fill: BL, a: 'c', sz: 9, bd: 1 }); r++;
  const b0 = r; [['Name:', Bi.name], ['Company Name:', Bi.company], ['Address:', Bi.address], ['Phone:', Bi.phone], ['Mail:', Bi.mail]].forEach(([k, v]) => { sh.set(r, 0, k, { b: 1, sz: 9 }); sh.set(r, 1, v || '', Object.assign({ wrap: 1 }, IN), 2); sh.h(r, Math.max(15, 13.5 * xlLines(v || '', 52) + 2)); r++; });
  sh.set(b0, 3, i.po || '', Object.assign({ a: 'c', wrap: 1, va: 'top' }, IN), 1, 3); sh.set(b0, 4, i.terms || '', Object.assign({ a: 'c', wrap: 1, va: 'top' }, IN), 1, 3);
  r++;
  ['No.', 'Description', 'QTY', 'EACH PRICE', 'AMOUNT'].forEach((t, k) => sh.set(r, k, t, { b: 1, c: '#ffffff', fill: BL, bd: 1, a: k === 1 ? 'l' : 'c', sz: 9 })); sh.h(r, 18); r++;
  const i0 = r; (i.items || []).forEach((it, k) => { sh.set(r, 0, k + 1, { bd: 1, a: 'c' }); sh.set(r, 1, it.d || '', Object.assign({ wrap: 1 }, IN)); sh.set(r, 2, +it.q || 0, Object.assign({ a: 'c', f: '#,##0.##' }, IN)); sh.set(r, 3, +it.p || 0, Object.assign({ f: '#,##0' }, IN)); sh.set(r, 4, { f: `ROUND(${xlRef(r, 2)}*${xlRef(r, 3)},0)`, v: Math.round((+it.q || 0) * (+it.p || 0)) }, { bd: 1, f: '#,##0' }); sh.h(r, Math.max(20, 13.5 * xlLines(it.d, 40) + 4)); r++; });
  const i1 = r - 1, G = '#f2f2f2';
  const sR = r; sh.set(r, 0, 'Total', { b: 1, fill: G, bd: 1, a: 'c' }, 3); sh.set(r, 3, '', { fill: G, bd: 1 }); sh.set(r, 4, { f: `SUM(${xlRef(i0, 4)}:${xlRef(i1, 4)})`, v: tt.sub }, { fill: G, bd: 1, f: '#,##0' }); r++;
  const vR = r; sh.set(r, 0, 'VAT', { b: 1, fill: G, bd: 1, a: 'c' }, 3); sh.set(r, 3, +i.vat || 0, Object.assign({}, IN, { f: '0"%"', a: 'c' })); sh.set(r, 4, { f: `ROUND(${xlRef(sR, 4)}*${xlRef(vR, 3)}/100,0)`, v: tt.vat }, { fill: G, bd: 1, f: '#,##0' }); r++;
  sh.set(r, 0, 'TOTAL WITH VAT', { b: 1, fill: G, bd: 1, a: 'c' }, 3); sh.set(r, 3, '', { fill: G, bd: 1 }); sh.set(r, 4, { f: `${xlRef(sR, 4)}+${xlRef(vR, 4)}`, v: tt.tot }, { b: 1, fill: '#c6efce', c: '#006100', bd: 1, f: '#,##0' }); r++;
  sh.set(r, 0, 'COMMENT:', { b: 1, fill: G, bd: 1, sz: 9 }); sh.set(r, 1, i.comment || '', Object.assign({ wrap: 1 }, IN), 4); r += 2;
  const bk = String(C.bank || '').split(/\s+/); [['Bank:', bk[0] || ''], ['Account:', bk.slice(1).join(' ')], ['Name:', C.name || ''], ['Register:', C.reg || '']].forEach(([k, v]) => { sh.set(r, 0, k, { b: 1, sz: 9 }); sh.set(r, 1, v, { sz: 9 }, 2); r++; });
  r++; sh.set(r, 1, 'Invoiced by ', { a: 'r' }); sh.set(r, 2, '', { bb: 1 }, 2); sh.h(r, 28);
  sh.set(1, 6, 'Шар нүдийг засвал дүн, НӨАТ автоматаар бодогдоно.', { i: 1, c: XL_MUTE, sz: 9 });
  await B.save(`${i.no || 'INV'} - ${Bi.company || 'Customer'} - Invoice`); toast('Excel файл хадгалагдлаа');
}

/* ---------- delivery docket ---------- */
async function dockXlsx(job) {
  const D = dockDefaults(job), C = company(), IN = { fill: XL_IN, bd: 1 }, B = xlBook(), sh = B.sheet('Delivery Docket', { widths: [13, 40, 10, 10, 11, 8, 12], foot: 'Kh International', printCols: 7 }); let r = 0;
  sh.set(r, 0, C.name, { b: 1, sz: 13 }, 4); sh.set(r, 4, 'DELIVERY DOCKET', { b: 1, sz: 14, a: 'r' }, 3); sh.h(r, 24); r++;
  [C.a1 + ' ' + (C.a2 || ''), C.a3, C.phone, C.mail].filter(Boolean).forEach(a => { sh.set(r, 0, a, { sz: 9 }, 4); r++; });
  sh.set(1, 4, 'DOCKET NO:', { b: 1, a: 'r' }, 2); sh.set(1, 6, D.no || '', Object.assign({ b: 1, a: 'c' }, IN));
  for (let k = 0; k < 7; k++) sh.set(r, k, '', { bb: 2, bbc: '#7030a0' }); sh.h(r, 6); r += 2;
  const kv = (k, v, c0, isD) => { sh.set(r, c0, k, { b: 1, sz: 9, bd: 1, fill: '#f3f5f8' }, c0 ? 2 : 1); const dv = isD ? xlISO(v) : null; sh.set(r, c0 ? c0 + 2 : 1, dv ?? (v || ''), Object.assign({ wrap: 1, f: dv != null ? 'yyyy-mm-dd' : undefined, a: 'l' }, IN), c0 ? 1 : 3); };
  [[['Date', D.date, 1], ['PO', D.po]], [['Delivery to', D.to], ['Order date', D.orderDate, 1]], [['Supplied by', D.supplied], ['Delivery date', D.delDate, 1]], [['Contact', D.contact], ['Phone', D.phone]], [['Address', D.addr || D.address || ''], ['', '']]].forEach(([L, R]) => { kv(L[0], L[1], 0, L[2]); if (R[0]) kv(R[0], R[1], 4, R[2]); sh.h(r, 16); r++; });
  r++;
  ['№', 'Description', 'Ordered', 'Shipped', 'Backorder', 'Pkg', 'kg'].forEach((t, k) => sh.set(r, k, t, { b: 1, fill: '#d9e1f2', bd: 1, a: k === 1 ? 'l' : 'c', sz: 9 })); sh.h(r, 18); r++;
  const items = (D.items || []).filter(it => it.desc || +it.ordered), i0 = r;
  items.forEach((it, k) => { sh.set(r, 0, k + 1, { bd: 1, a: 'c' }); sh.set(r, 1, xlT(it.desc || ''), Object.assign({ wrap: 1 }, IN)); sh.set(r, 2, +it.ordered || 0, Object.assign({ a: 'c', f: '#,##0.##' }, IN)); sh.set(r, 3, +it.shipped || 0, Object.assign({ a: 'c', f: '#,##0.##' }, IN));
    sh.set(r, 4, { f: `MAX(0,${xlRef(r, 2)}-${xlRef(r, 3)})`, v: dockBack(it) }, { bd: 1, a: 'c', f: '#,##0.##' }); sh.set(r, 5, +it.pk || '', Object.assign({ a: 'c' }, IN)); sh.set(r, 6, it.kg === '' || it.kg == null ? '' : +it.kg || 0, Object.assign({ a: 'c', f: '#,##0.#' }, IN)); sh.h(r, Math.max(18, 13.5 * xlLines(it.desc, 46) + 4)); r++; });
  if (items.length) { const i1 = r - 1; sh.set(r, 0, 'Total', { b: 1, bd: 1, fill: '#f2f2f2' }, 2); [2, 3, 4, 5, 6].forEach(c => sh.set(r, c, { f: `SUM(${xlRef(i0, c)}:${xlRef(i1, c)})` }, { b: 1, bd: 1, fill: '#f2f2f2', a: 'c', f: '#,##0.##' })); r++; }
  if (D.note) { r++; sh.set(r, 0, 'Note: ' + D.note, { wrap: 1, sz: 9 }, 7); sh.h(r, 13.5 * xlLines(D.note, 100) + 3); r++; }
  r += 2; sh.set(r, 0, 'Delivered by', { b: 1 }, 3); sh.set(r, 4, 'Received by', { b: 1 }, 3); r++;
  sh.set(r, 0, D.delivered || '', {}, 3); sh.set(r, 4, D.received || '', {}, 3); r++;
  sh.set(r, 0, '', { bb: 1 }, 3); sh.set(r, 4, '', { bb: 1 }, 3); sh.h(r, 26); r++;
  sh.set(r, 0, 'name, signature / date', { c: XL_MUTE, sz: 8 }, 3); sh.set(r, 4, 'name, signature / date', { c: XL_MUTE, sz: 8 }, 3);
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
