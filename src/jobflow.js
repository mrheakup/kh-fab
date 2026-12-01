/* ================= Kh International — job flow after the quotation becomes a job =================
   1. Stage-gate control: Contract → Drawing approval → Material → Cutting → Welding → Painting → QC → Delivery →
      Invoice → Payment. Each gate has an owner, a due date and evidence; a gate is passed in order (skipping one
      needs a reason that goes to the job log). Overdue gates show in the bell.
   2. Job auto-setup: one dialog → scope stages, manufacturing order + routing, ITP/QC plan, gate dates/owners,
      then purchasing (buyDlg) or nesting.
   3. MDR dossier: one PDF — cover + index, gate record, material traceability, material certificates, WPS,
      QC reports, NCRs, photos, drawings, acceptance act, delivery docket (ISO 9001 §7.5, §8.5.2, §8.6). */
const JG = [
  ['contract', 'Гэрээ / захиалга', 'Захиалагчийн PO, гэрээ, урьдчилгаа'],
  ['dwg', 'Зураг батлах', 'Захиалагчаар баталгаажуулсан зураг, хувилбар'],
  ['mat', 'Материал бэлэн', 'Худалдан авалт ирсэн, агуулахаас олгосон, гэрчилгээ'],
  ['cut', 'Зүсэлт', 'Өрөлт, лазер зүсэлт, нугалалт'],
  ['weld', 'Угсралт, гагнуур', 'WPS-ийн дагуу угсралт, гагнуур'],
  ['paint', 'Будаг', 'Гадаргуу бэлтгэл, будаг, DFT'],
  ['qc', 'Чанарын шалгалт', 'Хэмжээс, VT/NDT, эцсийн шалгалт'],
  ['deliv', 'Хүлээлгэх', 'Савлагааны жагсаалт, хүлээн авалтын акт'],
  ['inv', 'Нэхэмжлэх', 'Нэхэмжлэх илгээсэн'],
  ['pay', 'Төлбөр', 'Бүрэн төлөгдсөн']];
