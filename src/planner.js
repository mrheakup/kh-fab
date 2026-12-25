/* ================= «Миний өдөр» — personal day planner (Pinvale-style) =================
   Five views on one page in the menu: Өнөөдөр (day card + sticky note + everything due today),
   Календарь (tear-off wall calendar with a month landscape), 7 хоног (spiral notebook, handwritten),
   Самбар (corkboard with pinned sticky notes, drag to move), Фокус (kitchen-timer dial).
   Personal data lives in MINE (localStorage 'kh-mine', this PC only) — todos, notes, day notes, focus sessions;
   work items (jobs due, my team tasks, my shop operations, quotes running out) are read from the shared data. */
const ME = (() => { let m = {}; try { m = JSON.parse(localStorage.getItem('kh-me') || '{}'); } catch (e) { } return Object.assign({ v: 'day', ym: today().slice(0, 7), sel: today(), wk: 0, board: 'all', fmin: 25, ftask: '' }, m); })();
const meSave = () => { try { localStorage.setItem('kh-me', JSON.stringify(ME)); } catch (e) { } };
MINE.day = MINE.day || {}; MINE.focus = MINE.focus || [];
const ME_DOW = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'], ME_MON = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
const ME_MONW = ['Хулгана сар', 'Үхэр сар', 'Бар сар', 'Туулай сар', 'Луу сар', 'Могой сар', 'Морь сар', 'Хонь сар', 'Бич сар', 'Тахиа сар', 'Нохой сар', 'Гахай сар'];
const meD = s => new Date(s + 'T12:00:00'), meDow = s => meD(s).getDay(), meMonIdx = s => +s.slice(5, 7) - 1;
const meMonday = s => addDays(s, -((meDow(s) + 6) % 7));
const meHM = t => (t.tm ? t.tm + ' ' : '');

/* ---------- everything for one day: my todos + work from the shared data ---------- */
function meItems(d) {
  const T = today(), isT = d === T, out = [];
  MINE.todos.forEach(t => { if (t.done ? (t.doneAt || '').slice(0, 10) === d && t.due === d : (t.due === d || (isT && ((t.due && t.due < T) || (!t.due && t.star))))) out.push({ k: 'todo', id: t.id, t: t.t, tm: t.tm || '', done: !!t.done, late: !t.done && t.due && t.due < T, star: t.star, job: t.job }); });
  try { tasks().forEach(t => { if (t.status === 'done' || !t.assignee || t.assignee !== S.me) return; if (t.due === d || (isT && t.due && t.due < T)) out.push({ k: 'task', id: t.id, t: t.title || '(гарчиггүй)', late: t.due < T, sub: 'Даалгавар' }); }); } catch (e) { }
  (S.jobs || []).forEach(j => { if (isQ(j)) { const u = qUntil(j.quote); if (u === d && ['draft', 'sent'].includes(j.qst || 'draft')) out.push({ k: 'quote', id: j.id, t: `${j.no} ${j.customer || ''}`.trim(), sub: 'Үнийн санал дуусна' }); return; }
    if (['done', 'given'].includes(j.status) || !j.due) return; if (j.due === d || (isT && j.due < T && j.owner && j.owner === S.me)) out.push({ k: 'job', id: j.id, t: `${j.no} ${j.title || ''}`.trim(), late: j.due < T, sub: j.due < T ? 'Хугацаа хэтэрсэн' : 'Ажил дуусах' }); });
  if (isT && typeof mos === 'function') try { mos().filter(m => ['plan', 'run'].includes(m.status)).forEach(m => (m.ops || []).forEach(o => { if (o.who && o.who === S.me && o.st !== 'done') out.push({ k: 'op', id: m.id, t: `${m.no} ${o.name}`, sub: 'Цехийн үйлдэл' }); })); } catch (e) { }
  const ord = { todo: 0, task: 1, op: 2, job: 3, quote: 4 };
  return out.sort((a, b) => (a.done - b.done) || String(a.tm || '99').localeCompare(String(b.tm || '99')) || ord[a.k] - ord[b.k]);
}
const meCount = d => meItems(d).filter(x => !x.done).length;
function meGo(x) {
  if (x.k === 'task') { if (typeof TM !== 'undefined') TM.sel = x.id; erpGo('team'); }
  else if (x.k === 'job' || x.k === 'quote') { const j = findJob(x.id); if (!j) return; erpGo(isQ(j) ? 'quotes' : 'jobs', { keep: 1 }); J.sel = j.id; J.sub = isQ(j) ? 'quote' : 'main'; renderJobs(); erpNav(); }
  else if (x.k === 'op') { if (typeof MF !== 'undefined') { MF.sel = x.id; } erpGo('mfg', { keep: 1 }); }
}

