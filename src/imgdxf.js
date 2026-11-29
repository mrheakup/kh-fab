/* ================= Kh International — зураг (фото, скан, гар зураг) → DXF шууд
   Uses the existing «Зургаас» tracer (perspective fix, threshold, contours, arcs, scale by paper / 2 points / AI dimensions)
   and adds «⬇ DXF татах»: traced parts in mm, side by side, OUTER / INNER layers, part label. Also reachable from Инженер → DXF үүсгэгч. */
function trDxfText(parts) {
  const W = dxfWriter(); let x0 = 0;
  parts.forEach(p => { const bb = bboxPts(flattenLoop(p.outer, 0.1)), dx = x0 - bb.x0, dy = -bb.y0, sh = v => v.map(q => ({ x: q.x + dx, y: q.y + dy, b: q.b }));
    W.loop('OUTER', sh(p.outer)); (p.holes || []).forEach(h => W.loop('INNER', sh(h)));
    W.text('LABEL', x0 + (bb.x1 - bb.x0) / 2, -10, 5, `${p.name || 'Парт'} ${nf(bb.x1 - bb.x0, 1)}x${nf(bb.y1 - bb.y0, 1)}${p.qty > 1 ? ' x' + p.qty : ''}`);
    x0 += (bb.x1 - bb.x0) + 20; });
  return W.doc();
}
{ const add = $('#trAdd');
  if (add && !$('#trDxf')) { add.insertAdjacentHTML('afterend', '<button class="btn" id="trDxf" disabled style="margin-top:6px">⬇ DXF татах</button>');
    const b = $('#trDxf');
    b.addEventListener('click', () => { if (!TR.parts.length) return; if (!(TR.scale > 0)) { toast('Эхлээд хэмжээс тогтооно уу (цаасны хэмжээ, 2 цэг эсвэл AI)', 5000); return; }
      saveFile(safeName(`Зургаас_${TR.parts.length}парт_${today()}`) + '.dxf', new Blob([trDxfText(TR.parts)], { type: 'application/dxf' }), 'application/dxf'); toast('DXF хадгалагдлаа — хэмжээг AutoCAD-д шалгана уу'); });
    new MutationObserver(() => { b.disabled = add.disabled; }).observe(add, { attributes: true, attributeFilter: ['disabled'] }); }
}
/* entry point on the DXF generator page */
{ const _re = renderEng; renderEng = function () { const r = _re.apply(this, arguments); try { if (ENG.tool === 'dxf') { const h = $('#engMain .dhead'); if (h && !h.querySelector('#e2Img')) { h.insertAdjacentHTML('beforeend', '<span class="sp" style="flex:1"></span><button class="btn primary" id="e2Img">📷 Зургаас DXF</button>'); h.querySelector('#e2Img').onclick = () => { const t = $('#btnTrace'); if (t) t.click(); }; } } } catch (e) { } return r; }; }
