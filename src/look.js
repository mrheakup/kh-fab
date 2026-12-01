/* ================= Kh International — 4 загвар: зүүн талын цэс (sidebar), дээд мөрөнд хайлт · мэдэгдэл, хуудас солигдох хөдөлгөөн =================
   Загвар 1 «Лаванда», 2 «Хар хөх цэс», 3 «Шилэн», 4 «Харанхуй неон» — өнгө, сүүдэр, булангийн радиусыг erp.css-ийн [data-erpt] өөрчилнө. */
const SB = { min: false, open: {} };
try { const o = JSON.parse(localStorage.getItem('kh-sb') || '{}'); SB.min = !!o.min; SB.open = o.open || {}; } catch (e) { }
const sbSave = () => { try { localStorage.setItem('kh-sb', JSON.stringify({ min: SB.min, open: SB.open })); } catch (e) { } };
const sbChev = '<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
function sbBuild() {
  if (!erpOn() || $('#erpSb')) return;
  const logo = ($('.top .brand-logo') || {}).src || '', sb = document.createElement('aside'); sb.id = 'erpSb'; sb.className = 'erp-sb';
  sb.innerHTML = `<div class="sb-brand">${logo ? `<img src="${logo}" alt="">` : '<i class="sb-mark">KH</i>'}<div class="sb-bt"><b>Kh International</b><small>Fabrication ERP · ISO 9001</small></div><button class="sb-min" title="Цэсийг жижигрүүлэх / томруулах">${erpIcon('menu')}</button></div>
    <nav class="sb-nav" id="sbNav"></nav>
    <div class="sb-card" id="sbCard"></div>
    <div class="sb-foot"><span title="Цайвар">☀</span><button class="sb-tg" id="sbTg" role="switch" title="Цайвар / харанхуй"><i></i></button><span title="Харанхуй">☾</span><small id="sbTgL"></small></div>`;
  const app = $('#app'); app.insertBefore(sb, app.firstChild);
  sb.querySelector('.sb-min').addEventListener('click', () => { SB.min = !SB.min; sbSave(); sbSync(); });
  sb.querySelector('#sbTg').addEventListener('click', () => { const k = erpThemeNow(); if (k === 'value') return erpTheme('valuel'); if (k === 'valuel') return erpTheme('value'); let l = 'lav'; try { l = localStorage.getItem('kh-erpt-light') || 'lav'; } catch (e) { } erpTheme(erpThemeDark() ? l : 'neon'); });
  sb.querySelector('#sbNav').addEventListener('click', e => {
    const s = e.target.closest('[data-erp]'); if (s) { erpGo(s.dataset.erp); return; }
    const a = e.target.closest('[data-sbapp]'); if (!a) return; const A = ERP_APPS.find(x => x.k === a.dataset.sbapp); if (!A) return;
    const cur = erpAppOf(ERP.route); if (A.items.length === 1 || SB.min) { erpGo(A.items[0][0]); return; }
    if (cur.k === A.k) { SB.open[A.k] = !(SB.open[A.k] ?? true); sbSave(); sbSync(); } else { SB.open[A.k] = true; sbSave(); erpGo(A.items[0][0]); }
  });
  /* topbar: global search + notifications */
  const top = $('.top'), acts = top.querySelector('.top-actions'), nav = $('#erpNav');
  const srch = document.createElement('div'); srch.className = 'tb-search'; srch.innerHTML = `${erpIcon('search').replace('<svg', '<svg width="16" height="16"')}<input id="tbQ" placeholder="Хайх: ажил, үнийн санал, захиалагч, MO, PO, нэхэмжлэх…" autocomplete="off"><kbd>Ctrl K</kbd><div class="tb-res" id="tbRes" hidden></div>`;
  top.insertBefore(srch, nav);
  const bell = document.createElement('div'); bell.className = 'tb-bell'; bell.innerHTML = `<button class="tb-bb" id="tbBell" title="Мэдэгдэл">${erpIcon('bell')}<em hidden></em></button><div class="tb-bp" id="tbBp" hidden></div>`;
  acts.insertBefore(bell, acts.querySelector('.erp-more'));
  const net = document.createElement('span'); net.id = 'tbNet'; net.className = 'tb-net'; acts.insertBefore(net, bell); if (typeof onlDraw === 'function') onlDraw();
  tbBindSearch(); bell.querySelector('#tbBell').addEventListener('click', e => { e.stopPropagation(); const p = $('#tbBp'); p.hidden = !p.hidden; if (!p.hidden) tbBellDraw(); });
  document.addEventListener('click', e => { if (!bell.contains(e.target)) $('#tbBp').hidden = true; if (!srch.contains(e.target)) $('#tbRes').hidden = true; });
  sbSync(); setTimeout(tbBellCount, 1500); setInterval(tbBellCount, 60000);
}
function sbSync() {
  const sb = $('#erpSb'); if (!sb) return; document.documentElement.toggleAttribute('data-sbmin', SB.min);
  const r = ERP.route || 'dash', cur = erpAppOf(r), cnt = {};
  const badge = { qual: typeof ncrs === 'function' ? ncrs().filter(n => n.st !== 'closed').length : 0, buy: typeof pos === 'function' ? pos().filter(poLate).length : 0, team: typeof tasks === 'function' ? tasks().filter(t => t.status !== 'done' && t.assignee === S.me).length : 0, mfg: topJobs().filter(j => !isQ(j) && !['done', 'given'].includes(j.status) && j.due && j.due < today()).length };
  sb.querySelector('#sbNav').innerHTML = ERP_APPS.map(a => { const on = a.k === cur.k, open = on && !SB.min && a.items.length > 1 && (SB.open[a.k] ?? true);
    return `<div class="sb-g${on ? ' on' : ''}${open ? ' open' : ''}"><button class="sb-i" data-sbapp="${a.k}" title="${esc(a.n)}${cnt[a.k] ? ' — ' + esc(cnt[a.k]) : ''}" style="--ac:${a.c}"><i>${erpIcon(a.ic)}</i><span>${esc(a.n)}</span>${badge[a.k] ? `<em>${badge[a.k]}</em>` : ''}${a.items.length > 1 ? sbChev : ''}</button>
      ${a.items.length > 1 ? `<div class="sb-sub"><div>${a.items.map(([k, n]) => `<button data-erp="${k}" class="${k === r ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>` : ''}</div>`; }).join('');
  const td = typeof mineTodos === 'function' ? mineTodos('today').length : 0, late = typeof MINE !== 'undefined' ? MINE.todos.filter(t => !t.done && t.due && t.due < today()).length : 0;
  sb.querySelector('#sbCard').innerHTML = `<div class="sbc-ic">📝</div><b>Миний жагсаалт</b><p>${td ? `Өнөөдөр <b>${td}</b> зүйл${late ? `, <b class="bad">${late}</b> хэтэрсэн` : ''}` : 'Өнөөдрийн жагсаалт хоосон 🎉'}</p><button class="sbc-b">+ Хийх ажил / тэмдэглэл</button>`;
  sb.querySelector('.sbc-b').onclick = () => mineDrawer(true);
  const dark = typeof erpThemeDark === 'function' && erpThemeDark(); sb.querySelector('#sbTg').classList.toggle('on', dark); sb.querySelector('#sbTgL').textContent = dark ? 'Харанхуй' : 'Цайвар';
}
/* ---------- global search (Ctrl+K) ---------- */
function tbFind(q) {
  q = lc(q.trim()); if (q.length < 2) return []; const R = [], has = (...a) => a.some(v => lc(v || '').includes(q));
  topJobs().forEach(j => { if (has(j.no, j.customer, j.title, j.po, j.quote && j.quote.no)) R.push({ g: isQ(j) ? 'Үнийн санал' : 'Ажил', t: `${j.no} · ${j.title || ''}`, s: j.customer || '', go: () => { erpGo(isQ(j) ? 'quotes' : 'jobs'); J.sel = j.id; J.sub = isQ(j) ? 'quote' : 'main'; renderJobs(); erpNav(); } }); });
  (typeof mos === 'function' ? mos() : []).forEach(m => { if (has(m.no, m.item)) R.push({ g: 'Үйлдвэрлэлийн захиалга', t: `${m.no} · ${m.item || ''}`, s: mfJobTxt(m.job), go: () => mfGo('mo', m.id) }); });
  (typeof pos === 'function' ? pos() : []).forEach(p => { if (has(p.no, p.sup)) R.push({ g: 'Худалдан авалт', t: `${p.no} · ${p.sup || ''}`, s: money(poSum(p)) + ' ₮', go: () => poGo('po', p.id) }); });
  (typeof allInvoices === 'function' ? allInvoices() : []).forEach(({ i, job }) => { if (has(i.no, i.bill && i.bill.company, job && job.customer)) R.push({ g: 'Нэхэмжлэх', t: `${i.no || ''} · ${money(+i.amount || 0)} ₮`, s: (job && job.customer) || (i.bill && i.bill.company) || '', go: () => { if (typeof openInvoice === 'function') { openInvoice(i.id); erpNav(); } } }); });
  (typeof ncrs === 'function' ? ncrs() : []).forEach(n => { if (has(n.no, n.desc, n.heat)) R.push({ g: 'NCR', t: `${n.no} · ${String(n.desc || '').slice(0, 50)}`, s: n.heat || '', go: () => mfGo('ncr', n.id) }); });
  (S.certs || []).forEach(c => { if (has(c.heat, c.cert)) R.push({ g: 'Мөшгөлт', t: `Хайлалт ${c.heat}`, s: `${c.mat} ${c.thk}мм · ${c.sup || ''}`, go: () => { mfGo('trace'); MF.tq = c.heat; renderMfg(); } }); });
  stk().forEach(it => { if (has(it.name, it.code, it.mat)) R.push({ g: 'Агуулах', t: stkName(it), s: `үлд. ${nf(+it.qty || 0, 2)} ${it.unit}`, go: () => { erpGo('stock'); } }); });
  orgs().forEach(o => { if (has(o.name)) R.push({ g: 'Харилцагч', t: o.name, s: o.phone || '', go: () => erpGo('info:org') }); });
  return R.slice(0, 40);
}
function tbBindSearch() {
  const q = $('#tbQ'), box = $('#tbRes'); let R = [], sel = 0, tm;
  const draw = () => { if (!R.length) { box.innerHTML = q.value.trim().length > 1 ? '<div class="tr-none">Олдсонгүй</div>' : ''; box.hidden = !box.innerHTML; return; } let g = ''; box.innerHTML = R.map((r, i) => { const h = r.g !== g ? `<div class="tr-g">${esc(r.g)}</div>` : ''; g = r.g; return `${h}<button class="tr-i${i === sel ? ' on' : ''}" data-i="${i}"><b>${esc(r.t)}</b><span>${esc(r.s)}</span></button>`; }).join(''); box.hidden = false; };
  const go = i => { const r = R[i]; if (!r) return; box.hidden = true; q.value = ''; q.blur(); try { r.go(); } catch (e) { toast(e.message); } };
  q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { R = tbFind(q.value); sel = 0; draw(); }, 140); });
  q.addEventListener('focus', () => { if (R.length) box.hidden = false; });
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(R.length - 1, sel + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter') go(sel); else if (e.key === 'Escape') { box.hidden = true; q.blur(); } });
  box.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); q.focus(); q.select(); } });
}
/* ---------- notifications (what needs attention now) ---------- */
function tbAlerts() {
  const A = [], JB = topJobs().filter(j => !isQ(j) && !['done', 'given'].includes(j.status));
  JB.filter(j => j.due && j.due < today()).forEach(j => A.push({ c: 'bad', ic: '⏱', t: `${j.no} хугацаа хэтэрсэн`, s: `${j.customer || ''} · ${j.due}`, go: () => { erpGo('jobs'); J.sel = j.id; J.sub = 'main'; renderJobs(); erpNav(); } }));
  JB.filter(j => j.due && j.due >= today() && j.due <= addDays(today(), 2)).forEach(j => A.push({ c: 'warn', ic: '⏳', t: `${j.no} ${j.due === today() ? 'өнөөдөр' : 'удахгүй'} дуусна`, s: `${j.customer || ''} · ${j.due}`, go: () => { erpGo('jobs'); J.sel = j.id; J.sub = 'main'; renderJobs(); erpNav(); } }));
  (typeof receivables === 'function' ? receivables() : []).filter(r => r.st[0] === 'late').forEach(r => A.push({ c: 'bad', ic: '₮', t: `${r.i.no || 'Нэхэмжлэх'} төлбөр хэтэрсэн`, s: `${money(r.left)} ₮ · ${(r.j && r.j.customer) || ''}`, go: () => { if (typeof openInvoice === 'function') { openInvoice(r.i.id); erpNav(); } } }));
  (typeof pos === 'function' ? pos() : []).filter(poLate).forEach(p => A.push({ c: 'warn', ic: '🛒', t: `${p.no} бараа ирээгүй`, s: `${p.sup} · ${p.need}`, go: () => poGo('po', p.id) }));
  (typeof ncrs === 'function' ? ncrs() : []).filter(n => n.st !== 'closed').forEach(n => A.push({ c: n.caDue && n.caDue < today() ? 'bad' : 'warn', ic: '⚠', t: `${n.no} нээлттэй`, s: String(n.desc || '').slice(0, 60), go: () => mfGo('ncr', n.id) }));
  (typeof gauges === 'function' ? gauges() : []).filter(g => gSt(g)[0] === 'over').forEach(g => A.push({ c: 'bad', ic: '📏', t: `${g.code || ''} ${g.name} тохируулга хэтэрсэн`, s: gNext(g), go: () => mfGo('gauge') }));
  stk().filter(it => it.min > 0 && +it.qty <= +it.min).slice(0, 10).forEach(it => A.push({ c: 'warn', ic: '📦', t: `${stkName(it)} дутуу`, s: `үлд. ${nf(+it.qty || 0, 2)} / доод ${it.min}`, go: () => poGo('need') }));
  if (typeof MINE !== 'undefined') MINE.todos.filter(t => !t.done && t.due && t.due <= today()).forEach(t => A.push({ c: t.due < today() ? 'bad' : 'warn', ic: '📝', t: t.t, s: t.due < today() ? `Хийх ажил хэтэрсэн · ${t.due}` : 'Хийх ажил өнөөдөр', go: () => mineDrawer(true) }));
  return A;
}
function tbBellCount() { const e = $('#tbBell em'); if (!e) return; let n = 0; try { n = tbAlerts().length; } catch (x) { } e.textContent = n > 99 ? '99+' : n; e.hidden = !n; }
function tbBellDraw() {
  const p = $('#tbBp'), A = tbAlerts(); tbBellCount();
  p.innerHTML = `<div class="bp-h"><b>Мэдэгдэл</b><span>${A.length}</span></div><div class="bp-l">${A.length ? A.slice(0, 40).map((a, i) => `<button class="bp-i ${a.c}" data-i="${i}"><i>${a.ic}</i><span><b>${esc(a.t)}</b><small>${esc(a.s || '')}</small></span></button>`).join('') : '<div class="bp-none">✓ Анхаарах зүйл алга</div>'}</div>`;
  p.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { p.hidden = true; try { A[+b.dataset.i].go(); } catch (e) { } }));
}
/* ---------- page change animation (only when the page changes, not on every edit) ---------- */
function pgAnim() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const m = $$('.main').find(x => !x.hidden); if (!m) return; m.classList.remove('pg-in'); void m.offsetWidth; m.classList.add('pg-in'); clearTimeout(m._pa); m._pa = setTimeout(() => m.classList.remove('pg-in'), 900);
  m.querySelectorAll('[data-count]').forEach(countUp);
}
function countUp(el) {
  const to = +el.dataset.count, dec = +el.dataset.dec || 0, t0 = performance.now(), D = 700; if (!isFinite(to)) return;
  const f = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = nf(to * e, dec); if (k < 1) requestAnimationFrame(f); else el.textContent = nf(to, dec); }; requestAnimationFrame(f);
}
{ const _go = erpGo; erpGo = function (r, o) { const prev = ERP.route; const x = _go(r, o); if (r !== prev || r === 'dash') requestAnimationFrame(pgAnim); return x; }; }
{ const _nv = erpNav; erpNav = function () { _nv(); sbSync(); }; }

/* build now if the ERP shell is already up, otherwise when it is */
if ($('#erpNav')) { sbBuild(); requestAnimationFrame(pgAnim); } else { const _eb = erpBuild; erpBuild = function () { _eb(); sbBuild(); }; }

/* ================= Нүүр хуудасны график, KPI, ажлын урсгал ================= */
const DS_C = { purple: '#7c5cff', green: '#12b76a', orange: '#f79009', blue: '#2e90fa', pink: '#ee46bc', teal: '#15b79e', red: '#f04438', gray: '#98a2b3' };
function dsMonths(n) { const L = []; const d = new Date(today().slice(0, 7) + '-01T00:00:00Z'); for (let i = 0; i < n; i++) { L.unshift(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() - 1); } return L; }
function dsData() {
  const M = dsMonths(12), ix = {}; M.forEach((m, i) => ix[m] = i); const z = () => M.map(() => 0), won = z(), paid = z(), exp = z(), inv = z(), nWon = z();
  topJobs().filter(j => !isQ(j)).forEach(j => { const i = ix[String(j.created || '').slice(0, 7)]; if (i != null) { won[i] += +(jobMoney(j).price) || 0; nWon[i]++; } ((j.prog && j.prog.exp) || []).forEach(e => { const k = ix[String(e.date || '').slice(0, 7)]; if (k != null) exp[k] += +e.amount || 0; }); });
  allInvoices().forEach(({ i }) => { const k = ix[String(i.date || '').slice(0, 7)]; if (k != null) inv[k] += +i.amount || 0; (i.pays || []).forEach(p => { const k2 = ix[String(p.date || '').slice(0, 7)]; if (k2 != null) paid[k2] += +p.amount || 0; }); });
  return { M, won, paid, exp, inv, nWon };
}
const dsDelta = (a, b, inv) => { if (!b) return a ? `<span class="ds-d up">шинэ</span>` : '<span class="ds-d">—</span>'; const p = (a - b) / b * 100, good = inv ? p <= 0 : p >= 0; return `<span class="ds-d ${good ? 'up' : 'dn'}">${p >= 0 ? '↗' : '↘'} ${nf(Math.abs(p), 1)}%</span>`; };
function dsSpark(v, c) {
  const W = 120, H = 34, mx = Math.max(1, ...v), mn = Math.min(0, ...v), y = x => H - 3 - (x - mn) / (mx - mn || 1) * (H - 8), dx = W / (v.length - 1 || 1);
  const p = v.map((x, i) => `${i ? 'L' : 'M'}${(i * dx).toFixed(1)},${y(x).toFixed(1)}`).join(' ');
  return `<svg class="ds-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="g${c.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${p} L${W},${H} L0,${H}Z" fill="url(#g${c.slice(1)})" class="ar"/><path d="${p}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" class="ln"/></svg>`;
}
const dsIco = { won: '<path d="M12 19V5M5 12l7-7 7 7"/>', paid: '<path d="M12 5v14M5 12l7 7 7-7"/>', exp: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.6-3 1.9-3 .9-3 1.9 1.3 1.8 3 1.8 3-.8 3-1.8"/>', job: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' };
const dsI = (k, c) => `<i class="ds-ic" style="--c:${c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${dsIco[k]}</svg></i>`;
function dsKpis(D, act, late) {
  const L = D.M.length - 1, sl = a => a.slice(-7), mn = a => a[L] / 1e6, ot = act.length ? (act.length - late.length) / act.length * 100 : 100;
  const card = (cls, k, c, title, v, dl, sub, sp, go) => `<button class="ds-kpi ${cls}" data-go="${go}" style="--c:${c}">${dsI(k, c)}<span class="t">${title}</span><span class="v"><b data-count="${v.n}" data-dec="${v.d || 0}">${nf(v.n, v.d || 0)}</b>${v.u ? `<small>${v.u}</small>` : ''}</span><span class="s">${dl} ${sub}</span>${sp}</button>`;
  return `<div class="ds-kpis">
    ${card('k1', 'won', DS_C.purple, 'Батлагдсан гэрээ · энэ сар', { n: mn(D.won), d: 1, u: 'сая ₮' }, dsDelta(D.won[L], D.won[L - 1]), 'өмнөх сараас', dsSpark(sl(D.won), DS_C.purple), 'jobs')}
    ${card('k2', 'paid', DS_C.green, 'Орсон төлбөр · энэ сар', { n: mn(D.paid), d: 1, u: 'сая ₮' }, dsDelta(D.paid[L], D.paid[L - 1]), 'өмнөх сараас', dsSpark(sl(D.paid), DS_C.green), 'docs:invoices')}
    ${card('k3', 'exp', DS_C.orange, 'Зардал · энэ сар', { n: mn(D.exp), d: 1, u: 'сая ₮' }, dsDelta(D.exp[L], D.exp[L - 1], 1), 'өмнөх сараас', dsSpark(sl(D.exp), DS_C.orange), 'rep')}
    ${card('k4', 'job', DS_C.blue, 'Идэвхтэй ажил', { n: act.length }, `<span class="ds-d ${late.length ? 'dn' : 'up'}">${Math.round(ot)}%</span>`, 'хугацаандаа', `<span class="ds-bar"><i style="width:${Math.round(ot)}%"></i></span>`, 'jobs')}</div>`;
}
/* line / area chart with hover tooltip */
function dsTrend(D) {
  const W = 640, H = 230, P = { l: 44, r: 12, t: 14, b: 26 }, S1 = [['won', 'Батлагдсан гэрээ', 'var(--ch1,#7c5cff)'], ['paid', 'Орсон төлбөр', 'var(--ch2,#15b79e)'], ['exp', 'Зардал', 'var(--ch3,#f79009)']];
  const mx = Math.max(1, ...S1.flatMap(([k]) => D[k])), e = Math.pow(10, Math.floor(Math.log10(mx))), nice = (mx / e <= 2 ? 2 : mx / e <= 5 ? 5 : 10) * e;
  const n = D.M.length, x = i => P.l + i * (W - P.l - P.r) / (n - 1), y = v => H - P.b - v / nice * (H - P.t - P.b);
  const sm = pts => pts.map((p, i) => { if (!i) return `M${p[0]},${p[1]}`; const q = pts[i - 1], cx = (q[0] + p[0]) / 2; return `C${cx},${q[1]} ${cx},${p[1]} ${p[0]},${p[1]}`; }).join(' ');
  let g = ''; for (let i = 0; i <= 4; i++) { const v = nice * i / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${nf(v / 1e6, v / 1e6 < 10 ? 1 : 0)}</text>`; }
  D.M.forEach((m, i) => { if (i % 2 === n % 2 || i === n - 1) g += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${m.slice(2).replace('-', '.')}</text>`; });
  S1.forEach(([k, , c], si) => { const pts = D[k].map((v, i) => [x(i), y(v)]), p = sm(pts); if (si === 0) g += `<path d="${p} L${x(n - 1)},${H - P.b} L${x(0)},${H - P.b}Z" fill="url(#dsA)" class="ar"/>`; g += `<path d="${p}" fill="none" style="stroke:${c}" stroke-width="${si ? 2 : 2.6}" stroke-linecap="round" pathLength="1" class="ln" style="animation-delay:${si * 120}ms"/>`; });
  const tot = D.won.reduce((a, b) => a + b, 0);
  return `<div class="ds-card ds-trend"><div class="ds-ch"><div><h3>Борлуулалтын явц</h3><div class="ds-big"><b data-count="${tot / 1e6}" data-dec="1">${nf(tot / 1e6, 1)}</b><small>сая ₮ · 12 сард батлагдсан (тэнхлэг: сая ₮)</small></div></div><span class="sp"></span><button class="ds-sel" data-go="rep:sales">12 сар ›</button></div>
    <div class="ds-cw"><svg class="ds-chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="dsA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ch1,#7c5cff)" stop-opacity=".32"/><stop offset="1" style="stop-color:var(--ch1,#7c5cff)" stop-opacity="0"/></linearGradient></defs>${g}<line class="hv" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" style="opacity:0"/>${D.M.map((m, i) => `<rect class="hz" data-i="${i}" x="${x(i) - (W - P.l - P.r) / (n - 1) / 2}" y="${P.t}" width="${(W - P.l - P.r) / (n - 1)}" height="${H - P.t - P.b}" fill="transparent"/>`).join('')}</svg><div class="ds-tip" hidden></div></div>
    <div class="ds-leg">${S1.map(([, nm, c]) => `<span><i style="background:${c}"></i>${nm}</span>`).join('')}</div></div>`;
}
function dsBindTrend(el, D) {
  const svg = el.querySelector('.ds-trend svg'), tip = el.querySelector('.ds-tip'), hv = el.querySelector('.ds-trend .hv'); if (!svg) return;
  svg.querySelectorAll('.hz').forEach(r => { r.addEventListener('mouseenter', () => { const i = +r.dataset.i, cx = +r.getAttribute('x') + +r.getAttribute('width') / 2; hv.setAttribute('x1', cx); hv.setAttribute('x2', cx); hv.style.opacity = 1;
    tip.innerHTML = `<b>${D.M[i]}</b><span><i style="background:var(--ch1,#7c5cff)"></i>Гэрээ <em>${money(D.won[i])}</em></span><span><i style="background:var(--ch2,#15b79e)"></i>Төлбөр <em>${money(D.paid[i])}</em></span><span><i style="background:var(--ch3,#f79009)"></i>Зардал <em>${money(D.exp[i])}</em></span>`;
    tip.hidden = false; const bw = svg.getBoundingClientRect().width / 640; tip.style.left = Math.min(svg.clientWidth - 170, Math.max(0, cx * bw - 80)) + 'px'; }); });
  svg.addEventListener('mouseleave', () => { tip.hidden = true; hv.style.opacity = 0; });
}
function dsDonut(act) {
  const C = ['var(--d1,#98a2b3)', 'var(--d2,#2e90fa)', 'var(--d3,#7c5cff)', 'var(--d4,#f79009)', 'var(--d5,#12b76a)', 'var(--d6,#15b79e)'], st = JST.slice(0, 5).map(([k, n], i) => [k, n, act.concat(topJobs().filter(j => !isQ(j) && j.status === 'done')).filter(j => j.status === k).length, C[i]]).filter(x => x[2]);
  const tot = st.reduce((a, x) => a + x[2], 0) || 1, R = 54, L = 2 * Math.PI * R; let off = 0;
  const seg = st.map(([k, n, c, col], i) => { const len = c / tot * L, s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke-width="20" stroke-dasharray="${Math.max(0, len - 2)} ${L}" stroke-dashoffset="${-off}" class="dn" style="stroke:${col};animation-delay:${i * 90}ms"/>`; off += len; return s; }).join('');
  return `<div class="ds-card ds-don"><div class="ds-ch"><h3>Ажлын төлөв</h3><span class="sp"></span><button class="ds-sel" data-go="jobs:kanban">Канбан ›</button></div>
    <div class="ds-dw"><svg viewBox="0 0 140 140" class="ds-donut"><g transform="rotate(-90 70 70)"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--line-2)" stroke-width="20"/>${seg}</g><text x="70" y="68" text-anchor="middle" class="dv">${tot === 1 && !st.length ? 0 : tot}</text><text x="70" y="86" text-anchor="middle" class="dl">ажил</text></svg>
    <div class="ds-dl">${st.length ? st.map(([k, n, c, col]) => `<button data-go="jobs:kanban"><i style="background:${col}"></i><span>${esc(n)}</span><b>${c}</b><small>${Math.round(c / tot * 100)}%</small></button>`).join('') : '<p class="note">Идэвхтэй ажил алга</p>'}</div></div></div>`;
}
/* the workflow: quote → job → preparation → production → QC → done → delivered → paid */
function dsFlow(act) {
  const QO = topJobs().filter(j => isQ(j) && ['draft', 'sent'].includes(j.qst || 'draft')), y0 = today().slice(0, 4) + '-01-01', JB = topJobs().filter(j => !isQ(j)), money2 = L => L.reduce((a, j) => a + (+(jobMoney(j).price) || 0), 0);
  const qv = L => L.reduce((a, j) => { try { return a + quoteCalc(j).net; } catch (e) { return a; } }, 0), RC = typeof receivables === 'function' ? receivables() : [];
  const S2 = [['Үнийн санал', QO.length, qv(QO), 'quotes', DS_C.gray], ...JST.slice(0, 5).map(([k, n], i) => { const L = JB.filter(j => j.status === k); return [n, L.length, money2(L), 'jobs:kanban', [DS_C.blue, DS_C.purple, DS_C.orange, DS_C.pink, DS_C.green][i]]; }),
    ['Хүлээлгэсэн (энэ жил)', JB.filter(j => j.status === 'given' && (j.created || '') >= y0).length, money2(JB.filter(j => j.status === 'given' && (j.created || '') >= y0)), 'jobs', DS_C.teal], ['Төлбөр хүлээгдэж буй', RC.length, RC.reduce((a, r) => a + r.left, 0), 'docs:invoices', DS_C.red]];
  return `<div class="ds-card ds-flow"><div class="ds-ch"><h3>Ажлын урсгал</h3><small class="muted">үнийн саналаас төлбөр хүртэл — дарж тухайн шат руу орно</small></div>
    <div class="ds-fl">${S2.map(([n, c, v, go, col], i) => `<button class="ds-st" data-go="${go}" style="--c:${col};animation-delay:${i * 60}ms"><span class="n">${esc(n)}</span><b>${c}</b><small>${v ? nf(v / 1e6, v >= 1e8 ? 0 : 1) + ' сая ₮' : '—'}</small></button>`).join('')}</div></div>`;
}
function dsMach() {
  if (typeof mfSchedule !== 'function') return ''; const SC = mfSchedule(), d1 = today(), d7 = addDays(today(), 6), M = machines().slice(0, 7);
  const L = M.map(m => { const h = Object.entries(SC.used[m.id] || {}).filter(([d]) => d >= d1 && d <= d7).reduce((a, [, x]) => a + x, 0); return [m, h, +m.cap ? h / +m.cap * 100 : 0]; });
  const col = p => p > 95 ? DS_C.red : p > 75 ? DS_C.orange : p > 30 ? DS_C.blue : DS_C.teal;
  return `<div class="ds-card ds-mach"><div class="ds-ch"><h3>Ажлын байрны ачаалал</h3><small class="muted">ирэх 7 хоног</small><span class="sp"></span><button class="ds-sel" data-go="mfg:wc">Хуваарь ›</button></div>
    <div class="ds-bars">${L.map(([m, h, p], i) => `<div class="ds-br"><span>${esc(m.name)}</span><span class="b"><i style="width:${Math.min(100, p)}%;background:${col(p)};animation-delay:${i * 70}ms"></i></span><b>${Math.round(p)}%</b></div>`).join('')}</div></div>`;
}
function dsInv() {
  const A = (typeof allInvoices === 'function' ? allInvoices() : []).filter(o => !o.i.imp).sort((a, b) => String(b.i.date || '').localeCompare(String(a.i.date || ''))).slice(0, 6);
  const st = i => { const p = invPaid(i), a = +i.amount || 0; return p >= a && a ? ['Төлсөн', 'ok'] : invState(i)[0] === 'late' ? ['Хэтэрсэн', 'bad'] : p > 0 ? ['Хэсэгчлэн', 'warn'] : ['Хүлээгдэж буй', 'info']; };
  return `<div class="ds-card ds-inv"><div class="ds-ch"><h3>Сүүлийн нэхэмжлэх</h3><span class="sp"></span><button class="ds-sel" data-go="docs:invoices">Бүгд ›</button></div>
    ${A.length ? `<table class="ds-t"><thead><tr><th>Дугаар</th><th>Харилцагч</th><th class="r">Дүн, ₮</th><th>Төлөв</th><th>Огноо</th></tr></thead><tbody>${A.map(({ i, job }) => { const s = st(i); return `<tr data-inv="${i.id}"><td class="mono"><b>${esc(i.no || '')}</b></td><td>${esc((job && job.customer) || (i.bill && i.bill.company) || '')}</td><td class="r mono">${money(+i.amount || 0)}</td><td><span class="ds-pill ${s[1]}">${s[0]}</span></td><td class="mono muted">${esc(i.date || '')}</td></tr>`; }).join('')}</tbody></table>` : '<p class="note" style="padding:0 18px 16px">Нэхэмжлэх алга</p>'}</div>`;
}
function dsAct() {
  const A = []; topJobs().forEach(j => (j.log || []).slice(-6).forEach(l => A.push({ t: l.t || '', m: l.m || '', j })));
  allInvoices().forEach(({ i, job }) => (i.pays || []).forEach(p => A.push({ t: p.date || '', m: `Төлбөр орлоо: ${money(+p.amount || 0)} ₮ · ${i.no || ''}`, j: job, pay: 1 })));
  const L = A.filter(x => x.t).sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 7);
  return `<div class="ds-card ds-act"><div class="ds-ch"><h3>Сүүлийн үйл ажиллагаа</h3></div><div class="ds-al">${L.length ? L.map(x => `<button ${x.j && x.j.id ? `data-job="${x.j.id}"` : ''}><i class="${x.pay ? 'in' : ''}">${x.pay ? '↓' : '•'}</i><span><b>${esc(x.m.slice(0, 90))}</b><small>${x.j ? esc(x.j.no || '') + ' · ' : ''}${esc(String(x.t).slice(0, 16).replace('T', ' '))}</small></span></button>`).join('') : '<p class="note">—</p>'}</div></div>`;
}