/* ---------- month landscape (season colours; sun, snow caps, ger) ---------- */
function meArt(m, w = 900, h = 300) {
  const P = [ // sky top, sky bottom, far, mid, near, ground, snow
    ['#cfe3f2', '#f4efe6', '#9fb3c8', '#7f96ad', '#5d7690', '#eef3f7', 1], ['#d6e4f0', '#f6f0e8', '#a6b6c6', '#8399ae', '#66798d', '#eef2f5', 1], ['#d9e8f1', '#f7efe4', '#a7bccb', '#8aa1b0', '#7d8f6a', '#dfe7d2', 1],
    ['#cfe6f1', '#f8f0df', '#a9c0c9', '#8fb0a0', '#7ea36d', '#cfe2b6', 1], ['#c7e4f3', '#fbf1dc', '#a3c3cf', '#7fae8c', '#5e9a5a', '#bfdc9a', 0], ['#bfe0f4', '#fdf1d8', '#9cc3d3', '#6ea782', '#4f9152', '#b2d68a', 0],
    ['#bcdcf2', '#fff0d2', '#9cc0d0', '#69a37c', '#4a8c4c', '#acd283', 0], ['#c3def0', '#fff0d0', '#a2c1cf', '#79a77e', '#5e9154', '#c4d68d', 0], ['#d2e2ec', '#fbe9cc', '#b1bfc6', '#b59a6a', '#a7814b', '#e3cf98', 0],
    ['#d8e2ea', '#f9e6c8', '#b5bec5', '#b68b5a', '#9b6c3d', '#e2c58f', 1], ['#d6e0ea', '#f5ebe0', '#aab6c3', '#8e9aab', '#6f7f93', '#e8edf2', 1], ['#cddcea', '#f3ede6', '#a3b2c4', '#7e90a8', '#5c6f88', '#eef2f6', 1]][m];
  const [s1, s2, fa, mi, ne, gr, sn] = P, sunX = w * (0.58 + 0.05 * Math.sin(m)), sunY = h * 0.34;
  const ridge = (y0, amp, seed, n) => { let d = `M0 ${h} L0 ${y0}`; for (let i = 0; i <= n; i++) { const x = i * w / n, y = y0 - amp * (0.5 + 0.5 * Math.sin(i * 1.7 + seed) * Math.cos(i * 0.6 + seed * 2)); d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; } return d + ` L${w} ${h} Z`; };
  const peaks = (y0, list, col, snow) => list.map(([x, ph, pw]) => `<path d="M${x - pw} ${y0} L${x} ${y0 - ph} L${x + pw} ${y0} Z" fill="${col}"/>${snow ? `<path d="M${x - pw * .32} ${y0 - ph * .68} L${x} ${y0 - ph} L${x + pw * .32} ${y0 - ph * .68} L${x + pw * .12} ${y0 - ph * .6} L${x} ${y0 - ph * .7} L${x - pw * .14} ${y0 - ph * .6} Z" fill="#fff" opacity=".95"/>` : ''}`).join('');
  const trees = sn && m < 2 || m === 11 ? '#3d5a5e' : '#2f5d43', pine = (x, y, s) => `<path d="M${x} ${y - 22 * s} L${x + 7 * s} ${y - 6 * s} L${x + 4 * s} ${y - 6 * s} L${x + 9 * s} ${y + 4 * s} L${x - 9 * s} ${y + 4 * s} L${x - 4 * s} ${y - 6 * s} L${x - 7 * s} ${y - 6 * s} Z" fill="${trees}"/>`;
  const ger = (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="2" rx="30" ry="4" fill="#000" opacity=".08"/><rect x="-26" y="-16" width="52" height="18" rx="2" fill="#fbf7ef" stroke="#c9bba4" stroke-width="1.2"/><path d="M-29 -15 Q0 -36 29 -15 Z" fill="#f6efe2" stroke="#c9bba4" stroke-width="1.2"/><rect x="-6" y="-11" width="12" height="13" fill="#c0392b"/><path d="M-26 -9 H26 M-26 -3 H26" stroke="#b9472f" stroke-width="1.3"/><circle cx="0" cy="-30" r="2.2" fill="#c9bba4"/></g>`;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" class="me-art"><defs><linearGradient id="mesk${m}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#mesk${m})"/>
    <circle cx="${sunX}" cy="${sunY}" r="${h * .14}" fill="#e2452f"/><circle cx="${sunX}" cy="${sunY}" r="${h * .2}" fill="#e2452f" opacity=".12"/>
    ${[0, 1, 2].map(i => `<g opacity=".85" fill="#fff"><ellipse cx="${(i * 310 + 90 + m * 23) % w}" cy="${42 + i * 22}" rx="${46 - i * 6}" ry="9"/><ellipse cx="${(i * 310 + 120 + m * 23) % w}" cy="${36 + i * 22}" rx="${26 - i * 3}" ry="10"/></g>`).join('')}
    ${peaks(h * .78, [[w * .12, h * .48, w * .14], [w * .33, h * .62, w * .16], [w * .52, h * .44, w * .13], [w * .76, h * .58, w * .17], [w * .95, h * .4, w * .12]], fa, sn)}
    <path d="${ridge(h * .74, h * .16, m, 9)}" fill="${mi}"/>
    <path d="${ridge(h * .86, h * .12, m + 3, 7)}" fill="${ne}"/>
    <path d="M0 ${h * .9} Q${w * .3} ${h * .82} ${w * .55} ${h * .88} T${w} ${h * .86} V${h} H0 Z" fill="${gr}"/>
    ${[[.08, .9, 1], [.12, .91, .8], [.86, .89, 1.1], [.9, .9, .8], [.94, .91, .9], [.3, .89, .7]].map(([x, y, s]) => pine(w * x, h * y, s)).join('')}
    ${ger(w * .68, h * .92)}${ger(w * .79, h * .94)}
  </svg>`;
}

/* ---------- kitchen-timer dial ---------- */
const MEF = { run: false, end: 0, left: ME.fmin * 60, total: ME.fmin * 60, task: ME.ftask, tick: null, paused: false };
function meDial(min, sec) {
  const ang = -((min + (sec || 0) / 60) / 60) * 360;      // knob turns back toward 0 as time runs out
  let ticks = ''; for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, r1 = 132, r2 = i % 5 ? 124 : 116; ticks += `<line x1="${150 + r1 * Math.sin(a)}" y1="${150 - r1 * Math.cos(a)}" x2="${150 + r2 * Math.sin(a)}" y2="${150 - r2 * Math.cos(a)}" stroke="#2b2b2b" stroke-width="${i % 5 ? 1.2 : 2.4}"/>`; }
  let nums = ''; for (let i = 0; i < 60; i += 5) { const a = i * 6 * Math.PI / 180; nums += `<text x="${150 + 103 * Math.sin(a)}" y="${150 - 103 * Math.cos(a) + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${i ? '#2b2b2b' : '#d63a2a'}">${i}</text>`; }
  let knurl = ''; for (let i = 0; i < 120; i++) { const a = i * 3 * Math.PI / 180; knurl += `<line x1="${150 + 146 * Math.sin(a)}" y1="${150 - 146 * Math.cos(a)}" x2="${150 + 140 * Math.sin(a)}" y2="${150 - 140 * Math.cos(a)}" stroke="#9aa0a6" stroke-width="1"/>`; }
  return `<svg viewBox="0 0 300 300" class="me-dial" id="meDial"><defs>
    <radialGradient id="meBz" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".85" stop-color="#e9eaec"/><stop offset="1" stop-color="#c7cacf"/></radialGradient>
    <radialGradient id="meKn" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#ff6b5a"/><stop offset=".55" stop-color="#e2322a"/><stop offset="1" stop-color="#a5150f"/></radialGradient>
    <filter id="meSh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-opacity=".28"/></filter></defs>
    <circle cx="150" cy="150" r="149" fill="#d9dce0"/>${knurl}<circle cx="150" cy="150" r="138" fill="url(#meBz)" stroke="#bfc3c8"/>${ticks}${nums}
    <polygon points="150,8 143,0 157,0" fill="#d63a2a"/>
    <g transform="rotate(${ang.toFixed(2)} 150 150)" id="meKnob"><circle cx="150" cy="150" r="84" fill="url(#meKn)" filter="url(#meSh)"/>
      <rect x="140" y="74" width="20" height="152" rx="10" fill="#c81f17" opacity=".55"/><rect x="143" y="76" width="14" height="148" rx="7" fill="#ef4b3c"/>
      <rect x="146" y="80" width="8" height="40" rx="4" fill="#fff" opacity=".95"/><circle cx="150" cy="150" r="84" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/></g></svg>`;
}
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function meBeep() { try { const A = new (window.AudioContext || window.webkitAudioContext)(); [0, .35, .7, 1.05].forEach(t => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 1320; o.type = 'triangle'; g.gain.setValueAtTime(0, A.currentTime + t); g.gain.linearRampToValueAtTime(.25, A.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.001, A.currentTime + t + .28); o.connect(g).connect(A.destination); o.start(A.currentTime + t); o.stop(A.currentTime + t + .3); }); } catch (e) { } }
function meFocusTick() {
  if (!MEF.run) return; MEF.left = Math.max(0, (MEF.end - Date.now()) / 1000);
  const t = $('#meFT'); if (t) t.textContent = mmss(Math.ceil(MEF.left)); const k = $('#meKnob'); if (k) k.setAttribute('transform', `rotate(${(-(MEF.left / 60) / 60 * 360).toFixed(2)} 150 150)`);
  mePill();
  if (MEF.left <= 0) { MEF.run = false; clearInterval(MEF.tick); const td = MINE.todos.find(x => x.id === MEF.task); MINE.focus.unshift({ at: new Date().toISOString().slice(0, 16), min: Math.round(MEF.total / 60), t: td ? td.t : (MEF.task ? '' : 'Нээлттэй сесс') }); MINE.focus = MINE.focus.slice(0, 60); mineSave(); meBeep(); toast(`⏰ Фокус дууслаа — ${Math.round(MEF.total / 60)} мин${td ? ' · ' + td.t : ''}`, 9000);
    MEF.left = MEF.total; mePill(); if (ME.v === 'focus' && $('#meMain') && !$('#meMain').hidden) renderMe(); }
}
function meFocusStart() { if (MEF.run) { MEF.run = false; MEF.paused = true; clearInterval(MEF.tick); renderMeKeep(); mePill(); return; } if (MEF.left <= 0) MEF.left = MEF.total; MEF.end = Date.now() + MEF.left * 1000; MEF.run = true; MEF.paused = false; clearInterval(MEF.tick); MEF.tick = setInterval(meFocusTick, 250); renderMeKeep(); }
function meFocusReset() { MEF.run = false; MEF.paused = false; clearInterval(MEF.tick); MEF.total = MEF.left = ME.fmin * 60; mePill(); renderMeKeep(); }
function meFocusSet(min) { min = Math.max(1, Math.min(60, Math.round(min))); ME.fmin = min; meSave(); if (!MEF.run) { MEF.total = MEF.left = min * 60; MEF.paused = false; } }
/* floating pill while a session runs on another page */
function mePill() {
  let p = $('#mePill'); const show = (MEF.run || MEF.paused) && !(ME.v === 'focus' && $('#meMain') && !$('#meMain').hidden);
  if (!show) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('button'); p.id = 'mePill'; p.className = 'me-pill'; p.title = 'Фокус таймер'; p.addEventListener('click', () => { ME.v = 'focus'; meSave(); erpGo('me'); }); document.body.appendChild(p); }
  p.innerHTML = `<i class="${MEF.run ? 'on' : ''}"></i>${mmss(Math.ceil(MEF.left))}`;
}

