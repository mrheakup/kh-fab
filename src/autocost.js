/* ================= Kh International — үнийн саналын автомат дүн шинжилгээ, өртгийн тооцоо =================
   Үнийн санал оруулангуут: мөр бүрийг уншиж (марк, зузаан, хэмжээ, кг/тонн/м², ажлын төрөл, хүргэлт, туслан гүйцэтгэгч) →
   материал (кг × марк бүрийн үнэ), хэрэглээний материал (гагнуурын цаг, будах талбайн норм), ажиллах хүч (scope-ын үе шат × тариф),
   тээвэр, гадны ажил → өртөг, ашиг, margin, мөр бүрийн ашиг, эрсдэл. Үр дүн нь үнийн саналын «Дотоод тооцоо»-нд «автомат» мөр болж орно. */
const AN_DEF = { matPctOfPrice: 70, transPct: 85, outsrcPct: 85, wireKgH: 1.0, wireP: 9500, gasM3H: 0.6, gasP: 8500, discH: 0.5, discP: 3500, m2PerKg: 0.026, paintLm2: 0.35, paintP: 35000, abrKgM2: 25, abrP: 1200, minMargin: 15, whtLo: 20, whtHi: 80 };
const anNorm = () => Object.assign({}, AN_DEF, S.anNorm || {});
const AN_NORMS = [['matPctOfPrice', 'Хэмжээгүй материалын мөр: өртөг = үнийн %'], ['transPct', 'Хүргэлтийн өртөг = үнийн %'], ['outsrcPct', 'Гадны (туслан) ажлын өртөг = үнийн %'], ['wireKgH', 'Гагнуурын утас, кг / гагнуурын цаг'], ['wireP', 'Гагнуурын утас, ₮/кг'], ['gasM3H', 'Хамгаалалтын хий, м³ / цаг'], ['gasP', 'Хий, ₮/м³'], ['discH', 'Зүсэх, өнгөлөх диск, ш / цаг'], ['discP', 'Диск, ₮/ш'], ['m2PerKg', 'Будах талбай, м² / кг ган (талбай өгөөгүй үед)'], ['paintLm2', 'Будаг, л / м² (бүх давхаргад)'], ['paintP', 'Будаг, ₮/л'], ['abrKgM2', 'Элс (абразив), кг / м²'], ['abrP', 'Элс, ₮/кг'], ['minMargin', 'Доод margin, % (анхааруулга)'], ['whtLo', 'Гагнуурын цаг / тонн — доод'], ['whtHi', 'Гагнуурын цаг / тонн — дээд']];
const AN_GRADE = [[/hardox\s*500/i, 'Hardox 500'], [/hardox\s*450/i, 'Hardox 450'], [/hardox\s*400/i, 'Hardox 400'], [/hardox/i, 'Hardox 450'], [/Q\s*460/i, 'Q460C'], [/Q\s*420/i, 'Q420B'], [/Q\s*390/i, 'Q390B'], [/Q\s*355|S\s*355|09Г2С|Q\s*350/i, 'Q355B'], [/Q\s*345/i, 'Q345B'], [/Q\s*235|S\s*235|Ст\s*3|\bA36\b/i, 'Q235B'], [/\b304\b|нерж|stainless|зэвэрдэггүй/i, 'Зэвэрдэггүй 304'], [/алюмин|alumin|\b5083\b|\b6061\b|хөнгөн цагаан/i, 'Хөнгөн цагаан 5083'], [/цайрдсан хуудас|galvani[sz]ed sheet/i, 'Цайрдсан']];
const AN_RE = { trans: /deliver|хүргэлт|хүргэх|тээвэр|transport|freight|logistic|ачилт/i, sub: /galvani[sz]ing|hot.?dip|цайрдах|цайрдалт|outsourc|subcontract|туслан гүйцэтгэ|heat treat|термо|гадны/i,
  paint: /будаг|будах|paint|coat|элс|blast|primer|грунт/i, mat: /материал|material|supply|\bplate|хавтан|steel|\bган\b|sheet|лист|труба|pipe|\bbeam|профиль|channel|angle|швеллер|уголок|двутавр|hardox|Q\d{3}|S\d{3}/i,
  work: /cutting|зүсэлт|weld|гагнуур|угсралт|assembl|fabricat|хийцлэл|machin|токар|bend|нугал|labou?r|ажлын хөлс|install|суурилуул|repair|засвар|ndt|inspection|engineering|drawing|зураг/i };
