/* ================= Kh International — тоног төхөөрөмж: мэдээлэл, эд анги, нэмэлт худалдан авалт, засвар / их засвар
   (зурагтай) + их засварын сануулга; өглөө 09:00-д өдөр тутмын үзлэгийн асуулга (OK → бүгд хэвийн, асуудал → бичих);
   7 хоногийн үзлэг (зураг), тайлан (өдөр / 7 хоног / сар) — өдөр тутмын хуудсууд хавсралтаар; өдөр, сараар архив. */
ITABS.push(['info', 'Мэдээлэл, эд анги, их засвар'], ['report', 'Тайлан, архив']);
const EQ = { svcType: null, per: 'week', pdate: today(), all: false, amonth: today().slice(0, 7) };
const EQ_SVC = [['repair', '🔧 Засвар'], ['ovh', '🛠 Их засвар'], ['svc', '🧴 Үйлчилгээ (тос, шүүр)']];
const eqI = m => { m.info = m.info || {}; m.parts = m.parts || []; m.buys = m.buys || []; m.svc = m.svc || []; return m; };
const eqWk = () => { const I = IS(); if (!Array.isArray(I.wk)) I.wk = []; return I.wk; };
const eqArch = () => { const I = IS(); if (!Array.isArray(I.arch)) I.arch = []; return I.arch; };
const addMonths = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + (+n || 0)); return t.toISOString().slice(0, 10); };
const monOf = d => { const t = new Date(d + 'T00:00:00Z'), k = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - k); return t.toISOString().slice(0, 10); };
const dDiff = (a, b) => Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 864e5);
/* overhaul due: by calendar and by meter (hours / km) */
function eqOvh(m) {
  const f = eqI(m).info; if (!(+f.ovhMonths > 0) && !(+f.ovhHours > 0)) return null;
  const nextD = +f.ovhMonths > 0 && f.lastOvh ? addMonths(f.lastOvh, f.ovhMonths) : null, nextH = +f.ovhHours > 0 ? (+f.lastOvhH || 0) + (+f.ovhHours) : null;
  const dl = nextD ? dDiff(nextD, today()) : null, hl = nextH != null ? nextH - (+f.meter || 0) : null;
  const st = (dl != null && dl < 0) || (hl != null && hl < 0) ? 'over' : (dl != null && dl <= 30) || (hl != null && hl <= Math.max(50, (+f.ovhHours) * 0.1)) ? 'soon' : 'ok';
  return { nextD, nextH, dl, hl, st, unit: f.unit || 'мото цаг' };
}
const eqOvhTxt = o => !o ? 'Тохируулаагүй' : [o.nextD ? `${o.nextD} (${o.dl < 0 ? Math.abs(o.dl) + ' хоног хэтэрсэн' : o.dl + ' хоног үлдсэн'})` : '', o.nextH != null ? `${nf(o.nextH)} ${o.unit} (${o.hl < 0 ? nf(-o.hl) + ' хэтэрсэн' : nf(o.hl) + ' үлдсэн'})` : ''].filter(Boolean).join(' · ');
const EQ_ST = { over: ['late', '⛔ Их засвар хэтэрсэн'], soon: ['qst-sent', '⏳ Их засвар ойртсон'], ok: ['st-done', '✓ Хэвийн'] };
async function eqPhotos(files) { const out = []; for (const f of [...files].slice(0, 8)) { const u = await siImg(f); if (u) out.push(u); } return out; }
const eqPh = (arr, key) => `<div class="si-imgs">${(arr || []).map((u, i) => `<span><img src="${u}" data-eqzoom alt=""><button data-eqpdel="${key}:${i}">×</button></span>`).join('')}<label class="eq-add" title="Зураг нэмэх">📷<input type="file" accept="image/*" multiple hidden data-eqpadd="${key}"></label></div>`;