/* ---------- views ---------- */
function meHead() {
  const V = [['day', 'Өнөөдөр'], ['cal', 'Календарь'], ['week', '7 хоног'], ['board', 'Самбар'], ['focus', 'Фокус']];
  return `<div class="me-top"><div class="me-brand"><span class="me-logo">◐</span><b>Миний өдөр</b></div>
    <div class="me-tabs">${V.map(([k, n]) => `<button data-mev="${k}" class="${ME.v === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <span class="sp"></span><button class="me-new" data-menew="1">+ Шинэ ажил</button></div>`;
}
const meIco = { todo: '', task: '👥', job: '🔧', quote: '📄', op: '⚙' };
function meList(d, o = {}) {
  const L = meItems(d);
  return `<div class="me-list">${L.length ? L.map(x => `<div class="me-it k-${x.k}${x.done ? ' done' : ''}${x.late ? ' late' : ''}" data-meit="${x.k}:${x.id}">
      ${x.k === 'todo' ? `<button class="me-chk" data-mex="done">${x.done ? '✓' : ''}</button>` : `<span class="me-ic">${meIco[x.k]}</span>`}
      <div class="me-tx"><span class="t">${x.star ? '<b class="st">★</b> ' : ''}${esc(x.t)}</span><span class="s">${x.tm ? `<b>${esc(x.tm)}</b> · ` : ''}${esc(x.sub || (x.late ? 'хэтэрсэн' : x.job ? (findJob(x.job) || {}).no || '' : 'Хийх ажил'))}</span></div>
      ${x.k === 'todo' ? '<button class="me-del" data-mex="del" title="Устгах">×</button>' : '<span class="me-go">›</span>'}</div>`).join('') : `<div class="me-none">${o.empty || 'Энэ өдөр юу ч алга'}</div>`}</div>
    <form class="me-add" data-meadd="${d}"><input name="t" placeholder="+ Ажил нэмэх… (жишээ: 09:30 Цех рүү залгах)" autocomplete="off"></form>`;
}
function meFocusMini() {
  return `<div class="me-fmini"><div class="me-fm-d">${meDial(Math.ceil(MEF.left) / 60 | 0, Math.ceil(MEF.left) % 60)}</div><div><small>Фокус таймер</small><b id="meFT">${mmss(Math.ceil(MEF.left))}</b></div><button class="me-fm-b" data-mefs="1" title="${MEF.run ? 'Түр зогсоох' : 'Эхлүүлэх'}">${MEF.run ? '❚❚' : '▶'}</button></div>`;
}
function meDayView() {
  const d = ME.sel || today(), dt = meD(d), n = MINE.day[d] || {}, col = n.c || '#fff1a6', T = d === today();
  const all = meItems(d), open = all.filter(x => !x.done).length;
  return `<div class="me-day">
    <div class="me-desk"><div class="me-bgart">${meArt(meMonIdx(d), 900, 520)}</div>
      <div class="me-desk-in">
        <div class="me-dcard"><span class="y">${ME_MON[dt.getMonth()]} ${dt.getFullYear()}</span><b>${dt.getDate()}</b><span class="w">${ME_DOW[dt.getDay()]}</span><span class="c">${open} ажил</span>
          <div class="me-dnav"><button data-meday="-1">‹</button><button data-meday="0">${T ? 'Өнөөдөр' : 'Өнөөдөр рүү'}</button><button data-meday="1">›</button></div></div>
        <div class="me-sticky" style="--nc:${col}"><textarea id="meDayNote" placeholder="Тэмдэглэл бичих…">${esc(n.txt || '')}</textarea></div>
      </div>
      <div class="me-dots">${['#fff1a6', '#ffd1dc', '#cdeccf', '#cfe4ff', '#e4d7ff'].map(c => `<button data-medc="${c}" style="background:${c}" class="${col === c ? 'on' : ''}"></button>`).join('')}<span class="sp"></span><span class="me-dt">${esc(n.upd ? 'Хадгалсан ' + n.upd.slice(11) : '')}</span></div>
    </div>
    <aside class="me-side"><div class="me-sh"><b>${dt.getDate()}</b><div><span>${T ? 'Өнөөдөр' : ME_DOW[dt.getDay()]}</span><small>${ME_DOW[dt.getDay()]} · ${ME_MON[dt.getMonth()]}</small></div><span class="sp"></span><small>${all.filter(x => x.done).length} / ${all.length} хийсэн</small></div>
      ${meList(d, { empty: T ? '🎉 Өнөөдөр чөлөөтэй' : 'Энэ өдөр юу ч алга' })}${meFocusMini()}</aside></div>`;
}
function meCalView() {
  const ym = ME.ym, [Y, M] = ym.split('-').map(Number), first = `${ym}-01`, start = meMonday(first), sel = ME.sel;
  const days = []; for (let i = 0; i < 42; i++) days.push(addDays(start, i));
  const wkN = days[35].slice(0, 7) === ym ? 6 : 5;
  const chips = d => { const L = meItems(d).filter(x => !(d === today() && x.late)).slice(0, 3); return L.map(x => `<i class="ch k-${x.k}${x.done ? ' done' : ''}">${esc(x.k === 'job' || x.k === 'quote' ? x.t.split(' ')[0] : x.t)}</i>`).join('') + (meItems(d).length > 3 ? `<i class="more">+${meItems(d).length - 3}</i>` : ''); };
  return `<div class="me-cal"><div class="me-wall">
      <div class="me-rings">${Array.from({ length: 22 }, () => '<i></i>').join('')}</div>
      <div class="me-sheet" id="meSheet">
        <div class="me-ill">${meArt(M - 1)}<div class="me-mt"><small>${Y}</small><b>${ME_MON[M - 1]}</b><span>${ME_MONW[M - 1]}</span></div>
          <div class="me-mnav"><button data-mem="-1">‹</button><button data-mem="0">Өнөөдөр</button><button data-mem="1">›</button></div></div>
        <div class="me-grid"><div class="me-gh">${['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'].map(x => `<span>${x}</span>`).join('')}</div>
          <div class="me-gd" style="--rows:${wkN}">${days.slice(0, wkN * 7).map(d => `<button class="me-c${d.slice(0, 7) !== ym ? ' me-out' : ''}${d === today() ? ' me-tod' : ''}${d === sel ? ' me-sel' : ''}${[0, 6].includes(meDow(d)) ? ' me-we' : ''}" data-mesel="${d}"><span class="n">${+d.slice(8)}</span>${chips(d)}</button>`).join('')}</div></div>
      </div></div>
    <aside class="me-side"><div class="me-sh"><b>${+sel.slice(8)}</b><div><span>${sel === today() ? 'Өнөөдөр' : ME_DOW[meDow(sel)]}</span><small>${ME_DOW[meDow(sel)]} · ${ME_MON[meMonIdx(sel)]}</small></div></div>${meList(sel)}${meFocusMini()}</aside></div>`;
}
function meWeekView() {
  const mon = addDays(meMonday(today()), ME.wk * 7), D = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), sun = D[6];
  const all = D.flatMap(d => meItems(d).filter(x => !(x.late && d === today()))), dn = all.filter(x => x.done).length, pct = all.length ? Math.round(dn / all.length * 100) : 0;
  const dayBox = d => { const L = meItems(d).filter(x => !(x.late && d === today())); return `<div class="me-wd${d === today() ? ' me-tod' : ''}"><div class="me-wdh"><small>${ME_DOW[meDow(d)]}</small><b>${+d.slice(8)}</b></div>
      <div class="me-wl">${L.map(x => `<div class="me-wi${x.done ? ' done' : ''} k-${x.k}" data-meit="${x.k}:${x.id}">${x.k === 'todo' ? `<button class="me-wc" data-mex="done">${x.done ? '✓' : ''}</button>` : `<span class="me-wc ic">${meIco[x.k]}</span>`}<span class="tm">${esc(x.tm || '')}</span><span class="hw">${esc(x.t)}</span><span class="tg">${esc(x.k === 'todo' ? (x.job ? (findJob(x.job) || {}).no || '' : '') : x.sub || '')}</span></div>`).join('')}
      <form class="me-wadd" data-meadd="${d}"><input name="t" placeholder="Нэмэх…" autocomplete="off"></form></div></div>`; };
  const fmt = d => `${ME_MON[meMonIdx(d)].replace('-р сар', '')}/${+d.slice(8)}`;
  return `<div class="me-weekw"><div class="me-wtop"><b class="me-wt">${meD(mon).getFullYear()} · ${fmt(mon)} – ${fmt(sun)}</b><span class="sp"></span><div class="me-mnav sm"><button data-mewk="-1">‹</button><button data-mewk="0">Энэ 7 хоног</button><button data-mewk="1">›</button></div></div>
    <div class="me-book"><div class="me-page l">${D.slice(0, 4).map(dayBox).join('')}</div><div class="me-spiral">${Array.from({ length: 16 }, () => '<i></i>').join('')}</div>
      <div class="me-page r">${D.slice(4).map(dayBox).join('')}<div class="me-wprog"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="#d8dccf" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="#2f6b4f" stroke-width="4" stroke-dasharray="${(pct / 100 * 100.5).toFixed(1)} 100.5" transform="rotate(-90 20 20)" stroke-linecap="round"/></svg><b>${dn}/${all.length}</b><div><span>7 хоногийн явц</span><small>${pct}% дууссан</small></div></div></div></div></div>`;
}
function meBoardView() {
  const f = ME.board, N = MINE.notes.filter(n => f === 'all' ? !n.done : f === 'pin' ? n.pin && !n.done : n.done);
  const pins = ['#d63a2a', '#2f7d4f', '#2f62c8', '#d38a12', '#7d3cc8'];
  N.forEach((n, i) => { if (n.x == null) { n.x = 4 + (i % 5) * 19 + (i * 7 % 3); n.y = 6 + Math.floor(i / 5) * 47 + (i * 5 % 4); } });
  return `<div class="me-boardw"><div class="me-wtop"><b class="me-wt">Самбар</b><span class="me-cnt">${MINE.notes.filter(n => !n.done).length}</span><div class="me-seg">${[['all', 'Бүгд'], ['pin', 'Хадгалсан'], ['done', 'Дууссан']].map(([k, nm]) => `<button data-meb="${k}" class="${f === k ? 'on' : ''}">${nm}</button>`).join('')}</div><span class="sp"></span><button class="me-new" data-menote="1">+ Наалт</button></div>
    <div class="me-cork" id="meCork">${N.map((n, i) => { const rot = ((i * 37) % 7 - 3) * 0.9; return `<div class="me-note${n.done ? ' done' : ''}" data-ment="${n.id}" style="left:${n.x}%;top:${n.y}%;--nc:${n.c || '#fff1a6'};--rot:${rot}deg"><i class="pin" style="--pc:${pins[i % pins.length]}"></i>
        <textarea data-mentx="txt" placeholder="Бичих…">${esc(n.txt || '')}</textarea>
        <div class="me-nf"><span>${esc(String(n.upd || '').slice(5, 10).replace('-', '/'))}</span><span class="sp"></span>${['#fff1a6', '#ffd1dc', '#cdeccf', '#cfe4ff'].map(c => `<button data-mentx="c" data-c="${c}" style="background:${c}"></button>`).join('')}<button data-mentx="pin" class="${n.pin ? 'on' : ''}" title="Хадгалах">★</button><button data-mentx="done" title="Дууссан">✓</button><button data-mentx="del" title="Устгах">×</button></div></div>`; }).join('') || '<div class="me-cork-empty">«+ Наалт» дарж тэмдэглэл нааж болно</div>'}</div></div>`;
}
function meFocusView() {
  const open = MINE.todos.filter(t => !t.done).sort(tdSort).slice(0, 60), m = Math.ceil(MEF.left);
  return `<div class="me-focus"><div class="me-fdial">${meDial(Math.floor(m / 60), m % 60)}<small>⠿ Хугацаа тохируулах бол дугуйг эргүүлнэ</small></div>
    <div class="me-fcard"><i class="tape"></i><small>Фокус таймер</small><b id="meFT">${mmss(m)}</b>
      <div class="me-fpre">${[5, 15, 25, 45, 60].map(x => `<button data-mefp="${x}" class="${ME.fmin === x && !MEF.run ? 'on' : ''}">${x} мин</button>`).join('')}</div>
      <label>Юун дээр ажиллах вэ</label><select id="meFTask"><option value="">Нээлттэй сесс</option>${open.map(t => `<option value="${t.id}"${MEF.task === t.id ? ' selected' : ''}>${esc(t.t)}${t.due ? ' · ' + esc(t.due.slice(5)) : ''}</option>`).join('')}</select>
      <div class="me-frow"><button class="me-fgo" data-mefs="1">${MEF.run ? '❚❚ Түр зогсоох' : MEF.paused ? '▶ Үргэлжлүүлэх' : '▶ Фокус эхлүүлэх'}</button><button class="me-frs" data-mefr="1" title="Шинээр">↺</button></div>
      <label>Сүүлийн сессүүд</label><div class="me-fses">${MINE.focus.length ? MINE.focus.slice(0, 6).map(s => `<div><span>${esc(s.t || 'Нээлттэй сесс')}</span><small>${esc(s.at.slice(5).replace('T', ' '))} · ${s.min} мин</small></div>`).join('') : '<div class="none">Дууссан сесс энд харагдана</div>'}</div>
      <div class="me-ftot">Өнөөдөр: <b>${MINE.focus.filter(s => s.at.slice(0, 10) === today()).reduce((a, s) => a + s.min, 0)} мин</b> фокус</div></div></div>`;
}