const jgName = k => (JG.find(g => g[0] === k) || [k, k])[1];
const JG_RX = { cut: /зүс|лазер|таслал|нугал|gouging|cut|laser|bend/i, weld: /гагна|гагнуур|угсра|weld|assembl|наплавк|засвар/i, paint: /будаг|paint|blast|элс|грунт/i, qc: /чанар|qc|ndt|шалгалт/i, deliv: /савлагаа|ачилт|хүлээлгэ|хүргэлт/i };
function jgOf(job) {
  const G = job.gates = job.gates && typeof job.gates === 'object' ? job.gates : {};
  JG.forEach(([k]) => { if (!G[k]) G[k] = { own: '', due: '', done: '', by: '', note: '', skip: false }; });
  return G;
}
/* scope stages matching a gate (by name) */
const jgStages = (job, k) => { const rx = JG_RX[k]; return rx && job.scope && Array.isArray(job.scope.stages) ? job.scope.stages.filter(s => rx.test(s.name || '')) : []; };
const jgStageEnd = (job, s) => { const st = (job.scope && job.scope.start) || job.created || today(); return addDays(st, Math.max(0, (+s.start || 1) - 1 + Math.max(1, +s.dur || 1) - 1)); };
/* gates that do not apply to this job (no painting, no welding…) */
function jgNA(job, k) {
  if (!['cut', 'weld', 'paint'].includes(k)) return false;
  const ops = job.ops || [], st = jgStages(job, k);
  if (st.length) return false;
  if (k === 'cut') return ops.length ? !ops.some(o => ['laser', 'bend'].includes(o)) : false;
  if (k === 'weld') return ops.length ? !ops.some(o => ['weld', 'repair'].includes(o)) : false;
  if (k === 'paint') return ops.length ? !ops.includes('blast') : !(job.scope && /будаг|paint/i.test(job.scope.incl || ''));
  return false;
}
/* evidence found in the program: [text, strong] — strong evidence passes the gate automatically */
function jgEvidence(job, k) {
  try {
    if (k === 'contract') { const q = job.quote || {}; return q.no ? [`Үнийн санал ${q.no} батлагдсан`, false] : null; }
    if (k === 'dwg') { const F = (job.files || []).filter(f => jfIsPdf(f) || /\.(dxf|dwg|step|stp)$/i.test(f.name)); return F.length ? [`${F.length} зураг хавсаргасан`, false] : null; }
    if (k === 'mat') {
      const P = typeof jobPOs === 'function' ? jobPOs(job) : [], open = P.filter(p => !['recv', 'closed', 'cancel'].includes(p.status));
      const out = stkMoves().filter(m => m.job === job.id && m.type === 'out').length;
      if (P.length && !open.length) return [`${P.length} PO бүрэн ирсэн${out ? `, ${out} олголт` : ''}`, true];
      if (out) return [`агуулахаас ${out} удаа олгосон${open.length ? ` · ${open.length} PO хүлээгдэж буй` : ''}`, !open.length];
      return open.length ? [`${open.length} PO хүлээгдэж буй`, false] : null;
    }
    if (['cut', 'weld', 'paint'].includes(k)) {
      const st = jgStages(job, k), done = st.length && st.every(s => +s.pct >= 100);
      if (k === 'cut' && (job.trace || []).length && !st.length) return [`${job.trace.length} зүсэлтийн бүртгэл`, true];
      if (st.length) return [`${st.map(s => s.name).join(', ')} · ${Math.round(st.reduce((a, s) => a + (+s.pct || 0), 0) / st.length)}%`, !!done];
      if (k === 'paint') { const Q = qcs().filter(q => q.job === job.id && q.type === 'DFT' && q.res === 'pass'); if (Q.length) return [`DFT шалгалт тэнцсэн (${Q[0].no})`, true]; }
      return null;
    }
    if (k === 'qc') {
      const Q = qcs().filter(q => q.job === job.id), fin = Q.find(q => q.type === 'FINAL' && q.res === 'pass'), open = Q.filter(q => !q.res).length, bad = Q.filter(q => q.res === 'fail').length;
      const N = ncrs().filter(n => n.job === job.id && n.st !== 'closed').length;
      if (!Q.length) return null;
      return [`${Q.length} шалгалт${open ? ` · ${open} хүлээгдэж буй` : ''}${bad ? ` · ${bad} тэнцээгүй` : ''}${N ? ` · ${N} NCR нээлттэй` : ''}${fin ? ` · эцсийн ${fin.no} тэнцсэн` : ''}`, !!fin && !N];
    }
    if (k === 'deliv') { if (job.dock && job.dock.issued) return [`Савлагааны жагсаалт ${job.dock.no || ''} · ${job.dock.issued}`, true]; if (job.acc && job.acc.done) return [`Акт ${job.acc.done}`, true]; return null; }
    if (k === 'inv') { const s = jobInvSum(job); return s.n ? [`${s.n} нэхэмжлэх · ${money(s.inv)} ₮`, true] : null; }
    if (k === 'pay') { const s = jobInvSum(job); if (!s.n) return null; return [`Төлсөн ${money(s.paid)} / ${money(s.inv)} ₮${s.due > 0 ? ` · үлдэгдэл ${money(s.due)} ₮` : ''}`, s.inv > 0 && s.due <= 0.5]; }
  } catch (e) { }
  return null;
}
/* pass gates that have strong evidence (once; a gate opened again by hand stays open) */
function jgSync(job) {
  if (!job || isQ(job)) return; const G = jgOf(job); let ch = 0;
  JG.forEach(([k]) => { const g = G[k]; if (!g.skip && jgNA(job, k) && !g.done && !g._na) { g.skip = true; g._na = 1; g.ev = 'Энэ ажилд хамаарахгүй'; ch++; }
    if (g.done || g.skip || g.reopen) return; const ev = jgEvidence(job, k); if (ev && ev[1]) { g.done = today(); g.by = 'автомат'; g.ev = ev[0]; ch++; jobLog(`Шат: ${jgName(k)} — давсан (${ev[0]})`, job); } });
  return ch;
}
const jgPassed = g => !!(g.done || g.skip);
function jgState(job, k) {
  const G = jgOf(job), g = G[k]; if (g.skip) return ['skip', 'хамаарахгүй'];
  if (g.done) return ['done', 'давсан ' + g.done];
  const i = JG.findIndex(x => x[0] === k), cur = JG.findIndex(([kk]) => !jgPassed(G[kk]));
  if (g.due && g.due < today()) return ['late', `${Math.round((Date.parse(today()) - Date.parse(g.due)) / 864e5)} хоног хэтэрсэн`];
  return i === cur ? ['cur', 'одоогийн шат'] : ['wait', 'хүлээгдэж буй'];
}
/* plan due dates and owners: from the scope stages where they match, else spread from today to the job due date */
function jgPlan(job, force) {
  const G = jgOf(job), st = (job.scope && job.scope.start) || today(), end = job.due && job.due > st ? job.due : addDays(st, 30);
  const span = Math.max(7, Math.round((Date.parse(end) - Date.parse(st)) / 864e5)), W = { contract: 0.03, dwg: 0.12, mat: 0.3, cut: 0.45, weld: 0.7, paint: 0.82, qc: 0.92, deliv: 1 };
  JG.forEach(([k]) => {
    const g = G[k]; if (g.done || g.skip) return;
    if (!g.own || force) g.own = ['contract', 'inv', 'pay'].includes(k) ? (job.owner || '') : g.own || job.owner || '';
    if (g.due && !force) return;
    const S1 = jgStages(job, k);
    if (S1.length && job.scope.stages.some(s => +s.start)) g.due = S1.map(s => jgStageEnd(job, s)).sort().pop();
    else if (W[k] != null) g.due = addDays(st, Math.round(span * W[k]));
    else if (k === 'inv') g.due = addDays(end, 2);
    else if (k === 'pay') g.due = addDays(end, 30);
  });
  if (G.deliv.due && job.due && G.deliv.due > job.due) G.deliv.due = job.due;
  /* gates are passed in order, so a later gate is never due before an earlier one */
  let prev = ''; JG.forEach(([k]) => { const g = G[k]; if (g.done || g.skip || !g.due) return; if (prev && g.due < prev) g.due = prev; prev = g.due; });
}
/* pass / reopen a gate by hand; out of order needs a reason */
function jgPass(job, k) {
  const G = jgOf(job), i = JG.findIndex(x => x[0] === k), prev = JG.slice(0, i).filter(([kk]) => !jgPassed(G[kk]));
  let why = '';
  if (prev.length) { why = prompt(`Өмнөх шат дуусаагүй байна: ${prev.map(p => p[1]).join(', ')}.\nШалтгаанаа бичээд үргэлжлүүлнэ үү (ажлын түүхэнд бүртгэгдэнэ):`, ''); if (!why || !why.trim()) return false; }
  const ev = jgEvidence(job, k), g = G[k]; g.done = today(); g.by = S.me ? pName(S.me) || S.me : ''; g.reopen = false; if (ev) g.ev = ev[0];
  jobLog(`Шат: ${jgName(k)} — давсан${why ? ` (дарааллаас гадуур: ${why.trim()})` : ''}`, job); save(); return true;
}
function jgCard(job) {
  jgSync(job); const G = jgOf(job), n = JG.filter(([k]) => jgPassed(G[k])).length, late = JG.filter(([k]) => jgState(job, k)[0] === 'late').length;
  const cur = JG.find(([k]) => !jgPassed(G[k]));
  return `<div class="jcard jg-card" data-v="main"><div class="bcard-h">🚦 Шат дамжлагын хяналт <span class="pill">${n} / ${JG.length}</span>${late ? `<span class="pill late">${late} хэтэрсэн</span>` : ''}<span class="sp"></span>
      <button class="btn sm" id="jgSetup" title="Хамрах хүрээ, үйлдвэрлэлийн захиалга, QC төлөвлөгөө, шатны хугацаа, худалдан авалт — нэг дор">⚡ Ажлыг автоматаар бэлтгэх</button>
      <button class="btn sm ghost" id="jgPlan" title="Шат бүрийн хугацаа, хариуцагчийг ажлын хуваариас дахин тооцох">↻ Хугацаа төлөвлөх</button>
      <button class="btn sm primary" id="jgMdr" title="Гэрчилгээ, мөшгөлт, WPS, QC, NCR, зураг, акт, савлагааны жагсаалт — нэг PDF">📘 MDR багц</button></div>
    <div class="jg-strip">${JG.map(([k, n], i) => { const [s] = jgState(job, k); return `<button class="jg-s jg-${s}" data-jgk="${k}" title="${esc(JG[i][2])}"><i>${s === 'done' ? '✓' : s === 'skip' ? '–' : i + 1}</i><span>${esc(n)}</span></button>`; }).join('')}</div>
    ${cur ? `<p class="jg-next">Одоо: <b>${esc(cur[1])}</b> — ${esc(cur[2])}${G[cur[0]].due ? ` · дуусах <b class="num">${G[cur[0]].due}</b>` : ''}${G[cur[0]].own ? ` · ${esc(pName(G[cur[0]].own))}` : ''}</p>` : '<p class="jg-next">✓ Бүх шат давсан — ажил бүрэн хаагдсан.</p>'}
    <details class="jg-det"${late ? ' open' : ''}><summary>Шат бүрийн хариуцагч, хугацаа, нотолгоо</summary>
    <div class="tblwrap"><table class="dt jg-t"><thead><tr><th>Шат</th><th style="width:170px">Хариуцагч</th><th style="width:140px">Хугацаа</th><th>Нотолгоо / тэмдэглэл</th><th style="width:150px">Төлөв</th><th style="width:120px"></th></tr></thead><tbody>
    ${JG.map(([k, n, d], i) => { const g = G[k], [s, t] = jgState(job, k), ev = jgEvidence(job, k); return `<tr class="jg-r jg-${s}" data-jg="${k}"><td><b>${i + 1}. ${esc(n)}</b><br><small class="muted">${esc(d)}</small></td>
      <td><select data-jgf="own" class="inp">${peopleOpts(g.own, '—')}</select></td><td><input type="date" data-jgf="due" class="inp mono" value="${esc(g.due)}"></td>
      <td><input data-jgf="note" class="inp" value="${esc(g.note)}" placeholder="тэмдэглэл">${ev || g.ev ? `<small class="muted">${esc(ev ? ev[0] : g.ev)}</small>` : ''}</td>
      <td><span class="jg-b jg-${s}">${esc(t)}</span>${g.by ? `<br><small class="muted">${esc(g.by)}</small>` : ''}</td>
      <td>${g.done ? `<button class="btn sm ghost" data-jga="open">Буцааж нээх</button>` : g.skip ? `<button class="btn sm ghost" data-jga="unskip">Хамаарна</button>` : `<button class="btn sm" data-jga="pass">✓ Давсан</button><button class="btn sm ghost" data-jga="skip" title="Энэ ажилд хамаарахгүй">–</button>`}</td></tr>`; }).join('')}
    </tbody></table></div></details></div>`;
}
function jgBind(el, job) {
  const c = el.querySelector('.jg-card'); if (!c) return; const re = () => { save(); renderJobMain(); if (typeof renderJList === 'function') renderJList(); };
  c.querySelector('#jgSetup').addEventListener('click', () => jobSetupDlg(job));
  c.querySelector('#jgPlan').addEventListener('click', () => { jgPlan(job, true); jobLog('Шатны хугацаа, хариуцагч дахин төлөвлөсөн', job); re(); toast('Шат бүрийн хугацааг төлөвлөлөө'); });
  c.querySelector('#jgMdr').addEventListener('click', () => mdrDlg(job));
  c.querySelectorAll('[data-jgk]').forEach(b => b.addEventListener('click', () => { const d = c.querySelector('.jg-det'); d.open = true; const r = c.querySelector(`[data-jg="${b.dataset.jgk}"]`); if (r) { r.classList.add('jg-hi'); r.scrollIntoView({ block: 'nearest' }); setTimeout(() => r.classList.remove('jg-hi'), 1500); } }));
  c.addEventListener('change', e => { const f = e.target.dataset.jgf, r = e.target.closest('[data-jg]'); if (!f || !r) return; const g = jgOf(job)[r.dataset.jg]; g[f] = e.target.value; if (f === 'own') jobLog(`Шат: ${jgName(r.dataset.jg)} — хариуцагч ${pName(g.own) || '—'}`, job); save(); if (f !== 'note') renderJobMain(); });
  c.addEventListener('click', e => { const b = e.target.closest('[data-jga]'), r = b && b.closest('[data-jg]'); if (!r) return; const k = r.dataset.jg, g = jgOf(job)[k], a = b.dataset.jga;
    if (a === 'pass') { if (!jgPass(job, k)) return; }
    else if (a === 'open') { g.done = ''; g.by = ''; g.reopen = true; jobLog(`Шат: ${jgName(k)} — буцааж нээсэн`, job); }
    else if (a === 'skip') { const w = prompt(`«${jgName(k)}» энэ ажилд хамаарахгүй — шалтгаан:`, 'Энэ ажилд хамаарахгүй'); if (w == null) return; g.skip = true; g.note = w; jobLog(`Шат: ${jgName(k)} — хамаарахгүй (${w})`, job); }
    else if (a === 'unskip') { g.skip = false; g._na = 1; jobLog(`Шат: ${jgName(k)} — хамаарна`, job); }
    re(); });
}
/* job main view: the gate card goes first; a job just made from a quote opens the setup dialog once */
{ const _rjm = renderJobMain;
  renderJobMain = function () {
    const r = _rjm.apply(this, arguments);
    try {
      const el = $('#jobsMain'), job = findJob(J.sel);
      if (el && job && !isQ(job) && !J.dash && (!J.tab || J.tab === 'jobs' || J.tab === 'list') && (!J.sub || ['main', 'prod'].includes(J.sub)) && !el.querySelector('.jg-card')) {
        const bar = el.querySelector('.jsub.stepper'), mk = el.querySelector('.mktabs'), at = mk || bar;
        const h = document.createElement('div'); h.innerHTML = jgCard(job); const card = h.firstElementChild;
        if (at) at.after(card); else el.prepend(card);
        if (J.sub === 'prod') card.hidden = true;
        jgBind(el, job);
        if (job._setup) { delete job._setup; save(); setTimeout(() => jobSetupDlg(job), 60); }
      }
    } catch (e) { console.error(e); }
    return r;
  };
}
{ const _q2j = quoteToJob;
  quoteToJob = function (job) { const r = _q2j.apply(this, arguments); try { jgOf(job); job.gates.contract.done = today(); job.gates.contract.by = S.me ? pName(S.me) || S.me : ''; job.gates.contract.ev = `Үнийн санал ${job.quote.no || ''} батлагдсан`; jgPlan(job); job._setup = 1; save(); } catch (e) { } return r; };
}
/* bell: overdue gates of open jobs */
if (typeof tbAlerts === 'function') { const _ta = tbAlerts; tbAlerts = function () { const A = _ta.apply(this, arguments); try {
  topJobs().filter(j => !isQ(j) && j.gates && j.status !== 'given').forEach(j => { const G = jgOf(j); JG.forEach(([k, n]) => { const g = G[k]; if (jgPassed(g) || !g.due || g.due > addDays(today(), 1)) return;
    A.push({ c: g.due < today() ? 'bad' : 'warn', ic: '🚦', t: `${j.no} · ${n} ${g.due < today() ? 'хэтэрсэн' : 'маргааш дуусна'}`, s: `${j.customer || ''} · ${g.due}${g.own ? ' · ' + pName(g.own) : ''}`, go: () => { erpGo('jobs'); J.sel = j.id; J.sub = 'main'; renderJobs(); erpNav(); } }); }); });
} catch (e) { } return A; }; }