/* ---------- «Мэдээлэл, эд анги, их засвар» tab ---------- */
function eqInfoBody(m) {
  eqI(m); const f = m.info, o = eqOvh(m), unit = f.unit || 'мото цаг';
  const ed = (rows, cols, key) => `<div class="tblwrap" style="border:0"><table class="dt eq-t"><thead><tr>${cols.map(c => `<th${c.w ? ` style="width:${c.w}px"` : ''}>${c.t}</th>`).join('')}<th style="width:30px"></th></tr></thead><tbody>${rows.map((r, i) => `<tr>${cols.map(c => `<td><input data-eqk="${key}.${i}.${c.k}" ${c.n ? 'type="number" step="any" class="mono"' : c.d ? 'type="date"' : ''} value="${esc(r[c.k] ?? '')}"></td>`).join('')}<td><button class="x" data-eqrdel="${key}:${i}">×</button></td></tr>`).join('')}</tbody></table></div>`;
  const svc = m.svc.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return `<div class="eq-grid">
  <div class="jcard"><div class="bcard-h">Үндсэн мэдээлэл</div><div class="jbody"><div class="jgrid">
    ${[['serial', 'Серийн №'], ['maker', 'Үйлдвэрлэгч / улс'], ['year', 'Үйлдвэрлэсэн он'], ['sup', 'Нийлүүлэгч'], ['comm', 'Ашиглалтад орсон огноо', 'date'], ['power', 'Чадал / даац']].map(([k, l, t]) => `<label class="fld">${l}<input data-eqi="${k}" ${t ? `type="${t}"` : ''} value="${esc(f[k] || '')}"></label>`).join('')}
    <label class="fld">Байршил<select data-eqi="site">${(typeof SITES === 'function' ? SITES() : ['Үйлдвэр', 'Оффис']).map(x => `<option${x === (f.site || (typeof SITES === 'function' ? SITES()[0] : '')) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="fld">Тоолуур<select data-eqi="unit">${['мото цаг', 'км', 'цикл'].map(u => `<option${u === unit ? ' selected' : ''}>${u}</option>`).join('')}</select></label><label class="fld">Одоогийн заалт<input data-eqi="meter" type="number" step="any" class="mono" value="${esc(f.meter || '')}"></label></div>
    <label class="check"><input type="checkbox" data-eqi="noAsk"${f.noAsk ? ' checked' : ''}><span>Өглөөний 09:00 асуулгад оруулахгүй</span></label></div></div>
  <div class="jcard eq-ovh ${o ? 'o-' + o.st : ''}"><div class="bcard-h">🛠 Их засвар ${o ? `<span class="pill ${EQ_ST[o.st][0]}">${EQ_ST[o.st][1]}</span>` : ''}</div><div class="jbody"><div class="jgrid">
    <label class="fld">Давтамж, сар<input data-eqi="ovhMonths" type="number" class="mono" value="${esc(f.ovhMonths || '')}" placeholder="ж: 24"></label><label class="fld">Давтамж, ${unit}<input data-eqi="ovhHours" type="number" class="mono" value="${esc(f.ovhHours || '')}" placeholder="ж: 10000"></label>
    <label class="fld">Сүүлийн их засвар<input data-eqi="lastOvh" type="date" value="${esc(f.lastOvh || '')}"></label><label class="fld">Тэр үеийн заалт<input data-eqi="lastOvhH" type="number" class="mono" value="${esc(f.lastOvhH || '')}"></label></div>
    <div class="eq-next"><span>Дараагийн их засвар:</span> <b>${esc(eqOvhTxt(o))}</b></div>
    <div class="addrow"><button class="btn primary sm" data-eqsvc="ovh">+ Их засвар бүртгэх</button><button class="btn sm" data-eqsvc="repair">+ Засвар</button><button class="btn sm" data-eqsvc="svc">+ Үйлчилгээ</button></div></div></div>
  </div>
  ${EQ.svcType ? `<div class="jcard eq-form"><div class="bcard-h">${EQ_SVC.find(s => s[0] === EQ.svcType)[1]} бүртгэх</div><div class="jbody"><div class="jgrid">
    <label class="fld">Огноо<input id="eqs_date" type="date" value="${today()}"></label><label class="fld">Заалт (${unit})<input id="eqs_meter" type="number" class="mono" value="${esc(f.meter || '')}"></label><label class="fld">Хийсэн<input id="eqs_by" list="dl-any" value="${esc(S.me || '')}"></label><label class="fld">Зардал, ₮<input id="eqs_cost" type="number" class="mono"></label><label class="fld">Хугацаа (зогссон), цаг<input id="eqs_down" type="number" class="mono"></label></div>
    <label class="fld">Хийсэн ажил<textarea id="eqs_desc" rows="3" placeholder="Юу эвдэрсэн, юу хийсэн"></textarea></label><label class="fld">Сольсон эд анги<input id="eqs_parts" placeholder="ж: Подшипник 6308 ×2, тосны шүүр"></label>
    <label class="fld">Засварын зураг (өмнө / дараа)<input id="eqs_ph" type="file" accept="image/*" multiple></label><div class="si-imgs" id="eqs_phs"></div>
    <div class="addrow"><button class="btn primary" id="eqsSave">Хадгалах</button><button class="btn ghost" id="eqsCancel">Болих</button></div></div></div>` : ''}
  <div class="jcard"><div class="bcard-h">Засвар, их засвар, үйлчилгээний түүх <span class="sp"></span><span class="muted" style="font-weight:400;font-size:12px">${svc.length} бичлэг · ${money(svc.reduce((a, s) => a + (+s.cost || 0), 0))} ₮</span></div><div class="jbody">${svc.length ? svc.map(s => `<div class="eq-svc t-${s.type}"><div><b>${esc(s.date)}</b> · ${EQ_SVC.find(x => x[0] === s.type)?.[1] || ''} ${s.meter ? `· ${nf(+s.meter)} ${unit}` : ''} ${s.cost ? `· ${money(+s.cost)} ₮` : ''} ${s.down ? `· зогссон ${s.down} цаг` : ''} ${s.by ? `· ${esc(s.by)}` : ''}<button class="x" data-eqsdel="${s.id}" title="Устгах">×</button></div><div>${esc(s.desc || '')}${s.parts ? `<br><small class="muted">Эд анги: ${esc(s.parts)}</small>` : ''}</div>${eqPh(s.photos, 'svc:' + s.id)}</div>`).join('') : '<p class="note">Бүртгэл алга.</p>'}</div></div>
  <div class="jcard"><div class="bcard-h">Эд анги (сэлбэг) <span class="sp"></span><button class="btn sm" data-eqradd="parts">+ Мөр</button></div>${ed(m.parts, [{ k: 'name', t: 'Нэр' }, { k: 'pn', t: 'Каталогийн №', w: 140 }, { k: 'qty', t: 'Тоо', n: 1, w: 60 }, { k: 'life', t: 'Солих давтамж', w: 120 }, { k: 'last', t: 'Сүүлд сольсон', d: 1, w: 130 }, { k: 'sup', t: 'Нийлүүлэгч', w: 130 }], 'parts')}</div>
  <div class="jcard"><div class="bcard-h">Нэмэлтээр худалдан авсан <span class="sp"></span><button class="btn sm" data-eqradd="buys">+ Мөр</button></div>${ed(m.buys, [{ k: 'date', t: 'Огноо', d: 1, w: 130 }, { k: 'item', t: 'Юу' }, { k: 'sup', t: 'Хаанаас', w: 130 }, { k: 'pr', t: 'PR / PO', w: 110 }, { k: 'qty', t: 'Тоо', n: 1, w: 60 }, { k: 'price', t: 'Үнэ, ₮', n: 1, w: 100 }], 'buys')}
    <div class="jbody eq-buyph">${m.buys.map(b => `<div><small>${esc(b.item || '—')}</small>${eqPh(b.photos, 'buys:' + b.id)}</div>`).join('')}</div></div>`;
}
function eqBindInfo(el, m) {
  const re = () => renderInspMain();
  el.querySelectorAll('[data-eqi]').forEach(i => i.addEventListener('change', () => { m.info[i.dataset.eqi] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value; save(); if (/ovh|lastOvh|meter|unit/.test(i.dataset.eqi)) re(); }));
  el.querySelectorAll('[data-eqk]').forEach(i => i.addEventListener('change', () => { const [k, r, f] = i.dataset.eqk.split('.'); m[k][+r][f] = i.type === 'number' ? +i.value : i.value; save(); }));
  el.querySelectorAll('[data-eqradd]').forEach(b => b.addEventListener('click', () => { m[b.dataset.eqradd].push({ id: uid(), date: today() }); save(); re(); }));
  el.querySelectorAll('[data-eqrdel]').forEach(b => b.addEventListener('click', () => { const [k, i] = b.dataset.eqrdel.split(':'); m[k].splice(+i, 1); save(); re(); }));
  el.querySelectorAll('[data-eqsvc]').forEach(b => b.addEventListener('click', () => { EQ.svcType = b.dataset.eqsvc; re(); setTimeout(() => { const f = el.querySelector('.eq-form'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30); }));
  el.querySelectorAll('[data-eqsdel]').forEach(b => b.addEventListener('click', () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '?'; return; } m.svc = m.svc.filter(s => s.id !== b.dataset.eqsdel); save(); re(); }));
  const ph = []; const fi = el.querySelector('#eqs_ph'); if (fi) fi.addEventListener('change', async () => { ph.push(...await eqPhotos(fi.files)); fi.value = ''; el.querySelector('#eqs_phs').innerHTML = ph.map(u => `<span><img src="${u}" data-eqzoom alt=""></span>`).join(''); });
  const sv = el.querySelector('#eqsSave'); if (sv) sv.addEventListener('click', () => {
    const g = id => el.querySelector('#' + id).value, s = { id: uid(), type: EQ.svcType, date: g('eqs_date') || today(), meter: +g('eqs_meter') || '', by: g('eqs_by'), cost: +g('eqs_cost') || 0, down: +g('eqs_down') || '', desc: g('eqs_desc'), parts: g('eqs_parts'), photos: ph.slice() };
    if (!s.desc) { toast('Хийсэн ажлыг бичнэ үү'); return; }
    m.svc.push(s); if (s.meter && s.meter > (+m.info.meter || 0)) m.info.meter = s.meter;
    if (s.type === 'ovh') { m.info.lastOvh = s.date; if (s.meter) m.info.lastOvhH = s.meter; }
    (IS().logs).push({ mid: m.id, date: s.date, next: s.type === 'ovh' && +m.info.ovhMonths ? addMonths(s.date, m.info.ovhMonths) : '', desc: `${EQ_SVC.find(x => x[0] === s.type)[1].replace(/^\S+\s/, '')}: ${s.desc}${s.parts ? ' · ' + s.parts : ''}`, by: s.by, eq: s.id });
    EQ.svcType = null; save(); re(); toast('Бүртгэгдлээ');
  });
  const cc = el.querySelector('#eqsCancel'); if (cc) cc.addEventListener('click', () => { EQ.svcType = null; re(); });
}
/* photos (add / delete / zoom) anywhere in the inspection page */
function eqPhArr(key, m) {
  const [k, id] = key.split(':'); const I = IS();
  if (k === 'svc') return (eqI(m).svc.find(s => s.id === id) || {}).photos || null;
  if (k === 'buys') { const b = eqI(m).buys.find(s => s.id === id); if (b) return b.photos = b.photos || []; }
  if (k === 'wk') { const w = eqWk().find(x => x.id === id); if (w) return w.photos = w.photos || []; }
  if (k === 'rec') { const r = IN2.draft; if (r) return r.photos = r.photos || []; }
  return null;
}
document.addEventListener('change', async e => { const t = e.target; if (!t.matches || !t.matches('[data-eqpadd]') || !$('#inspMain')?.contains(t)) return; const m = imach(IN2.sel), key = t.dataset.eqpadd; const a = eqPhArr(key, m); if (!a) return; a.push(...await eqPhotos(t.files)); save(); if (key.startsWith('rec')) { const c = $('#eqRecPh'); if (c) c.innerHTML = eqPh(a, 'rec:x'); } else renderInspMain(); });
document.addEventListener('click', e => { const t = e.target;
  if (t.matches && t.matches('[data-eqzoom]')) { siPhoto(t.src); return; }
  const d = t.closest && t.closest('[data-eqpdel]'); if (d && $('#inspMain')?.contains(d)) { const [k, id, i] = d.dataset.eqpdel.split(':'); const a = eqPhArr(k + ':' + id, imach(IN2.sel)); if (a) { a.splice(+i, 1); save(); if (k === 'rec') { const c = $('#eqRecPh'); if (c) c.innerHTML = eqPh(a, 'rec:x'); } else renderInspMain(); } } });

/* ---------- report + archive tab ---------- */
function eqRange(per, d) { if (per === 'day') return [d, d]; if (per === 'week') { const a = monOf(d); return [a, addDays(a, 6)]; } const m = d.slice(0, 7), [y, mm] = m.split('-').map(Number); return [m + '-01', `${m}-${String(new Date(y, mm, 0).getDate()).padStart(2, '0')}`]; }
const eqPerLbl = (per, a, b) => per === 'day' ? a : per === 'week' ? `${a} – ${b} (7 хоног)` : `${a.slice(0, 7)} сар`;
function eqReportBody(m) {
  const I = IS(), [a, b] = eqRange(EQ.per, EQ.pdate), W = eqWk().filter(w => w.mid === m.id).sort((x, y) => y.date.localeCompare(x.date));
  const ms = EQ.all ? I.machines : [m], inR = d => d >= a && d <= b;
  const recs = I.recs.filter(r => ms.some(q => q.id === r.mid) && inR(r.date)), bad = recs.filter(r => r.res.includes('bad')), svc = ms.flatMap(q => eqI(q).svc.filter(s => inR(s.date)));
  /* archive by month → days */
  const months = [...new Set(I.recs.map(r => r.date.slice(0, 7)).concat(eqArch().map(x => x.from.slice(0, 7))))].sort().reverse();
  const am = EQ.amonth, days = {}; I.recs.filter(r => r.date.startsWith(am)).forEach(r => { const d = days[r.date] = days[r.date] || { n: 0, bad: 0, ph: 0, m: new Set() }; d.n++; d.m.add(r.mid); if (r.res.includes('bad')) d.bad++; d.ph += (r.photos || []).length; });
  I.machines.forEach(q => eqI(q).svc.filter(s => s.date.startsWith(am)).forEach(s => { const d = days[s.date] = days[s.date] || { n: 0, bad: 0, ph: 0, m: new Set() }; d.svc = (d.svc || 0) + 1; d.ph += (s.photos || []).length; }));
  return `<div class="eq-grid">
  <div class="jcard"><div class="bcard-h">📄 Тайлан гаргах</div><div class="jbody">
    <div class="si-seg">${[['day', 'Өдөр'], ['week', '7 хоног'], ['month', 'Сар']].map(([k, n]) => `<button data-eqper="${k}" class="${EQ.per === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="jgrid"><label class="fld">${EQ.per === 'month' ? 'Сар' : 'Огноо'}<input id="eqPd" type="${EQ.per === 'month' ? 'month' : 'date'}" value="${EQ.per === 'month' ? EQ.pdate.slice(0, 7) : EQ.pdate}"></label><label class="check" style="align-self:end"><input type="checkbox" id="eqAll"${EQ.all ? ' checked' : ''}><span>Бүх тоног төхөөрөмж</span></label></div>
    ${engRes([['Хугацаа', eqPerLbl(EQ.per, a, b)], ['Тоног', EQ.all ? `${ms.length} (бүгд)` : esc(m.name)], ['Өдөр тутмын үзлэг', `${recs.length} · асуудалтай ${bad.length}`], ['7 хоногийн үзлэг', eqWk().filter(w => ms.some(q => q.id === w.mid) && inR(w.date)).length], ['Засвар / их засвар', svc.length], ['Зураг', recs.reduce((x, r) => x + (r.photos || []).length, 0) + svc.reduce((x, s) => x + (s.photos || []).length, 0) + eqWk().filter(w => ms.some(q => q.id === w.mid) && inR(w.date)).reduce((x, w) => x + (w.photos || []).length, 0)]])}
    <label class="check"><input type="checkbox" id="eqAtt" checked><span>Бөглөсөн өдөр тутмын үзлэгийн хуудсыг хавсаргах</span></label>
    <div class="addrow"><button class="btn primary" id="eqRep">Тайлан PDF</button><button class="btn ghost" id="eqRepPr">🖨 Хэвлэх</button></div></div></div>
  <div class="jcard"><div class="bcard-h">📷 7 хоногийн үзлэг <span class="sp"></span><button class="btn sm" id="eqWkAdd">+ Энэ 7 хоног</button></div><div class="jbody">${W.length ? W.map(w => `<div class="eq-svc t-wk"><div><b>${esc(w.date)}</b> · ${eqPerLbl('week', monOf(w.date), addDays(monOf(w.date), 6))} <select data-wkok="${w.id}">${INSP_CONCL.map(([k, n]) => `<option value="${k}"${w.concl === k ? ' selected' : ''}>${n}</option>`).join('')}</select><button class="x" data-wkdel="${w.id}">×</button></div>
      <div class="jgrid"><label class="fld">Үзсэн<input data-wkf="${w.id}.by" value="${esc(w.by || '')}"></label><label class="fld">Тэмдэглэл<input data-wkf="${w.id}.note" value="${esc(w.note || '')}" placeholder="Тос, боолт, цахилгаан, гоожилт…"></label></div>${eqPh(w.photos, 'wk:' + w.id)}</div>`).join('') : '<p class="note">7 хоног бүр тоногийн ерөнхий байдлын зургийг авч хавсаргана.</p>'}</div></div></div>
  <div class="jcard"><div class="bcard-h">🗂 Архив <span class="sp"></span><select id="eqAm" class="inp" style="width:auto">${(months.length ? months : [am]).map(x => `<option${x === am ? ' selected' : ''}>${x}</option>`).join('')}</select><button class="btn sm" data-eqmon="${am}">Сарын тайлан PDF</button></div><div class="jbody">
    <div class="eq-days">${Object.keys(days).sort().reverse().map(d => `<button class="eq-day ${days[d].bad ? 'bad' : ''}" data-eqday="${d}"><b>${d.slice(8)}</b><small>${['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'][new Date(d + 'T00:00:00Z').getUTCDay()]}</small><span>${days[d].n} үзлэг${days[d].bad ? ` · ⚠${days[d].bad}` : ''}${days[d].svc ? ` · 🔧${days[d].svc}` : ''}${days[d].ph ? ` · 📷${days[d].ph}` : ''}</span></button>`).join('') || '<p class="note">Энэ сард бичлэг алга.</p>'}</div>
    ${eqArch().length ? `<h4>Гаргасан тайлангууд</h4><div class="tblwrap"><table class="dt"><thead><tr><th>Гаргасан</th><th>Төрөл</th><th>Хугацаа</th><th>Тоног</th><th class="r">Үзлэг</th><th></th></tr></thead><tbody>${eqArch().filter(x => x.from.startsWith(am) || x.at.startsWith(am)).map(x => `<tr><td class="num">${esc(x.at)}</td><td>${{ day: 'Өдөр', week: '7 хоног', month: 'Сар' }[x.per]}</td><td>${esc(eqPerLbl(x.per, x.from, x.to))}</td><td>${x.all ? 'Бүгд' : esc((imach(x.mid) || {}).name || '—')}</td><td class="r num">${x.n}</td><td><button class="nl-chip" data-eqre="${x.id}">PDF</button></td></tr>`).join('')}</tbody></table></div>` : ''}
    <p class="note">Бүх үзлэг, засвар, зураг өдөр, сараар хадгалагдана — өдөр дээр дарж тухайн өдрийн тайланг гаргана.</p></div></div>`;
}
function eqBindReport(el, m) {
  const re = () => renderInspMain();
  el.querySelectorAll('[data-eqper]').forEach(b => b.addEventListener('click', () => { EQ.per = b.dataset.eqper; re(); }));
  el.querySelector('#eqPd').addEventListener('change', e => { EQ.pdate = EQ.per === 'month' ? e.target.value + '-01' : e.target.value || today(); re(); });
  el.querySelector('#eqAll').addEventListener('change', e => { EQ.all = e.target.checked; re(); });
  const go = mode => { const [a, b] = eqRange(EQ.per, EQ.pdate); eqReport(mode, { per: EQ.per, from: a, to: b, mid: m.id, all: EQ.all, att: el.querySelector('#eqAtt').checked }, true); };
  el.querySelector('#eqRep').addEventListener('click', () => go('pdf')); el.querySelector('#eqRepPr').addEventListener('click', () => go('print'));
  el.querySelector('#eqWkAdd').addEventListener('click', () => { eqWk().push({ id: uid(), mid: m.id, date: today(), by: S.me || '', note: '', concl: 'ok', photos: [] }); save(); re(); });
  el.querySelectorAll('[data-wkf]').forEach(i => i.addEventListener('change', () => { const [id, k] = i.dataset.wkf.split('.'); const w = eqWk().find(x => x.id === id); if (w) { w[k] = i.value; save(); } }));
  el.querySelectorAll('[data-wkok]').forEach(i => i.addEventListener('change', () => { const w = eqWk().find(x => x.id === i.dataset.wkok); if (w) { w.concl = i.value; save(); } }));
  el.querySelectorAll('[data-wkdel]').forEach(b => b.addEventListener('click', () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = '?'; return; } IS().wk = eqWk().filter(x => x.id !== b.dataset.wkdel); save(); re(); }));
  el.querySelector('#eqAm').addEventListener('change', e => { EQ.amonth = e.target.value; re(); });
  el.querySelectorAll('[data-eqday]').forEach(b => b.addEventListener('click', () => eqReport('pdf', { per: 'day', from: b.dataset.eqday, to: b.dataset.eqday, all: true, att: true }, true)));
  el.querySelectorAll('[data-eqmon]').forEach(b => b.addEventListener('click', () => { const [a, c] = eqRange('month', b.dataset.eqmon + '-01'); eqReport('pdf', { per: 'month', from: a, to: c, all: true, att: false }, true); }));
  el.querySelectorAll('[data-eqre]').forEach(b => b.addEventListener('click', () => { const x = eqArch().find(z => z.id === b.dataset.eqre); if (x) eqReport('pdf', x, false); }));
}
/* ---------- report PDF ---------- */
const eqLoad = async u => { if (typeof attData === 'function') u = await attData(u); return new Promise(r => { if (!u) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }); };
async function eqPhotoGrid(D, urls, cap) {
  if (!urls.length) return; const per = 4, gw = (D.W - 3 * 3) / per, gh = gw * 0.75;
  for (let i = 0; i < urls.length; i += per) { D.need(gh + 6); const y = D.y; for (let j = 0; j < per && i + j < urls.length; j++) { const im = await eqLoad(urls[i + j]); if (!im) continue; const x = D.M + j * (gw + 3), k = Math.min(gw / im.width, gh / im.height), w = im.width * k, h = im.height * k; D.x.fillStyle = '#f1f5f9'; D.x.fillRect(x, y, gw, gh); D.x.drawImage(im, x + (gw - w) / 2, y + (gh - h) / 2, w, h); D.x.strokeStyle = '#cbd5e1'; D.x.lineWidth = 0.2; D.x.strokeRect(x, y, gw, gh); } D.y += gh + 3; }
  if (cap) { D.x.fillStyle = '#64748b'; D.x.font = `2.6px ${DF}`; D.x.fillText(cap, D.M, D.y + 1); D.y += 4; }
}
async function eqReport(mode, o, arch) {
  try {
    const I = IS(), ms = o.all ? I.machines : [imach(o.mid)].filter(Boolean), inR = d => d >= o.from && d <= o.to, lbl = eqPerLbl(o.per, o.from, o.to);
    const recs = I.recs.filter(r => ms.some(q => q.id === r.mid) && inR(r.date)).sort((a, b) => (a.date + a.shift).localeCompare(b.date + b.shift));
    const D = await kdoc({ title: 'ТОНОГ ТӨХӨӨРӨМЖИЙН ҮЗЛЭГ, ЗАСВАРЫН ТАЙЛАН', sub: `${lbl} · ${o.all ? 'бүх тоног' : ms[0]?.name || ''}`, code: S.iso && S.iso.formInspRep || 'KH-MT-F02' });
    const nd = dDiff(o.to, o.from) + 1;
    D.kv([['Хугацаа', lbl], ['Тоног төхөөрөмж', o.all ? `${ms.length} тоног` : `${ms[0].no} · ${ms[0].name}`], ['Өдөр тутмын үзлэг', `${recs.length}`], ['Асуудалтай', `${recs.filter(r => r.res.includes('bad')).length}`], ['Гаргасан', `${today()} · ${S.me || ''}`]]);
    D.h2('Өдөр тутмын үзлэгийн хураангуй');
    D.table([{ t: '№', w: 10 }, { t: 'Тоног төхөөрөмж' }, { t: 'Үзлэг', w: 18, a: 'r' }, { t: `Хамрах (${nd} өдөр)`, w: 28, a: 'r' }, { t: 'Асуудал', w: 18, a: 'r' }, { t: 'Их засвар', w: 46 }],
      ms.map(q => { const R = recs.filter(r => r.mid === q.id), ov = eqOvh(q); return [q.no, q.name, R.length, `${new Set(R.map(r => r.date)).size}/${nd}`, R.filter(r => r.res.includes('bad')).length, ov ? (ov.st === 'over' ? 'ХЭТЭРСЭН' : ov.nextD || (ov.nextH != null ? nf(ov.nextH) + ' ' + ov.unit : '')) : '—']; }));
    const iss = []; recs.forEach(r => { const q = imach(r.mid); r.res.forEach((v, i) => { if (v === 'bad') iss.push([r.date, q.name, ((q.items[i] || [])[1]) || '', (r.notes || [])[i] || '', conclName(r.concl)]); }); });
    if (iss.length) { D.h2('Илэрсэн асуудал'); D.table([{ t: 'Огноо', w: 22 }, { t: 'Тоног', w: 40 }, { t: 'Шалгах зүйл' }, { t: 'Тайлбар', w: 46 }, { t: 'Дүгнэлт', w: 30 }], iss); }
    const svc = ms.flatMap(q => eqI(q).svc.filter(s => inR(s.date)).map(s => ({ ...s, q }))).sort((a, b) => a.date.localeCompare(b.date));
    if (svc.length) { D.h2('Засвар, их засвар, үйлчилгээ'); for (const s of svc) { D.box(`${s.date} · ${s.q.name} · ${(EQ_SVC.find(x => x[0] === s.type) || [, ''])[1].replace(/^\S+\s/, '')}${s.cost ? ' · ' + money(s.cost) + ' ₮' : ''}`, [s.desc || '', s.parts ? 'Эд анги: ' + s.parts : '', s.by ? 'Хийсэн: ' + s.by : ''].filter(Boolean)); await eqPhotoGrid(D, s.photos || []); } }
    const wks = eqWk().filter(w => ms.some(q => q.id === w.mid) && inR(w.date));
    if (wks.length) { D.h2('7 хоногийн үзлэг'); for (const w of wks) { D.box(`${w.date} · ${(imach(w.mid) || {}).name || ''} · ${conclName(w.concl)}`, [w.note || '—', w.by ? 'Үзсэн: ' + w.by : '']); await eqPhotoGrid(D, w.photos || []); } }
    const rph = recs.filter(r => (r.photos || []).length);
    if (rph.length) { D.h2('Өдөр тутмын үзлэгийн зураг'); for (const r of rph) await eqPhotoGrid(D, r.photos, `${r.date} · ${(imach(r.mid) || {}).name || ''}`); }
    D.sigs(['Тайлан гаргасан', 'Хянасан (ахлах механик)', 'Баталсан']);
    let imgs = docImgs(D);
    if (o.att && recs.length) { await logoImg(); for (const r of recs.slice(0, 62)) { const q = imach(r.mid); imgs.push({ url: await pageImg(false, x => { x.save(); x.scale(Math.SQRT2, Math.SQRT2); drawSheet(x, q, r); x.restore(); }), alias: 'a' + r.id }); } }
    const name = `Үзлэг_засварын_тайлан_${o.from}${o.to !== o.from ? '_' + o.to : ''}`;
    if (arch) { eqArch().unshift({ id: uid(), at: today(), per: o.per, from: o.from, to: o.to, mid: o.mid || '', all: !!o.all, att: !!o.att, n: recs.length }); save(); if ($('#inspMain') && IN2.tab === 'report') renderInspMain(); }
    if (mode === 'print') printImgs(imgs, false, 'a4', name); else pdfImgs(imgs, false, name);
    return imgs.length;
  } catch (e) { console.error(e); toast('Алдаа: ' + e.message); }
}

/* ---------- hook the inspection page ---------- */
{ const _rm = renderInspMain;
  renderInspMain = function () {
    const mine = ['info', 'report'].includes(IN2.tab), keep = IN2.tab;
    if (mine) IN2.tab = 'log';
    const stash = IN2.draft && !IN2.draft.id && IN2.tab === 'today' ? IN2.draft.photos : null;
    const r = _rm.apply(this, arguments); IN2.tab = keep; if (stash && IN2.draft && !IN2.draft.id) IN2.draft.photos = stash;
    const el = $('#inspMain'), m = imach(IN2.sel); if (!el || !m) return r;
    if (mine) {
      el.querySelectorAll('[data-itab2]').forEach(b => b.classList.toggle('on', b.dataset.itab2 === keep));
      const h = el.querySelector('.bhead'); while (h && h.nextSibling) h.nextSibling.remove();
      const box = document.createElement('div'); box.innerHTML = keep === 'info' ? eqInfoBody(m) : eqReportBody(m); el.appendChild(box);
      if (keep === 'info') eqBindInfo(el, m); else eqBindReport(el, m);
    } else if (keep === 'today' && IN2.draft) {
      const card = document.createElement('div'); card.className = 'jcard'; card.innerHTML = `<div class="bcard-h">📷 Үзлэгийн зураг <span class="sp"></span><span class="muted" style="font-weight:400;font-size:12px">тайланд хавсрагдана</span></div><div class="jbody" id="eqRecPh">${eqPh(IN2.draft.photos, 'rec:x')}</div>`;
      el.appendChild(card);
    }
    const ov = eqOvh(m); if (ov && ov.st !== 'ok') { const b = document.createElement('div'); b.className = `eq-banner ${ov.st}`; b.innerHTML = `${EQ_ST[ov.st][1]} — ${esc(eqOvhTxt(ov))} <button class="linkbtn" data-eqgo="info">Дэлгэрэнгүй</button>`; const h = el.querySelector('.bhead'); if (h) h.after(b); b.querySelector('[data-eqgo]').addEventListener('click', () => { IN2.tab = 'info'; renderInspMain(); }); }
    return r;
  };
}
/* side list: overhaul flag */
{ const _rs = renderInspSide; renderInspSide = function () { const r = _rs.apply(this, arguments); $$('#iList .jitem[data-id]').forEach(it => { const m = imach(it.dataset.id), o = m && eqOvh(m); if (o && o.st !== 'ok' && !it.querySelector('.eq-flag')) it.insertAdjacentHTML('beforeend', `<span class="eq-flag ${o.st}" title="${esc(eqOvhTxt(o))}">🛠</span>`); }); return r; }; }
/* bell + dashboard: overhaul due, inspections not done after 09:00 */
if (typeof tbAlerts === 'function') { const _ta = tbAlerts; tbAlerts = function () { const A = _ta.apply(this, arguments); try {
  IS().machines.forEach(m => { const o = eqOvh(m); if (o && o.st !== 'ok') A.push({ c: o.st === 'over' ? 'bad' : 'warn', ic: '🛠', t: `${m.name} — их засвар ${o.st === 'over' ? 'хэтэрсэн' : 'ойртсон'}`, s: eqOvhTxt(o), go: () => eqOpen(m.id, 'info') }); });
  const miss = eqMissing(); if (miss.length && new Date().getHours() >= 9) A.push({ c: 'warn', ic: '📋', t: `Өдөр тутмын үзлэг: ${miss.length} тоног бөглөөгүй`, s: miss.slice(0, 3).map(m => m.name).join(', '), go: () => eqAsk(true) });
} catch (e) { } return A; }; }
function eqOpen(id, tab) { IN2.sel = id; IN2.tab = tab || 'today'; IN2.recId = null; if (typeof erpOn === 'function' && erpOn()) erpGo('insp'); else setModule('insp'); renderInsp(); }

/* ---------- 09:00 daily inspection prompt ---------- */
const eqMissing = () => { const t = today(), my = localStorage.getItem('kh-site') || ''; return IS().machines.filter(m => !eqI(m).info.noAsk && (!my || !m.info.site || m.info.site === my) && !IS().recs.some(r => r.mid === m.id && r.date === t)); };
function eqOkRec(m, by) { const I = IS(); I.recs.push({ id: uid(), mid: m.id, date: today(), shift: 'am', res: m.items.map(() => 'ok'), notes: m.items.map(() => ''), concl: 'ok', by: by || S.me || '', chk: '', note: 'Өглөөний асуулгаар — бүгд хэвийн', auto: 1, photos: [] }); }
function eqAsk(force) {
  if ($('#eqAsk')) return; const miss = eqMissing(); if (!miss.length) { if (force) toast('Өнөөдрийн үзлэг бүгд бөглөгдсөн ✓'); return; }
  const P = (typeof people === 'function' ? people() : []).filter(p => p.active !== false).map(p => p.name).filter(Boolean), last = localStorage.getItem('kh-insp-by') || (typeof pName === 'function' && pName(S.me)) || '';
  const d = document.createElement('div'); d.id = 'eqAsk'; d.className = 'skdlg';
  d.innerHTML = `<div class="skbox eq-ask"><div class="si-hd"><h3>☀ Өглөөний үзлэг · ${today()}</h3><button class="btn ghost sm" data-eqx>✕</button></div>
    <p class="muted">Тоног төхөөрөмжүүд хэвийн үү? <b>OK</b> дарвал өдөр тутмын үзлэгийн бүх мөр «хэвийн» гэж бөглөгдөнө. Асуудал байвал <b>Асуудалтай</b> дарж ороод бичнэ.</p>
    <label class="fld">Үзлэг хийсэн<input id="eqAskBy" list="eqAskPl" value="${esc(last)}"></label><datalist id="eqAskPl">${P.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="eq-asklist">${miss.map(m => `<div class="eq-askrow" data-mid="${m.id}"><span class="eq-askn"><b>${esc(m.no)}</b> ${esc(m.name)}<small>${esc(m.model || '')} · ${m.items.length} мөр</small></span><button class="btn sm eq-ok" data-eqok="${m.id}">✓ OK</button><button class="btn sm ghost eq-bad" data-eqbad="${m.id}">⚠ Асуудалтай</button></div>`).join('')}</div>
    <div class="addrow"><button class="btn primary" id="eqAllOk">✓ Бүгд хэвийн — OK</button><button class="btn ghost" id="eqLater">30 минутын дараа</button></div></div>`;
  document.body.appendChild(d);
  const by = () => { const v = d.querySelector('#eqAskBy').value.trim(); if (v) localStorage.setItem('kh-insp-by', v); return v; };
  const done = () => { if (!d.querySelector('.eq-askrow')) { d.remove(); localStorage.setItem('kh-insp-ask', today()); toast('Өнөөдрийн үзлэг бүртгэгдлээ ✓'); } };
  d.querySelectorAll('[data-eqok]').forEach(b => b.addEventListener('click', () => { const m = imach(b.dataset.eqok); if (!by()) { toast('Үзлэг хийсэн хүний нэрийг бичнэ үү'); return; } eqOkRec(m, by()); save(); b.closest('.eq-askrow').remove(); done(); try { renderInspSide(); } catch (e) { } }));
  d.querySelectorAll('[data-eqbad]').forEach(b => b.addEventListener('click', () => { by(); localStorage.setItem('kh-insp-snooze', String(Date.now() + 15 * 60e3)); d.remove(); eqOpen(b.dataset.eqbad, 'today'); setTimeout(() => { const s = $('#ir_by'); if (s && localStorage.getItem('kh-insp-by')) { if (![...s.options].some(o => o.value === localStorage.getItem('kh-insp-by'))) s.insertAdjacentHTML('afterbegin', `<option>${esc(localStorage.getItem('kh-insp-by'))}</option>`); s.value = localStorage.getItem('kh-insp-by'); } }, 80); }));
  d.querySelector('#eqAllOk').addEventListener('click', () => { if (!by()) { toast('Үзлэг хийсэн хүний нэрийг бичнэ үү'); return; } d.querySelectorAll('.eq-askrow').forEach(r => eqOkRec(imach(r.dataset.mid), by())); save(); d.querySelectorAll('.eq-askrow').forEach(r => r.remove()); done(); try { renderInspSide(); } catch (e) { } });
  d.querySelector('#eqLater').addEventListener('click', () => { localStorage.setItem('kh-insp-snooze', String(Date.now() + 30 * 60e3)); d.remove(); });
  d.querySelector('[data-eqx]').addEventListener('click', () => { localStorage.setItem('kh-insp-snooze', String(Date.now() + 60 * 60e3)); d.remove(); });
}
function eqTick() {
  try { const n = new Date(); if (n.getHours() < 9 || n.getHours() >= 20) return; if (localStorage.getItem('kh-insp-ask') === today()) return; if (+localStorage.getItem('kh-insp-snooze') > Date.now()) return; if (S.inspAsk === false) return; eqAsk(false); } catch (e) { }
}
setInterval(eqTick, 60e3); setTimeout(eqTick, 4000);