/* ---------- render + bind ---------- */
function renderMe() {
  const el = $('#meMain'); if (!el) return;
  const body = { day: meDayView, cal: meCalView, week: meWeekView, board: meBoardView, focus: meFocusView }[ME.v] || meDayView;
  el.innerHTML = `<div class="me-wrap v-${ME.v}">${meHead()}<div class="me-body">${body()}</div></div>`; meBind(el); mePill();
}
const renderMeKeep = () => { const el = $('#meMain'); if (el && !el.hidden) renderMe(); };
function meBind(el) {
  el.querySelectorAll('[data-mev]').forEach(b => b.addEventListener('click', () => { ME.v = b.dataset.mev; meSave(); renderMe(); }));
  const nw = el.querySelector('[data-menew]'); if (nw) nw.addEventListener('click', () => { const i = el.querySelector('.me-add input, .me-wadd input'); if (ME.v === 'board') { el.querySelector('[data-menote]').click(); return; } if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } else { ME.v = 'day'; renderMe(); setTimeout(() => { const j = $('#meMain .me-add input'); if (j) j.focus(); }, 30); } });
  el.querySelectorAll('[data-meadd]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); let v = f.t.value.trim(); if (!v) return; let tm = ''; const m = v.match(/^(\d{1,2})[:.](\d{2})\s+/); if (m) { tm = `${m[1].padStart(2, '0')}:${m[2]}`; v = v.slice(m[0].length); }
    const o = mineAdd(v, f.dataset.meadd); if (o) { o.tm = tm; mineSave(); } renderMe(); const n = $(`#meMain [data-meadd="${f.dataset.meadd}"] input`); if (n) n.focus(); }));
  el.querySelectorAll('[data-meit]').forEach(r => { const [k, id] = r.dataset.meit.split(':'), x = { k, id };
    r.addEventListener('click', e => { const b = e.target.closest('[data-mex]');
      if (k === 'todo') { const t = MINE.todos.find(y => y.id === id); if (!t) return;
        if (b && b.dataset.mex === 'done') { t.done = !t.done; t.doneAt = t.done ? new Date().toISOString().slice(0, 16) : ''; if (t.done && !t.due) t.due = today(); mineSave(); r.classList.toggle('done', t.done); setTimeout(renderMe, 260); }
        else if (b && b.dataset.mex === 'del') { MINE.todos = MINE.todos.filter(y => y !== t); mineSave(); renderMe(); }
        else if (!b && e.target.closest('.t,.hw')) { const sp = e.target.closest('.t,.hw'), inp = document.createElement('input'); inp.className = 'me-edit'; inp.value = t.t; sp.replaceWith(inp); inp.focus(); inp.select(); const fin = ok => { if (ok && inp.value.trim()) { t.t = inp.value.trim(); mineSave(); } renderMe(); }; inp.addEventListener('keydown', e2 => { if (e2.key === 'Enter') fin(true); if (e2.key === 'Escape') fin(false); }); inp.addEventListener('blur', () => fin(true)); }
      } else meGo(x); }); });
  // day view
  const dn = el.querySelector('#meDayNote'); if (dn) { const d = ME.sel || today(); let tm; dn.addEventListener('input', () => { const n = MINE.day[d] = MINE.day[d] || {}; n.txt = dn.value; n.upd = new Date().toISOString().slice(0, 16).replace('T', ' '); clearTimeout(tm); tm = setTimeout(mineSave, 500); }); dn.addEventListener('blur', () => { clearTimeout(tm); mineSave(); }); }
  el.querySelectorAll('[data-medc]').forEach(b => b.addEventListener('click', () => { const d = ME.sel || today(); const n = MINE.day[d] = MINE.day[d] || {}; n.c = b.dataset.medc; mineSave(); renderMe(); }));
  el.querySelectorAll('[data-meday]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.meday; ME.sel = k ? addDays(ME.sel || today(), k) : today(); ME.ym = ME.sel.slice(0, 7); meSave(); renderMe(); }));
  // calendar
  el.querySelectorAll('[data-mesel]').forEach(b => b.addEventListener('click', () => { ME.sel = b.dataset.mesel; if (ME.sel.slice(0, 7) !== ME.ym) { ME.ym = ME.sel.slice(0, 7); } meSave(); renderMe(); }));
  el.querySelectorAll('[data-mem]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.mem, sh = $('#meSheet');
    const go = () => { if (!k) { ME.ym = today().slice(0, 7); ME.sel = today(); } else { const d = meD(ME.ym + '-15'); d.setMonth(d.getMonth() + k); ME.ym = d.toISOString().slice(0, 7); } meSave(); renderMe(); };
    if (sh && k > 0) { const c = sh.cloneNode(true); c.classList.add('me-tear'); c.removeAttribute('id'); sh.parentNode.appendChild(c); go(); const n = $('#meSheet'); if (n) n.parentNode.appendChild(c); setTimeout(() => c.remove(), 750); } else go(); }));
  // week
  el.querySelectorAll('[data-mewk]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.mewk; ME.wk = k ? ME.wk + k : 0; meSave(); renderMe(); }));
  // board
  el.querySelectorAll('[data-meb]').forEach(b => b.addEventListener('click', () => { ME.board = b.dataset.meb; meSave(); renderMe(); }));
  const nb = el.querySelector('[data-menote]'); if (nb) nb.addEventListener('click', () => { const n = { id: uid(), txt: '', c: ['#fff1a6', '#ffd1dc', '#cdeccf', '#cfe4ff'][MINE.notes.length % 4], pin: false, upd: new Date().toISOString().slice(0, 16), x: 38 + Math.random() * 8, y: 30 + Math.random() * 10 }; MINE.notes.unshift(n); ME.board = 'all'; mineSave(); renderMe(); const ta = $(`#meMain [data-ment="${n.id}"] textarea`); if (ta) ta.focus(); });
  const cork = el.querySelector('#meCork');
  el.querySelectorAll('[data-ment]').forEach(c => { const n = MINE.notes.find(x => x.id === c.dataset.ment); if (!n) return; const ta = c.querySelector('textarea');
    let tm; ta.addEventListener('input', () => { n.txt = ta.value; n.upd = new Date().toISOString().slice(0, 16); clearTimeout(tm); tm = setTimeout(mineSave, 500); });
    ta.addEventListener('blur', () => { clearTimeout(tm); if (!n.txt.trim()) { MINE.notes = MINE.notes.filter(x => x !== n); mineSave(); setTimeout(renderMe, 0); } else mineSave(); });
    c.querySelectorAll('button[data-mentx]').forEach(b => { b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => { const k = b.dataset.mentx;
      if (k === 'c') n.c = b.dataset.c; else if (k === 'pin') n.pin = !n.pin; else if (k === 'done') n.done = !n.done; else if (k === 'del') { if (n.txt.trim() && !confirm('Наалтыг устгах уу?')) return; MINE.notes = MINE.notes.filter(x => x !== n); }
      mineSave(); renderMe(); }); });
    /* drag by the paper (not the text) */
    c.addEventListener('pointerdown', e => { if (e.target.closest('textarea,button')) return; e.preventDefault(); const R = cork.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, nx = n.x, ny = n.y; c.classList.add('drag'); c.setPointerCapture(e.pointerId);
      const mv = ev => { n.x = Math.max(0, Math.min(86, nx + (ev.clientX - x0) / R.width * 100)); n.y = Math.max(0, Math.min(80, ny + (ev.clientY - y0) / R.height * 100)); c.style.left = n.x + '%'; c.style.top = n.y + '%'; };
      const up = () => { c.classList.remove('drag'); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); mineSave(); }; c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); }); });
  // focus
  el.querySelectorAll('[data-mefs]').forEach(b => b.addEventListener('click', meFocusStart));
  const fr = el.querySelector('[data-mefr]'); if (fr) fr.addEventListener('click', meFocusReset);
  el.querySelectorAll('[data-mefp]').forEach(b => b.addEventListener('click', () => { if (MEF.run) return; meFocusSet(+b.dataset.mefp); renderMe(); }));
  const ft = el.querySelector('#meFTask'); if (ft) ft.addEventListener('change', () => { MEF.task = ME.ftask = ft.value; meSave(); });
  const dial = el.querySelector('.me-focus #meDial'); if (dial) dial.addEventListener('pointerdown', e => { if (MEF.run) return; e.preventDefault(); dial.setPointerCapture(e.pointerId);
    const set = ev => { const R = dial.getBoundingClientRect(), x = ev.clientX - R.left - R.width / 2, y = ev.clientY - R.top - R.height / 2; let a = Math.atan2(x, -y) / (2 * Math.PI); a = (1 - ((a + 1) % 1)) % 1; const min = Math.max(1, Math.round(a * 60)) || 60; meFocusSet(min); const k = $('#meKnob'); if (k) k.setAttribute('transform', `rotate(${(-(min / 60) * 360).toFixed(2)} 150 150)`); const t = $('#meFT'); if (t) t.textContent = mmss(min * 60); };
    set(e); const up = () => { dial.removeEventListener('pointermove', set); dial.removeEventListener('pointerup', up); renderMe(); }; dial.addEventListener('pointermove', set); dial.addEventListener('pointerup', up); });
}