/* ---------- ⚡ auto-setup ---------- */
const ITP_FOR = job => { const ops = job.ops || [], txt = typeof quoteText === 'function' ? quoteText(job) : ''; const T = ['VIR', 'DIM'];
  if (!ops.length || ops.some(o => ['weld', 'repair'].includes(o)) || /гагнуур|weld/i.test(txt)) T.push('VT');
  if (ops.includes('ndt') || /\bNDT\b|\bUT\b|\bMT\b|ultrason|үл эвдэх/i.test(txt)) T.push('NDT');
  if (ops.includes('blast') || /будаг|paint|coat|primer|грунт/i.test(txt)) T.push('DFT');
  if (/ачаалл|load test|сорил|proof/i.test(txt)) T.push('FUN');
  T.push('FINAL'); return T; };
function jobSetupDlg(job) {
  jx(job); const SS = (job.scope && job.scope.stages) || [], isDef = SS.length === DEF_STAGES.length && SS.every((s, i) => s.name === DEF_STAGES[i][0]), hasSt = SS.some(s => String(s.name || '').trim()) && !isDef;
  const MO = mos().filter(m => m.job === job.id), QC = qcs().filter(q => q.job === job.id), P = typeof jobPOs === 'function' ? jobPOs(job) : [], parts = jobParts(job), itp = ITP_FOR(job);
  const buyN = typeof buyLines === 'function' ? buyLines(job).length : 0;
  const row = (id, on, t, s, dis) => `<label class="jsu-r${dis ? ' dis' : ''}"><input type="checkbox" id="${id}"${on && !dis ? ' checked' : ''}${dis ? ' disabled' : ''}><span><b>${t}</b><small>${s}</small></span></label>`;
  const d = document.createElement('div'); d.className = 'skdlg';
  d.innerHTML = `<div class="skbox jsu-box"><div class="si-hd"><h3>⚡ Ажлыг автоматаар бэлтгэх — ${esc(job.no)}</h3><button class="btn ghost sm" data-x>✕</button></div>
    <p class="muted">${esc(job.customer || '')}${job.title ? ' · ' + esc(job.title) : ''}${job.due ? ` · дуусах <b class="num">${job.due}</b>` : ''} — үнийн саналаас ажлын бэлтгэлийг нэг дор үүсгэнэ. Аль хэдийн байгааг давхардуулахгүй.</p>
    <label class="fld" style="max-width:220px">Дуусах хугацаа<input type="date" id="su_due" class="inp mono" value="${esc(job.due || '')}"></label>
    <div class="jsu-l">
      ${row('su_sc', !hasSt, '1. Хамрах хүрээ, үе шат', hasSt ? `байгаа ${job.scope.stages.length} үе шат хэвээр (чагтлавал дахин бөглөнө)` : 'үнийн саналын мөрөөс ажлын төрөл, үе шат, цаг')}
      ${row('su_mo', !MO.length, '2. Үйлдвэрлэлийн захиалга (MO) + маршрут', MO.length ? `байгаа: ${MO.map(m => esc(m.no)).join(', ')}` : 'үе шатаас үйлдэл, машин, цаг', MO.length)}
      ${row('su_qc', !QC.length, '3. ITP / чанарын шалгалтын төлөвлөгөө', QC.length ? `байгаа ${QC.length} шалгалт` : itp.map(t => qcT(t)[1]).join(' · '), QC.length)}
      ${row('su_jg', true, '4. Шат дамжлагын хугацаа, хариуцагч', 'Гэрээ → Зураг → Материал → … → Төлбөр')}
      ${row('su_buy', !P.length && buyN > 0, '5. Худалдан авалт', P.length ? `байгаа PO: ${P.map(p => esc(p.no)).join(', ')}` : buyN ? `${buyN} материал, consumable мөр — жагсаалтыг баталгаажуулна` : 'үнийн саналд материал мөр алга', !buyN)}
      ${row('su_nest', false, '6. Партуудыг өрөлтөд ачаалах', parts.length ? `${parts.length} төрөл, ${parts.reduce((a, p) => a + p.qty, 0)} ширхэг` : 'парт алга', !parts.length)}
    </div>
    <div class="si-ft"><button class="btn ghost" data-x>Дараа</button><button class="btn primary" id="su_go">⚡ Бэлтгэх</button></div></div>`;
  document.body.appendChild(d); const $d = s => d.querySelector(s), close = () => d.remove();
  d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', close)); d.addEventListener('click', e => { if (e.target === d) close(); });
  $d('#su_go').addEventListener('click', () => {
    const on = id => { const x = $d('#' + id); return x && x.checked && !x.disabled; }, done = [];
    const due = $d('#su_due').value; if (due && due !== job.due) { job.due = due; jobLog('Дуусах хугацаа: ' + due, job); }
    if (on('su_sc')) { try { scopeFromQuote(job, true); if (!job.scope.stages.some(s => String(s.name || '').trim()) && (job.ops || []).length) stagesAuto(job); done.push(`${job.scope.stages.length} үе шат`); } catch (e) { console.error(e); } }
    let mo = mos().find(m => m.job === job.id);
    if (on('su_mo')) { mo = newMO({ job: job.id, item: job.title || job.no, qty: 1, status: 'plan', due: job.due || '' }); const n = moOpsFromJob(mo); done.push(`${mo.no} (${n} үйлдэл)`); }
    if (on('su_qc')) { const T = ITP_FOR(job); T.forEach(t => { const q = newQC({ type: t, job: job.id, mo: mo ? mo.id : '', item: job.title || '' }); q.date = ''; mfLog(q, 'ITP-ээс төлөвлөсөн'); }); done.push(`ITP: ${T.length} шалгалт`); }
    if (on('su_jg')) { jgPlan(job, true); done.push('шатны хугацаа'); }
    jgSync(job); jobLog(`⚡ Автоматаар бэлтгэсэн: ${done.join(', ') || '—'}`, job); save(); close();
    toast(`⚡ ${done.join(' · ') || 'Өөрчлөлт алга'}`, 4000); renderJobMain(); if (typeof renderJList === 'function') renderJList();
    if (on('su_buy')) setTimeout(() => buyDlg(job), 80); else if (on('su_nest')) loadJobToNest(job);
  });
}

