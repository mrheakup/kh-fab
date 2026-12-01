/* ================= Онлайн мэдээлэл (интернэттэй үед): цаг агаар, агаарын чанар, валютын ханш + нүүр хуудасны баннер, өдрийн зорилт =================
   Эх сурвалж: Open-Meteo (CC BY 4.0, түлхүүргүй), ExchangeRate-API open access (өдөрт 1 шинэчлэгдэнэ). Сүлжээгүй үед сүүлд татсан утгыг харуулна. */
const ONL_LOC = [['ub', 'Улаанбаатар', 47.918, 106.80], ['ot', 'Оюу Толгой', 43.01, 106.86], ['tt', 'Таван толгой', 43.60, 105.55], ['erd', 'Эрдэнэт', 49.03, 104.08], ['dar', 'Дархан', 49.48, 105.95], ['sain', 'Сайншанд', 44.89, 110.14], ['zam', 'Замын-Үүд', 43.72, 111.90], ['hovd', 'Ховд', 48.00, 91.64]];
const ONL = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('kh-onl') || '{}'); } catch (e) { } return Object.assign({ loc: 'ub', wx: null, aq: null, fx: null, fxPrev: null, t: 0, ok: null, err: '' }, o); })();
const onlSave = () => { try { localStorage.setItem('kh-onl', JSON.stringify(ONL)); } catch (e) { } };
const onlLoc = () => ONL_LOC.find(l => l[0] === ONL.loc) || ONL_LOC[0];
const WX = c => c === 0 ? ['Цэлмэг', 'sun'] : c <= 2 ? ['Багавтар үүлтэй', 'part'] : c === 3 ? ['Үүлэрхэг', 'cloud'] : c <= 48 ? ['Манантай', 'fog'] : c <= 57 ? ['Шиврээ бороо', 'rain'] : c <= 67 ? ['Бороотой', 'rain'] : c <= 77 ? ['Цастай', 'snow'] : c <= 82 ? ['Аадар бороо', 'rain'] : c <= 86 ? ['Цасан шуурга', 'snow'] : ['Аянга цахилгаантай', 'storm'];
const WD = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];
async function onlFetch(force) {
  if (!(window.kh && window.kh.netJson)) return; const L = onlLoc();
  if (!force && ONL.t && Date.now() - ONL.t < 20 * 60e3 && ONL.wxLoc === L[0]) return;
  const q = `latitude=${L[2]}&longitude=${L[3]}&timezone=Asia%2FUlaanbaatar`;
  const [w, a, f] = await Promise.all([
    window.kh.netJson(`https://api.open-meteo.com/v1/forecast?${q}&wind_speed_unit=ms&forecast_days=6&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max`),
    window.kh.netJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm2_5,pm10,us_aqi`),
    ONL.fx && ONL.fxDay === today() ? Promise.resolve({ ok: true, data: null }) : window.kh.netJson('https://open.er-api.com/v6/latest/USD')]);
  ONL.ok = !!(w && w.ok); ONL.err = w && !w.ok ? w.err : '';
  if (w && w.ok && w.data && w.data.current) { ONL.wx = w.data; ONL.wxLoc = L[0]; ONL.t = Date.now(); }
  if (a && a.ok && a.data && a.data.current) ONL.aq = a.data.current;
  if (f && f.ok && f.data && f.data.rates && f.data.rates.MNT) { if (ONL.fx && ONL.fxDay !== today()) ONL.fxPrev = ONL.fx; ONL.fx = { r: f.data.rates, upd: f.data.time_last_update_utc || '' }; ONL.fxDay = today(); }
  onlSave(); onlDraw();
}
/* animated weather icons (own drawing) */
function wxIcon(kind, day, sz) {
  sz = sz || 64; const sun = `<g class="wx-sun"><circle cx="32" cy="32" r="11" fill="#fdb022"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="30.5" y="8" width="3" height="8" rx="1.5" fill="#fdb022" transform="rotate(${a} 32 32)"/>`).join('')}</g>`;
  const moon = `<path class="wx-moon" d="M38 14a16 16 0 1 0 12 26A13 13 0 0 1 38 14z" fill="#c7d2fe"/>`, cloud = (x, y, s, c) => `<g class="wx-cloud" transform="translate(${x} ${y}) scale(${s})"><path d="M18 34h28a10 10 0 0 0 0-20 14 14 0 0 0-26-3A9 9 0 0 0 18 34z" fill="${c || '#e4e7ec'}" stroke="#98a2b3" stroke-width=".8"/></g>`;
  const drops = [14, 26, 38].map((x, i) => `<line class="wx-drop" x1="${x + 6}" y1="44" x2="${x + 3}" y2="52" stroke="#2e90fa" stroke-width="2.5" stroke-linecap="round" style="animation-delay:${i * .25}s"/>`).join('');
  const flakes = [14, 26, 38].map((x, i) => `<text class="wx-flake" x="${x + 4}" y="52" font-size="10" fill="#7cd4fd" style="animation-delay:${i * .4}s">❄</text>`).join('');
  const body = kind === 'sun' ? (day === 0 ? moon : sun) : kind === 'part' ? `${day === 0 ? `<g transform="translate(-6 -6) scale(.8)">${moon}</g>` : `<g transform="translate(-8 -8) scale(.85)">${sun}</g>`}${cloud(4, 8, .95)}` : kind === 'cloud' ? `${cloud(-4, 2, .8, '#d0d5dd')}${cloud(6, 10, .95)}` : kind === 'fog' ? `${cloud(4, 0, .9)}<g class="wx-fog"><rect x="10" y="44" width="40" height="3" rx="1.5" fill="#98a2b3"/><rect x="16" y="51" width="34" height="3" rx="1.5" fill="#98a2b3"/></g>` : kind === 'rain' ? `${cloud(4, 0, .95, '#d0d5dd')}${drops}` : kind === 'snow' ? `${cloud(4, 0, .95)}${flakes}` : `${cloud(4, 0, .95, '#98a2b3')}<path class="wx-bolt" d="M32 36l-6 10h6l-3 10 10-14h-6l3-6z" fill="#fdb022"/>`;
  return `<svg class="wx-ic" viewBox="0 0 64 64" width="${sz}" height="${sz}" aria-hidden="true">${body}</svg>`;
}
const aqLvl = v => v == null ? ['—', 'n'] : v <= 12 ? ['Сайн', 'g'] : v <= 35 ? ['Дунд зэрэг', 'm'] : v <= 55 ? ['Эмзэг бүлэгт хортой', 'o'] : v <= 150 ? ['Хортой', 'r'] : ['Маш хортой', 'p'];
/* what the weather means for the shop and site work */
function wxAdvice() {
  const w = ONL.wx; if (!w || !w.current) return []; const c = w.current, d = w.daily || {}, A = [], t = c.temperature_2m, wind = Math.max(c.wind_speed_10m || 0, (c.wind_gusts_10m || 0) * .8), pp = (d.precipitation_probability_max || [])[0] || 0, pm = ONL.aq && ONL.aq.pm2_5;
  if (t < 5) A.push(['warn', `Гадна будах тохиромжгүй (${nf(t, 0)}°C) — будгийн ажлыг дулаан байранд хийнэ (≥ +5°C, чийгшил < 85%).`]);
  if (t <= -10) A.push(['warn', 'Хүйтэн: зузаан хавтан, өндөр бат бэхийн ган (Hardox, Q355+)-ыг гагнахын өмнө халаана (preheat).']);
  if (wind >= 10) A.push(['bad', `Салхи ${nf(wind, 0)} м/с — кранаар өргөх, өндөрт ажиллахыг зогсооно.`]); else if (wind >= 7) A.push(['warn', `Салхи ${nf(wind, 0)} м/с — гадна MIG/MAG гагнуурт хамгаалалтын хаалт хэрэглэнэ, өргөлтөд анхаарна.`]);
  if (pp >= 60) A.push(['warn', `Хур тунадасны магадлал ${pp}% — гадна будаг, ачилт, тээвэрлэлтийг төлөвлөхдөө анхаарна.`]);
  if (pm != null && pm > 55) A.push(['warn', `Агаарын бохирдол PM2.5 ${nf(pm, 0)} мкг/м³ — гадна ажиллах ажилчдад амны хаалт өгнө.`]);
  if (t >= 30) A.push(['warn', 'Халуун — цехэд ус, амралтын завсарлага.']);
  return A;
}
function onlWxHTML(full) {
  const w = ONL.wx, L = onlLoc();
  if (!w || !w.current) return `<div class="wx-card wx-off"><div class="wx-h"><b>Цаг агаар</b>${onlLocSel()}</div><p class="note">${window.kh && window.kh.netJson ? (ONL.ok === false ? 'Интернэт холболтгүй — холбогдмогц автоматаар гарна.' : 'Ачаалж байна…') : 'Зөвхөн компьютерын програмд.'}</p></div>`;
  const c = w.current, d = w.daily || {}, [txt, kind] = WX(c.weather_code), aq = ONL.aq, al = aqLvl(aq && aq.pm2_5), age = Math.round((Date.now() - ONL.t) / 60e3);
  const days = (d.time || []).slice(1, 6).map((t, i) => { const k = WX(d.weather_code[i + 1]); return `<div class="wx-d"><span>${WD[new Date(t + 'T00:00:00').getDay()]}</span>${wxIcon(k[1], 1, 28)}<b>${Math.round(d.temperature_2m_max[i + 1])}°</b><small>${Math.round(d.temperature_2m_min[i + 1])}°</small></div>`; }).join('');
  const adv = full ? wxAdvice() : [];
  return `<div class="wx-card k-${kind}${c.is_day ? '' : ' night'}"><div class="wx-h"><b>Цаг агаар</b>${onlLocSel()}<button class="wx-r" title="Шинэчлэх">↻</button></div>
    <div class="wx-now">${wxIcon(kind, c.is_day, 72)}<div><div class="wx-t"><b data-count="${Math.round(c.temperature_2m)}">${Math.round(c.temperature_2m)}</b>°C</div><div class="wx-s">${txt} · мэдрэгдэх ${Math.round(c.apparent_temperature)}°</div></div></div>
    <div class="wx-m"><span>💨 ${nf(c.wind_speed_10m, 1)} м/с</span><span>💧 ${c.relative_humidity_2m}%</span>${aq ? `<span class="aq aq-${al[1]}" title="PM10 ${nf(aq.pm10 || 0, 0)} · US AQI ${aq.us_aqi ?? '—'}">PM2.5 ${nf(aq.pm2_5, 0)} · ${al[0]}</span>` : ''}${d.sunrise ? `<span>🌅 ${String(d.sunrise[0]).slice(11)} · 🌇 ${String(d.sunset[0]).slice(11)}</span>` : ''}</div>
    <div class="wx-days">${days}</div>
    ${adv.length ? `<div class="wx-adv">${adv.map(([l, t]) => `<div class="${l}">${l === 'bad' ? '⛔' : '⚠'} ${esc(t)}</div>`).join('')}</div>` : ''}
    <div class="wx-src">${esc(L[1])} · ${age < 1 ? 'дөнгөж сая' : age < 60 ? age + ' мин өмнө' : Math.round(age / 60) + ' цагийн өмнө'}${ONL.ok === false ? ' · офлайн' : ''} · Open-Meteo</div></div>`;
}
const onlLocSel = () => `<select class="wx-loc" title="Байршил (цех, захиалагчийн талбай)">${ONL_LOC.map(l => `<option value="${l[0]}"${l[0] === ONL.loc ? ' selected' : ''}>${esc(l[1])}</option>`).join('')}</select>`;
const FX_L = [['USD', '🇺🇸', 'Ам.доллар'], ['CNY', '🇨🇳', 'Юань'], ['EUR', '🇪🇺', 'Евро'], ['RUB', '🇷🇺', 'Рубль'], ['KRW', '🇰🇷', 'Вон'], ['JPY', '🇯🇵', 'Иен']];
const fxMnt = (r, k) => r && r.MNT && r[k] ? r.MNT / r[k] : null;
function onlFxHTML() {
  const f = ONL.fx; if (!f) return `<div class="fx-card"><div class="wx-h"><b>Валютын ханш</b></div><p class="note">${ONL.ok === false ? 'Интернэт холболтгүй.' : 'Ачаалж байна…'}</p></div>`;
  const p = ONL.fxPrev && ONL.fxPrev.r, cv = ONL.fxCv || { a: 1000, c: 'CNY' };
  return `<div class="fx-card"><div class="wx-h"><b>Валютын ханш</b><small>1 нэгж = ₮</small></div>
    <div class="fx-l">${FX_L.map(([k, fl, n]) => { const v = fxMnt(f.r, k), pv = p && fxMnt(p, k), dd = pv ? (v - pv) / pv * 100 : 0; return `<div class="fx-r"><span class="fl">${fl}</span><span class="n"><b>${k}</b><small>${n}</small></span><b class="v">${v == null ? '—' : nf(v, v < 10 ? 2 : 1)}</b><span class="dd ${dd > .05 ? 'up' : dd < -.05 ? 'dn' : ''}">${pv ? (dd >= 0 ? '▲' : '▼') + ' ' + nf(Math.abs(dd), 2) + '%' : ''}</span></div>`; }).join('')}</div>
    <div class="fx-cv"><input type="number" id="fxA" value="${cv.a}" step="any"><select id="fxC">${FX_L.map(([k]) => `<option${k === cv.c ? ' selected' : ''}>${k}</option>`).join('')}</select><span>=</span><b id="fxR">${money((fxMnt(f.r, cv.c) || 0) * cv.a)} ₮</b></div>
    <div class="wx-src">Ханш: Exchange Rate API · ${esc(String(f.upd).slice(5, 16))} · Монголбанкны албан ханшаас бага зэрэг зөрж болно</div></div>`;
}
/* daily goal ring (today's TODOs) + this week's streak */
function onlGoalHTML() {
  const T = typeof MINE !== 'undefined' ? MINE.todos : [], td = today(), due = T.filter(t => (t.due && t.due <= td && (!t.done || (t.doneAt || '').slice(0, 10) === td)) || (t.done && (t.doneAt || '').slice(0, 10) === td)), done = due.filter(t => t.done).length, tot = Math.max(due.length, 1), p = due.length ? done / tot : 0;
  const mon = (() => { const d = new Date(td + 'T00:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); })();
  const wk = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(mon, i), n = T.filter(t => t.done && (t.doneAt || '').slice(0, 10) === d).length; return [d, n]; }), R = 34, L = 2 * Math.PI * R;
  return `<div class="goal-card"><div class="wx-h"><b>Өнөөдрийн зорилт</b><small>${done} / ${due.length} хийх ажил</small></div>
    <div class="goal-b"><svg viewBox="0 0 84 84" class="goal-r"><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--line-2)" stroke-width="8"/><circle cx="42" cy="42" r="${R}" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${L * p} ${L}" transform="rotate(-90 42 42)" class="dn"/><text x="42" y="40" text-anchor="middle" class="gv">${Math.round(p * 100)}%</text><text x="42" y="55" text-anchor="middle" class="gl">${p >= 1 && due.length ? '🔥 бүгд' : 'дууссан'}</text></svg>
    <div class="goal-t">${p >= 1 && due.length ? '<b>Гайхалтай!</b> Өнөөдрийн бүх ажлаа дуусгалаа.' : due.length ? `<b>${due.length - done} зүйл</b> үлдлээ.` : 'Өнөөдөр хугацаатай хийх ажил алга. Шинээр нэмээрэй.'}<div class="goal-w">${wk.map(([d, n]) => `<span class="${n ? 'on' : ''}${d === td ? ' td' : ''}" title="${d}: ${n} дууссан"><i>${n ? '✓' : ''}</i>${WD[new Date(d + 'T00:00:00').getDay()]}</span>`).join('')}</div></div></div></div>`;
}
function onlSideHTML() { return `<div class="onl-side">${onlGoalHTML()}${onlWxHTML(true)}${onlFxHTML()}</div>`; }
function onlBind(el) {
  el.querySelectorAll('.wx-loc').forEach(s => s.addEventListener('change', () => { ONL.loc = s.value; onlSave(); onlFetch(true); }));
  el.querySelectorAll('.wx-r').forEach(b => b.addEventListener('click', () => { b.classList.add('spin'); onlFetch(true); }));
  const a = el.querySelector('#fxA'), c = el.querySelector('#fxC'), r = el.querySelector('#fxR'), up = () => { ONL.fxCv = { a: +a.value || 0, c: c.value }; onlSave(); r.textContent = money((fxMnt(ONL.fx.r, c.value) || 0) * (+a.value || 0)) + ' ₮'; };
  if (a && ONL.fx) { a.addEventListener('input', up); c.addEventListener('change', up); }
}
function onlDraw() {
  const s = $('#onlSide'); if (s) { s.innerHTML = onlSideHTML(); onlBind(s); }
  const h = $('#heroWx'); if (h) h.innerHTML = heroWxHTML();
  const p = $('#tbNet'); if (p) { const on = ONL.ok !== false && navigator.onLine; p.className = 'tb-net ' + (on ? 'on' : 'off'); p.title = on ? 'Интернэттэй — цаг агаар, ханш шинэчлэгдэнэ' : `Интернэтгүй${ONL.t ? ' · сүүлд ' + new Date(ONL.t).toTimeString().slice(0, 5) : ''}`; p.innerHTML = `<i></i>${on ? 'Онлайн' : 'Офлайн'}`; }
}
const heroWxHTML = () => { const w = ONL.wx; if (!w || !w.current) return ''; const c = w.current, k = WX(c.weather_code); return `${wxIcon(k[1], c.is_day, 46)}<span><b>${Math.round(c.temperature_2m)}°C</b><small>${k[0]} · ${esc(onlLoc()[1])}</small></span>`; };
/* ---------- dashboard hero banner ---------- */
function dsHero(act, late) {
  const h = new Date().getHours(), greet = h < 5 ? 'Шөнийн мэнд' : h < 12 ? 'Өглөөний мэнд' : h < 18 ? 'Өдрийн мэнд' : 'Оройн мэнд', me = String(pName(S.me) || '').split(' ').pop();
  let last = null; try { last = findJob(localStorage.getItem('kh-lastjob') || ''); } catch (e) { } if (!last || isQ(last) && !last.qst) last = act.slice().sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))[0] || null;
  let pc = 0; try { pc = last ? Math.round(progCalc(last).pct * 100) : 0; } catch (e) { }
  const dueToday = act.filter(j => j.due === today()).length, td = typeof mineTodos === 'function' ? mineTodos('today').length : 0;
  return `<div class="ds-hero"><div class="hr-t"><span class="hr-date">${['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'][new Date().getDay()]} гараг · ${today()} · <b id="hrClock">${new Date().toTimeString().slice(0, 5)}</b></span>
      <h1>${greet}${me ? `,<br><em>${esc(me)}!</em>` : '!'} 👋</h1><p>${late.length ? `<b>${late.length}</b> ажил хугацаа хэтэрсэн, ` : ''}${dueToday ? `<b>${dueToday}</b> ажил өнөөдөр дуусах, ` : ''}<b>${td}</b> хийх ажил өнөөдөр.</p>
      <div class="hr-a">${last ? `<button class="hr-go" data-hrjob="${last.id}">Үргэлжлүүлэх: ${esc(last.no)} <span>→</span></button>` : ''}<button class="hr-g2" data-go="jobs:new">+ Шинэ ажил</button></div></div>
    <div class="hr-art">${heroArt()}<div class="hr-wx" id="heroWx">${heroWxHTML()}</div></div>
    ${last ? `<div class="hr-cont" data-hrjob="${last.id}"><span class="hr-ci">🏗</span><span class="hr-cn"><b>${esc(last.title || last.no)}</b><small>${esc(last.no)} · ${esc(last.customer || '')}${last.due ? ' · ⏱ ' + esc(last.due) : ''}</small><span class="hr-pb"><i style="width:${pc}%"></i></span></span><b class="hr-pc">${pc}%</b></div>` : ''}</div>`;
}
/* own illustration: workshop with turning gear, swinging crane hook and welding sparks */
function heroArt() {
  return `<svg class="hr-svg" viewBox="0 0 320 190" aria-hidden="true"><defs><linearGradient id="hrB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hr1,#7c8cff)"/><stop offset="1" stop-color="var(--hr2,#5a62e6)"/></linearGradient></defs>
    <ellipse cx="170" cy="178" rx="150" ry="10" fill="rgba(0,0,0,.08)"/>
    <path d="M70 176V92l40-24v24l40-24v24l40-24v108z" fill="url(#hrB)"/><rect x="190" y="60" width="56" height="116" rx="4" fill="var(--hr2,#5a62e6)"/><rect x="204" y="34" width="12" height="30" fill="var(--hr3,#3f46c7)"/>
    <g class="hr-smoke"><circle cx="210" cy="26" r="7" fill="#fff" opacity=".7"/><circle cx="220" cy="16" r="9" fill="#fff" opacity=".5"/><circle cx="232" cy="6" r="10" fill="#fff" opacity=".35"/></g>
    ${[0, 1, 2].map(i => `<rect x="${82 + i * 36}" y="120" width="22" height="16" rx="2" fill="#fff" opacity=".85"/>`).join('')}<rect x="200" y="120" width="36" height="56" rx="3" fill="#fff" opacity=".9"/>
    <g transform="translate(118 150)"><g class="hr-gear"><circle r="16" fill="var(--hr3,#3f46c7)"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="-4" y="-21" width="8" height="8" rx="1.5" fill="var(--hr3,#3f46c7)" transform="rotate(${a})"/>`).join('')}<circle r="6" fill="#fff"/></g></g>
    <path d="M262 176V30h6v146z" fill="#f79009"/><path d="M262 30h-120v5h120z" fill="#f79009"/><path d="M268 30l-6-10-6 10z" fill="#f79009"/>
    <g class="hr-hook"><line x1="160" y1="35" x2="160" y2="88" stroke="#475467" stroke-width="1.5"/><path d="M155 88h10l-2 8a5 5 0 1 1-6 0z" fill="#475467"/><rect x="146" y="98" width="28" height="14" rx="2" fill="#98a2b3"/></g>
    <g transform="translate(286 158)"><rect x="-10" y="-4" width="20" height="22" rx="3" fill="#344054"/><circle cx="0" cy="-10" r="7" fill="#fdb022"/><rect x="-7" y="-14" width="14" height="5" rx="1" fill="#1d2939"/>
      <g class="hr-spark">${[[-22, -2], [-26, 6], [-18, 10], [-28, -6], [-16, -8]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 - i * .15}" fill="#fec84b" style="animation-delay:${i * .12}s"/>`).join('')}</g></g>
  </svg>`;
}
/* last opened job → «Үргэлжлүүлэх» */
{ const _rjm = renderJobMain; renderJobMain = function () { try { if (J.sel) localStorage.setItem('kh-lastjob', J.sel); } catch (e) { } return _rjm.apply(this, arguments); }; }
setInterval(() => { const c = $('#hrClock'); if (c) c.textContent = new Date().toTimeString().slice(0, 5); }, 15000);
window.addEventListener('online', () => { onlFetch(true); onlDraw(); }); window.addEventListener('offline', () => { ONL.ok = false; onlDraw(); });
setTimeout(() => onlFetch(false), 2500); setInterval(() => onlFetch(false), 20 * 60e3);
/* ---------- daily shop hours (bars) ---------- */
function dsDaily() {
  const D = []; for (let i = 13; i >= 0; i--) D.push(addDays(today(), -i)); const H = {}; D.forEach(d => H[d] = 0);
  topJobs().forEach(j => ((j.prog && j.prog.exp) || []).forEach(e => { if (e.cat === 'labor' && H[e.date] != null) H[e.date] += +e.hours || 0; }));
  const mx = Math.max(8, ...Object.values(H)), tot = Object.values(H).reduce((a, b) => a + b, 0);
  return `<div class="ds-card ds-daily"><div class="ds-ch"><h3>Цехийн ажлын цаг</h3><small class="muted">14 хоног · нийт ${nf(tot, 0)} цаг</small></div>
    <div class="dy-b">${D.map((d, i) => `<div class="dy-c${d === today() ? ' td' : ''}" title="${d}: ${nf(H[d], 1)} цаг"><span class="dy-v">${H[d] ? nf(H[d], 0) : ''}</span><i style="height:${Math.max(3, H[d] / mx * 100)}%;animation-delay:${i * 40}ms"></i><small>${d.slice(8)}</small></div>`).join('')}</div></div>`;
}