/* ---------- wiring: a page in the menu (route 'me') ---------- */
(function () {
  const team = $('#teamMain'); if (!team) return;
  const m = document.createElement('main'); m.className = 'main'; m.id = 'meMain'; m.hidden = true; team.after(m);
  const tabs = $('.modtabs'); if (tabs) { const b = document.createElement('button'); b.dataset.mod = 'me'; b.hidden = true; b.textContent = 'Миний өдөр'; tabs.appendChild(b); }
  const _sm = setModule; setModule = function (v) { _sm(v); const on = v === 'me'; m.hidden = !on; if (on) { ['#nestSide', '#bendSide', '#jobsSide', '#infoSide', '#inspSide', '#teamSide', '#planSide', '#ideasSide', '#stockSide'].forEach(s => { const e = $(s); if (e) e.hidden = true; }); renderMe(); } mePill(); };
  const _go = erpGo; erpGo = function (route, o) { _go(route, o); if (route === 'me') document.documentElement.setAttribute('data-erpfull', ''); };
  const _nav = erpNav; erpNav = function () { _nav(); if (!m.hidden) document.documentElement.setAttribute('data-erpfull', ''); };
  const home = ERP_APPS.find(a => a.k === 'home'); if (home && !home.items.some(i => i[0] === 'me')) home.items.splice(1, 0, ['me', 'Миний өдөр']);
  if (typeof ORG_NEW !== 'undefined' && Array.isArray(ORG_NEW) && !ORG_NEW.some(x => x[0] === 'Миний хийх ажил')) try { ORG_NEW.push(['Миний хийх ажил', 'home', () => { ME.v = 'day'; erpGo('me'); setTimeout(() => { const i = $('#meMain .me-add input'); if (i) i.focus(); }, 60); }]); } catch (e) { }
  const mb = $('#btnMine'); if (mb) mb.title = 'Миний хийх ажил (Ctrl+Shift+T) · «Миний өдөр» хуудсыг цэснээс нээнэ';
  setInterval(() => { if (!m.hidden && ME.v !== 'focus' && document.visibilityState === 'visible' && !m.contains(document.activeElement)) { const d = today(); if (ME._d && ME._d !== d) { ME.sel = d; ME.ym = d.slice(0, 7); renderMe(); } ME._d = d; } }, 60000);
})();