/* ---------- 📘 MDR dossier ---------- */
const MDR_SEC = [['gate', 'Шат дамжлагын бүртгэл', 1], ['trace', 'Материалын мөшгөлт', 1], ['cert', 'Материалын гэрчилгээ (зураг)', 1], ['wps', 'Гагнуурын процедур (WPS / PQR)', 1], ['qc', 'Чанарын шалгалтын тайлангууд', 1], ['ncr', 'Үл тохирлын тайлан (NCR)', 1], ['dwg', 'Зураг (PDF хавсралт)', 0], ['photo', 'Фото баримт', 1], ['acc', 'Хүлээн авалтын акт', 1], ['dock', 'Савлагааны жагсаалт', 1]];
function mdrDlg(job) {
  const Q = qcs().filter(q => q.job === job.id), N = ncrs().filter(n => n.job === job.id), F = job.files || [], W = typeof wpsL === 'function' ? wpsL() : [];
  const R = traceFind(job.no) || {}, heats = new Set([...(job.trace || []).map(t => lc(t.heat || '')), ...((R.MO || []).flatMap(m => (m.mats || []).map(x => lc(x.heat || ''))))].filter(Boolean));
  const C = (S.certs || []).filter(c => heats.has(lc(c.heat || '')));
  const cnt = { gate: JG.length, trace: (R.NT || []).length + (R.C || []).length, cert: C.reduce((a, c) => a + (c.photos || []).length, 0), wps: 0, qc: Q.length, ncr: N.length, dwg: F.filter(jfIsPdf).length, photo: F.filter(jfIsImg).length + ((job.dock && job.dock.photos) || []).length, acc: job.acc && job.acc.done ? 1 : 0, dock: job.dock && job.dock.issued ? 1 : 0 };
  const d = document.createElement('div'); d.className = 'skdlg';
  d.innerHTML = `<div class="skbox jsu-box"><div class="si-hd"><h3>📘 Ажлын баримтын багц (MDR) — ${esc(job.no)}</h3><button class="btn ghost sm" data-x>✕</button></div>
    <p class="muted">Захиалагчид хүлээлгэх чанарын баримтыг нэг PDF болгоно: нүүр хуудас, агуулга, дараа нь сонгосон хэсгүүд. ISO 9001 §7.5, §8.5.2, §8.6.</p>
    <div class="jsu-l">${MDR_SEC.map(([k, n, on]) => k === 'wps' ? `<div class="jsu-r"><input type="checkbox" id="md_wps" ${W.length ? 'checked' : 'disabled'}><span><b>${n}</b><small>${W.length ? W.map(w => `<label class="mdw"><input type="checkbox" data-wps="${w.id}"${(w.job && w.job === job.id) || W.length === 1 ? ' checked' : ''}> ${esc(w.no)} · ${esc(w.process || '')} ${esc(w.mat || '')}</label>`).join('') : 'WPS бүртгэл алга (Инженер → WPS)'}</small></span></div>`
      : `<label class="jsu-r${cnt[k] ? '' : ' dis'}"><input type="checkbox" id="md_${k}"${on && cnt[k] ? ' checked' : ''}${cnt[k] ? '' : ' disabled'}><span><b>${n}</b><small>${cnt[k] ? cnt[k] + (k === 'gate' ? ' шат' : '') : 'алга'}</small></span></label>`).join('')}</div>
    <div class="si-ft"><button class="btn ghost" data-x>Болих</button><button class="btn primary" id="md_go">📘 PDF гаргах</button></div></div>`;
  document.body.appendChild(d); const close = () => d.remove(); d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', close)); d.addEventListener('click', e => { if (e.target === d) close(); });
  d.querySelector('#md_go').addEventListener('click', async () => {
    const on = k => { const x = d.querySelector('#md_' + k); return x && x.checked && !x.disabled; }, wsel = [...d.querySelectorAll('[data-wps]:checked')].map(i => W.find(w => w.id === i.dataset.wps)).filter(Boolean);
    const b = d.querySelector('#md_go'); b.disabled = true; b.textContent = 'Бэлтгэж байна…';
    try { await mdrBuild(job, { on, wsel, Q, N, R, C, F }); close(); } catch (e) { console.error(e); toast('MDR алдаа: ' + e.message); b.disabled = false; b.textContent = '📘 PDF гаргах'; }
  });
}
const mdrLoad = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
/* one photo/scan per A4 page with a caption */
async function mdrImgPage(job, src, cap) {
  const im = await mdrLoad(src); const land = im.naturalWidth > im.naturalHeight * 1.15;
  const url = await pageImg(land, (x, PW, PH) => { const M = 12; x.fillStyle = DC.ink; x.font = `600 3.4px ${DF}`; x.textBaseline = 'alphabetic'; x.fillText(trDoc(`${job.no} · ${cap}`).slice(0, 120), M, M + 2);
    x.strokeStyle = DC.line; x.lineWidth = 0.25; x.beginPath(); x.moveTo(M, M + 4.5); x.lineTo(PW - M, M + 4.5); x.stroke();
    const aw = PW - 2 * M, ah = PH - 2 * M - 14, k = Math.min(aw / im.naturalWidth, ah / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.drawImage(im, M + (aw - w) / 2, M + 8 + (ah - h) / 2, w, h);
    x.fillStyle = DC.mute; x.font = `400 2.4px ${DF}`; x.fillText('Kh International · MDR', M, PH - 6); });
  return { url, land };
}
const mdrPages = (D) => D.pages.map(c => ({ url: c.toDataURL('image/jpeg', 0.92), land: !!D.land }));
async function mdrBuild(job, o) {
  jx(job); const secs = [], add = (title, pages) => { if (pages && pages.length) secs.push({ title, pages }); };
  const G = jgOf(job);
  if (o.on('gate')) { const D = await kdoc({ title: 'ШАТ ДАМЖЛАГЫН ХЯНАЛТЫН БҮРТГЭЛ', sub: `${job.no} · ${today()}` });
    D.kv([['Ажил', job.no], ['Захиалагч', job.customer || '—'], ['Ажлын нэр', job.title || '—'], ['Дуусах хугацаа', job.due || '—']], 2);
    D.table([{ t: '№', w: 8, a: 'c' }, { t: 'Шат', w: 38 }, { t: 'Хариуцагч', w: 30 }, { t: 'Хугацаа', w: 20, m: 1 }, { t: 'Давсан', w: 20, m: 1 }, { t: 'Нотолгоо / тэмдэглэл' }],
      JG.map(([k, n], i) => { const g = G[k]; return { cells: [String(i + 1), n, pName(g.own) || '—', g.due || '—', g.skip ? 'хамаарахгүй' : g.done || '—', [g.ev, g.note, g.by].filter(Boolean).join(' · ')], fill: g.done ? '' : g.skip ? '#f3f6fa' : '#fef3f2' }; }), { fs: 2.7 });
    add('Шат дамжлагын хяналтын бүртгэл', mdrPages(D)); }
  if (o.on('trace')) { const D = await traceDoc(job.no, o.R); add('Материалын мөшгөлт (хайлалтын дугаар)', mdrPages(D)); }
  if (o.on('cert')) { const P = []; for (const c of o.C) for (const p of (c.photos || [])) { try { P.push(await mdrImgPage(job, await attData(p), `Гэрчилгээ · ${c.heat} · ${c.mat} ${c.thk}мм${c.cert ? ' · ' + c.cert : ''}`)); } catch (e) { } } add('Материалын гэрчилгээ (EN 10204 3.1)', P); }
  if (o.wsel.length) { const P = []; for (const w of o.wsel) { P.push(...mdrPages(await wpsDoc(w))); if (w.pqr && (w.pqr.no || w.pqr.res)) { try { P.push(...mdrPages(await pqrDoc(w))); } catch (e) { } } } add('Гагнуурын процедур (WPS / PQR)', P); }
  if (o.on('qc')) { const P = []; for (const q of o.Q.slice().reverse()) P.push(...mdrPages(await qcDoc(q))); add('Чанарын шалгалтын тайлангууд', P); }
  if (o.on('ncr')) { const P = []; for (const n of o.N.slice().reverse()) P.push(...mdrPages(await ncrDoc(n))); add('Үл тохирлын тайлан (NCR)', P); }
  if (o.on('dwg')) { const P = []; for (const f of o.F.filter(jfIsPdf)) { try { const r = await docGet(f.id); if (r && r.blob) (await pdfPages(r.blob, 150, 20)).forEach(p => P.push({ url: p.url, land: p.land })); } catch (e) { } } add('Зураг', P); }
  if (o.on('photo')) { const P = []; for (const f of o.F.filter(jfIsImg)) { try { const r = await docGet(f.id); if (r && r.blob) { const u = URL.createObjectURL(r.blob); P.push(await mdrImgPage(job, u, f.note || f.name)); URL.revokeObjectURL(u); } } catch (e) { } }
    for (const p of ((job.dock && job.dock.photos) || [])) { try { P.push(await mdrImgPage(job, await attData(p), 'Ачилт, савлагаа')); } catch (e) { } } add('Фото баримт', P); }
  if (o.on('acc')) add('Хүлээн авалтын акт', mdrPages(await accDoc(job)));
  if (o.on('dock')) { try { add('Савлагааны жагсаалт', (await docketImgs(job)).map(i => ({ url: i.url, land: false }))); } catch (e) { } }
  if (!secs.length) { toast('Сонгосон хэсэгт баримт алга'); return; }
  /* cover + index (page numbers counted after the cover) */
  let pg = 2; const idx = secs.map((s, i) => { const r = [String(i + 1), s.title, String(pg), String(s.pages.length)]; pg += s.pages.length; return r; });
  const D = await kdoc({ title: 'АЖЛЫН БАРИМТЫН БАГЦ (MDR)', sub: `${job.no} · ${today()}`, code: (S.iso && S.iso.formMdr) || '' });
  D.kv([['Ажлын дугаар', job.no], ['Захиалагч', job.customer || '—'], ['Ажлын нэр', job.title || '—'], ['Үнийн санал', (job.quote && job.quote.no) || '—'], ['PO / гэрээ', (job.scope && job.scope.contract) || '—'], ['Дуусах хугацаа', job.due || '—'], ['Хүлээлгэсэн', (job.dock && job.dock.issued) || (job.acc && job.acc.done) || '—'], ['Нийт хуудас', String(pg - 1)]], 2);
  D.h2('Агуулга');
  D.table([{ t: '№', w: 10, a: 'c' }, { t: 'Хэсэг' }, { t: 'Хуудас', w: 22, a: 'r', m: 1 }, { t: 'Тоо', w: 18, a: 'r', m: 1 }], idx, { fs: 3 });
  D.para('Энэхүү баримтын багц нь ISO 9001:2015 §7.5 (баримтжуулсан мэдээлэл), §8.5.2 (тэмдэглэгээ ба мөшгөлт), §8.6 (бүтээгдэхүүн гаргах) шаардлагын дагуу бүрдүүлэгдсэн.');
  D.sigs(['Бэлтгэсэн', 'Чанарын хяналт (QC)', 'Хүлээн авсан (захиалагч)']);
  const all = [{ url: D.pages[0].toDataURL('image/jpeg', 0.92), land: false }].concat(secs.flatMap(s => s.pages));
  mdrPdf(all, `${job.no} MDR`); jobLog(`📘 MDR багц PDF гаргасан (${all.length} хуудас)`, job); save();
}
/* PDF with portrait and landscape pages mixed */
function mdrPdf(pages, name) {
  if (!window.jspdf) { printImgs(pages.map((p, i) => ({ url: p.url, alias: 'm' + i })), false, 'a4', name); return; }
  const pdf = i18nPdf(new window.jspdf.jsPDF({ orientation: pages[0].land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true }));
  pages.forEach((p, i) => { if (i) pdf.addPage('a4', p.land ? 'landscape' : 'portrait'); const W = p.land ? 297 : 210, H = p.land ? 210 : 297; pdf.addImage(p.url, 'JPEG', 0, 0, W, H, 'm' + i, 'FAST'); });
  saveFile(safeName(tr(String(name).replace(/_/g, ' '))) + '.pdf', pdf.output('blob'), 'application/pdf');
}