const anMat = g => { const M = S.materials || []; return M.find(m => m.name === g) || M.find(m => g && lc(m.name).startsWith(lc(g).split(' ')[0])) || null; };
function anParse(l) {
  const d = String(l.d || ''), u = lc(String(l.u || '')).trim(), q = +l.q || 0, g = AN_GRADE.find(([re]) => re.test(d));
  const thk = +((d.match(/(?:\bt\s*=?\s*|δ\s*|\b)(\d{1,3}(?:[.,]\d)?)\s*(?:mm|мм)\b/i) || [])[1] || '').replace(',', '.') || 0;
  const sz = d.match(/(\d{3,5})\s*[x×*хX]\s*(\d{3,5})/), grade = g ? g[1] : '', rho = (anMat(grade) || {}).rho || 7.85;
  let kg = 0, how = '';
  if (/^(kg|кг)\.?$/.test(u)) { kg = q; how = 'кг'; } else if (/^(t|tn|тн|тонн|ton|tons|mt)\.?$/.test(u)) { kg = q * 1000; how = 'тонн'; }
  else { const m = d.match(/(\d+(?:[.,]\d+)?)\s*(kg|кг|tons?|тонн|тн)\b/i); if (m) { kg = +m[1].replace(',', '.') * (/т|ton/i.test(m[2]) ? 1000 : 1) * (/^(pcs|ш|ea|sheet|лист|ширхэг)$/.test(u) ? q || 1 : 1); how = 'мөрөнд жин'; } }
  if (!kg && thk) { if (/^(m2|м2|м²|m²|sqm|кв\.?м)\.?$/.test(u)) { kg = q * thk * rho; how = 'м² × зузаан'; } else if (sz) { kg = (+sz[1]) * (+sz[2]) / 1e6 * thk * rho * (q || 1); how = 'хэмжээ × зузаан'; } }
  const kind = AN_RE.trans.test(d) ? 'trans' : AN_RE.sub.test(d) ? 'sub' : (g || (AN_RE.mat.test(d) && !AN_RE.work.test(d.replace(AN_RE.mat, '')))) && !/labou?r|ажлын хөлс/i.test(d) ? 'mat' : AN_RE.paint.test(d) ? 'paint' : 'work';
  return { kind, grade, thk, kg: Math.round(kg * 10) / 10, how, area: AN_RE.paint.test(d) && /^(m2|м2|м²|m²|sqm)\.?$/.test(u) ? q : 0 };
}
const anU = u => { u = lc(String(u || '')).replace(/\.$/, ''); return /^(кг|kg)$/.test(u) ? 'kg' : /^(л|l|литр|ltr)$/.test(u) ? 'l' : /^(ш|ширхэг|pcs|ea|шт)$/.test(u) ? 'pc' : u; };
const anCat = (re, name, unit, price, q) => { try { const c = CAT().find(x => re.test(x.name) && anU(x.unit) === anU(unit) && +x.price > 0); if (c) return { name: c.name, unit: c.unit || unit, price: netPrice(c, q) || price }; } catch (e) { } return { name, unit, price }; };
function anAnalyze(job) {
  jx(job); const q = job.quote, N = anNorm(), sc = job.scope, L = (q.lines || []).filter(l => !l.src), nest = (q.mats || []).some(r => r.auto === 1);
  const rows = L.map((l, i) => Object.assign({ i, l, p: (+l.p || 0) * (+l.q || 0), cost: 0, parts: [] }, anParse(l)));
  const mats = [], cons = [], other = []; let trans = 0;
  rows.forEach(r => {
    if (r.kind === 'mat' && !nest) { const m = anMat(r.grade || 'Q235B'), pk = +((m || {}).price) || 4000;
      if (r.kg) { r.cost = r.kg * pk; r.parts.push(`${nf(r.kg, 0)} кг × ${money(pk)}`); mats.push({ name: `${r.grade || (m ? m.name : 'Ган')}${r.thk ? ' ' + r.thk + 'мм' : ''} · ${r.l.d.slice(0, 48)}`, qty: r.kg, unit: 'кг', kgu: 1, price: pk, note: `автомат: ${r.how}`, auto: 2 }); }
      else { r.cost = r.p * N.matPctOfPrice / 100; r.est = 1; r.parts.push(`үнийн ${N.matPctOfPrice}%`); mats.push({ name: r.l.d.slice(0, 60), qty: 1, unit: 'багц', kgu: 0, price: Math.round(r.cost), note: `автомат: хэмжээ алга — үнийн ${N.matPctOfPrice}%`, auto: 2 }); } }
    else if (r.kind === 'trans') { r.cost = r.p * N.transPct / 100; trans += r.cost; r.parts.push(`үнийн ${N.transPct}%`); }
    else if (r.kind === 'sub') { r.cost = r.p * N.outsrcPct / 100; r.parts.push(`гадны ажил ${N.outsrcPct}%`); other.push({ name: r.l.d.slice(0, 60), qty: 1, unit: 'багц', price: Math.round(r.cost), note: 'автомат: туслан гүйцэтгэгч', auto: 2 }); }
  });
  const steelKg = rows.reduce((a, r) => a + (r.kind === 'mat' ? r.kg : 0), 0) + (nest ? (q.mats || []).filter(r => r.auto === 1).reduce((a, r) => a + (+r.qty || 0) * (/кг/.test(r.unit) ? 1 : 0), 0) : 0);
  const wH = sc.stages.filter(s => /гагнуур|хийцлэл|угсралт|наплавк|weld/i.test(s.name)).reduce((a, s) => a + (+s.hours || 0) * Math.max(1, +s.people || 1), 0);
  const paintOn = rows.some(r => r.kind === 'paint') || (job.ops || []).includes('blast'), area = rows.reduce((a, r) => a + r.area, 0) || (paintOn ? steelKg * N.m2PerKg : 0), blast = /элс|blast|abras/i.test(L.map(l => l.d).join(' ')) || (job.ops || []).includes('blast');
  const add = (o, qty, why, op) => { if (!(qty > 0)) return; cons.push({ name: o.name, qty: Math.round(qty * 10) / 10, unit: o.unit, price: o.price, note: `автомат: ${why}`, auto: 2, _op: op }); };
  if (wH > 0) { add(anCat(/гагнуурын утас|сварочн|welding wire|MIG wire|ER70|ER-70|СВ-08/i, 'Гагнуурын утас ER70S-6 Ø1.2', 'кг', N.wireP, q), wH * N.wireKgH, `${nf(wH, 0)} гагнуурын цаг × ${N.wireKgH} кг`, 'weld'); add({ name: 'Хамгаалалтын хий (Ar/CO₂)', unit: 'м³', price: N.gasP }, wH * N.gasM3H, `${nf(wH, 0)} цаг × ${N.gasM3H} м³`, 'weld'); add(anCat(/(зүсэх|өнгөлөх|огтлох).*диск|cutting disc|grinding disc|flap disc/i, 'Зүсэх, өнгөлөх диск 125мм', 'ш', N.discP, q), wH * N.discH, `${nf(wH, 0)} цаг × ${N.discH} ш`, 'weld'); }
  if (area > 0) { add(anCat(/будаг|paint|эмаль|грунт/i, 'Будаг (праймер + өнгөлгөө)', 'л', N.paintP, q), area * N.paintLm2, `${nf(area, 1)} м² × ${N.paintLm2} л`, 'blast'); if (blast) add({ name: 'Элс / абразив', unit: 'кг', price: N.abrP }, area * N.abrKgM2, `${nf(area, 1)} м² × ${N.abrKgM2} кг`, 'blast'); }
  return { rows, mats, cons, other, trans: Math.round(trans), steelKg, wH, area, nest };
}
/* writes the automatic rows into the internal costing (manual rows stay; nesting rows win for plate) */
function anApply(job, A) {
  A = A || anAnalyze(job); const q = job.quote;
  q.mats = (q.mats || []).filter(r => r.auto !== 2).concat(A.nest ? [] : A.mats);
  q.cons = (q.cons || []).filter(r => r.auto !== 2).concat(A.cons.map(({ _op, ...r }) => r));
  q.other = (q.other || []).filter(r => r.auto !== 2).concat(A.other);
  if (!q.transManual) q.trans = A.trans;
  q.noCost = false; let c = null; try { c = quoteCalc(job); } catch (e) { }
  q.auto = { date: today(), cost: c ? Math.round(c.cost) : 0, net: c ? Math.round(c.net) : 0, margin: c ? Math.round(c.marginPct * 10) / 10 : 0, kg: Math.round(A.steelKg), wH: Math.round(A.wH) };
  jobLog(`Автомат өртгийн тооцоо: өртөг ${money(q.auto.cost)} ₮, margin ${q.auto.margin}%${A.steelKg ? `, ган ${nf(A.steelKg, 0)} кг` : ''}`, job); save(); return q.auto;
}
/* risks a person should look at before sending / accepting */
function anRisks(job, A, c) {
  const q = job.quote, N = anNorm(), R = [], add = (lvl, t) => R.push([lvl, t]);
  if (c.net > 0 && c.marginPct < 0) add('bad', `Алдагдалтай: өртөг ${money(c.cost)} ₮ > үнэ ${money(c.net)} ₮`); else if (c.net > 0 && c.marginPct < N.minMargin) add('warn', `Margin ${nf(c.marginPct, 1)}% — доод хэмжээ ${N.minMargin}%-иас бага`);
  const np = A.rows.filter(r => !(+r.l.p > 0)); if (np.length) add('warn', `${np.length} мөр үнэгүй: ${np.slice(0, 3).map(r => r.l.d.slice(0, 30)).join('; ')}`);
  const est = A.rows.filter(r => r.est); if (est.length) add('info', `${est.length} материалын мөрөнд марк/зузаан/хэмжээ алга — өртгийг үнийн ${N.matPctOfPrice}%-аар тооцов. Зураг, BOM-оос жинг шалгана уу.`);
  const ng = A.rows.filter(r => r.kind === 'mat' && r.kg && !anMat(r.grade || 'Q235B')); if (ng.length) add('info', `«${ng[0].grade || 'ган'}» маркын кг үнэ тохиргоонд алга — 4 000 ₮/кг-аар тооцов (Лазер өрөлт → Материал).`);
  if (A.steelKg > 200 && A.wH > 0) { const wt = A.wH / (A.steelKg / 1000); if (wt < N.whtLo) add('warn', `Гагнуурын цаг ${nf(wt, 0)} цаг/тонн — ердийн ${N.whtLo}–${N.whtHi}-аас бага: ажлын цагийг дутуу тооцсон байж магадгүй`); else if (wt > N.whtHi) add('info', `Гагнуурын цаг ${nf(wt, 0)} цаг/тонн — ердийнхөөс их (нарийн хийц бол хэвийн)`); }
  if (A.steelKg > 200 && !A.wH && (job.ops || []).includes('weld')) add('warn', 'Гагнуур байгаа ч үе шатанд гагнуурын цаг алга');
  if (!(job.scope.stages || []).some(s => +s.hours > 0)) add('warn', 'Хамрах хүрээнд ажлын цаг алга — ажиллах хүчний өртөг 0');
  if (!(+q.rate > 0) && !Object.values(q.rates || {}).some(v => +v > 0)) add('bad', 'Цагийн тариф тохируулаагүй (Тохиргоо → Тариф)');
  if (q.date && +q.valid && addDays(q.date, +q.valid) < today() && isQ(job)) add('info', `Үнийн саналын хүчинтэй хугацаа ${addDays(q.date, +q.valid)}-нд дууссан`);
  if (!(+q.vat > 0)) add('info', 'НӨАТ 0% — зөв эсэхийг шалгана уу');
  const due = job.due, end = Math.max(0, ...job.scope.stages.map(s => (+s.start || 1) + (+s.dur || 1) - 1)); if (due && job.scope.start && addDays(job.scope.start, end) > due) add('warn', `Үе шатуудын нийт хугацаа (${end} өдөр) захиалагчийн хугацаанаас (${due}) хэтэрнэ`);
  const pay = String(q.pay || (q.qf && q.qf.pay) || ''); if (c.net > 20e6 && pay && !/урьдчилгаа|advance|\d+\s*%/i.test(pay)) add('info', 'Том дүнтэй ажил — урьдчилгаа төлбөрийн нөхцөл алга');
  return R;
}
/* labour, consumables and equipment are spread over the lines they belong to, so every line shows its own margin */
function anLineMargins(job, A, c) {
  const rows = A.rows.map(r => Object.assign({}, r, { lab: 0 })), work = rows.filter(r => r.kind === 'work' || r.kind === 'paint'), opOf = n => (OP_KEYS.find(([k]) => (OP_WORK.find(x => x[0] === k) || [0, []])[1].includes(n)) || OP_KEYS.find(([, re]) => re.test(n)) || [''])[0];
  let rest = 0; const byOp = (op, v) => { const re = (OP_KEYS.find(x => x[0] === op) || [])[1], r = re && work.find(w => re.test(w.l.d)); if (r) r.lab += v; else rest += v; };
  c.labor.forEach((lb, i) => { if (lb.cost) byOp(opOf(lb.name), lb.cost); });
  A.cons.forEach(x => byOp(x._op, x.qty * x.price));
  const manual = (c.cons - A.cons.reduce((a, x) => a + x.qty * x.price, 0)) + c.equip + c.other - A.other.reduce((a, x) => a + x.price, 0) + c.scrap; rest += Math.max(0, manual);
  rows.forEach(r => { r.tot = r.cost + r.lab; r.m = r.p ? (r.p - r.tot) / r.p * 100 : null; });
  return { rows, rest };
}
function anCardHTML(job) {
  if (job.parent) return ''; const q = job.quote; if (!(q.lines || []).filter(l => !l.src).length) return '';
  const A = anAnalyze(job), c = quoteCalc(job), R = anRisks(job, A, c), LM = anLineMargins(job, A, c), applied = !!q.auto, N = anNorm(), mc = c.marginPct;
  const seg = [['Материал', c.mat + c.scrap, '#7c5cff'], ['Хэрэглээний', c.cons, '#f79009'], ['Ажиллах хүч', c.laborTotal, '#2e90fa'], ['Тоног', c.equip, '#15b79e'], ['Тээвэр', c.trans, '#98a2b3'], ['Гадны / бусад', c.other, '#ee46bc']].filter(x => x[1] > 0), tot = seg.reduce((a, x) => a + x[1], 0) || 1;
  return `<div class="jcard an-card${applied ? '' : ' an-new'}" id="anCard"><div class="bcard-h">🤖 Автомат дүн шинжилгээ, өртгийн тооцоо<span class="sp"></span>${applied ? `<span class="note" style="margin:0">тооцоолсон ${esc(q.auto.date)}</span>` : ''}<button class="btn sm ${applied ? '' : 'primary'}" id="anRun">⚡ ${applied ? 'Дахин тооцоолох' : 'Өртгийг тооцоолж хэрэглэх'}</button><button class="btn sm ghost" id="anNormBtn">Норм</button></div>
    <div class="jbody">
      ${applied ? '' : '<div class="mf-info">Дээрх мөрүүдээс материал, хэрэглээний материал, тээвэр, гадны ажлыг тооцоолсон (доорх урьдчилсан дүн). «Өртгийг тооцоолж хэрэглэх» дарахад «Дотоод тооцоо»-нд «автомат» мөр болж орно — гараар оруулсан мөр устахгүй.</div>'}
      <div class="an-k">${[['Үнийн санал (НӨАТ-гүй)', money(c.net)], ['Тооцоолсон өртөг', money(c.cost)], ['Ашиг', money(c.profit), c.profit < 0 ? 'bad' : ''], ['Ашгийн %', nf(mc, 1) + '%', mc < 0 ? 'bad' : mc < N.minMargin ? 'warn' : 'ok'], ['Ган', A.steelKg ? nf(A.steelKg, 0) + ' кг' : '—'], ['Ажлын цаг', nf(c.laborH, 0) + ' ц', ''], ['Гагнуурын цаг', A.wH ? nf(A.wH, 0) + ' ц' : '—']].map(([k, v, cl]) => `<div class="${cl || ''}"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="an-bar">${seg.map(([n, v, col]) => `<i style="width:${v / tot * 100}%;background:${col}" title="${n}: ${money(v)} ₮ (${Math.round(v / tot * 100)}%)"></i>`).join('')}</div>
      <div class="ds-leg">${seg.map(([n, v, col]) => `<span><i style="background:${col}"></i>${n} ${Math.round(v / tot * 100)}% · ${money(v)}</span>`).join('')}</div>
      ${R.length ? `<div class="an-risk">${R.map(([l, t]) => `<div class="${l}">${l === 'bad' ? '⛔' : l === 'warn' ? '⚠' : 'ℹ'} ${esc(t)}</div>`).join('')}</div>` : '<div class="mf-ok">✓ Онцгой эрсдэл илэрсэнгүй</div>'}
      <details class="an-lines"${c.marginPct < N.minMargin ? ' open' : ''}><summary>Мөр бүрийн ашиг (${LM.rows.length} мөр)</summary><div class="tblwrap"><table class="dt"><thead><tr><th>Мөр</th><th>Төрөл</th><th class="r">Үнэ</th><th class="r">Материал / гадны</th><th class="r">Ажил + хэрэглээ</th><th class="r">Ашиг</th><th class="r">Ашгийн %</th></tr></thead><tbody>
        ${LM.rows.map(r => `<tr><td>${esc(r.l.d.slice(0, 70))}${r.parts.length ? `<div class="sub">${esc(r.parts.join(' · '))}</div>` : ''}</td><td>${{ mat: 'Материал', trans: 'Хүргэлт', sub: 'Гадны ажил', paint: 'Будаг', work: 'Ажил' }[r.kind]}</td><td class="r num">${money(r.p)}</td><td class="r num">${r.cost ? money(r.cost) : ''}</td><td class="r num">${r.lab ? money(r.lab) : ''}</td><td class="r num ${r.p - r.tot < 0 ? 'rp-neg' : ''}">${money(r.p - r.tot)}</td><td class="r num ${r.m != null && r.m < N.minMargin ? 'rp-neg' : ''}">${r.m == null ? '' : nf(r.m, 0) + '%'}</td></tr>`).join('')}
        ${LM.rest > 1 ? `<tr><td><i>Аль ч мөрөнд хамаарахгүй өртөг</i><div class="sub">мөрөнд нэрлэгдээгүй үе шатны ажил, тоног, хаягдал, гараар нэмсэн хэрэглээ</div></td><td></td><td></td><td></td><td class="r num">${money(LM.rest)}</td><td class="r num rp-neg">−${money(LM.rest)}</td><td></td></tr>` : ''}</tbody></table></div></details>
      <div class="an-norm" id="anNorm" hidden><p class="note">Нормыг өөрчилвөл бүх шинэ тооцоонд хэрэглэгдэнэ.</p><div class="jgrid">${AN_NORMS.map(([k, l]) => fldIn('ann_' + k, l, N[k], { num: 1 })).join('')}</div><button class="btn sm ghost" id="anNormReset">Анхны утга</button></div>
    </div></div>`;
}
function anBind(el, job, re) {
  const b = el.querySelector('#anRun'); if (b) b.addEventListener('click', () => { const r = anApply(job); toast(`Өртөг ${money(r.cost)} ₮ · margin ${r.margin}%`); re(); });
  const nb = el.querySelector('#anNormBtn'); if (nb) nb.addEventListener('click', () => { const n = el.querySelector('#anNorm'); n.hidden = !n.hidden; });
  AN_NORMS.forEach(([k]) => { const f = el.querySelector('#ann_' + k); if (f) f.addEventListener('change', () => { S.anNorm = Object.assign({}, S.anNorm || {}, { [k]: +f.value || 0 }); save(); }); });
  const rs = el.querySelector('#anNormReset'); if (rs) rs.addEventListener('click', () => { S.anNorm = {}; save(); re(); });
  const tr = el.querySelector('#q_trans'); if (tr) tr.addEventListener('change', () => { job.quote.transManual = true; });
}
/* on the quotation page, above the exports */
{ const _rq = renderJQuote; renderJQuote = function (el, job) { _rq(el, job); try { const h = anCardHTML(job); if (!h) return; const ex = el.querySelector('.exports'); const w = document.createElement('div'); w.innerHTML = h; const card = w.firstElementChild; if (ex) ex.parentNode.insertBefore(card, ex.nextSibling); else el.prepend(card); anBind(el, job, () => renderJQuote(el, job)); } catch (e) { console.error(e); } }; }
