/* ================= Kh International — «Planner» look (Pebble Planner + Day Planner Pro mix) =================
   Soft gradient background, frosted cards with large radius, pill tabs, a serif greeting over an illustrated landscape
   that follows the time of day (morning / day / evening / night) with a small KH workshop on the hills, a ring for
   today's to-dos and pastel KPI tiles. Two variants: plan (light) and plann (night). It becomes the default once. */
const PL_DARK = () => typeof erpThemeNow === 'function' && erpThemeNow() === 'plann';
const isPlan = () => typeof erpThemeNow === 'function' && /^plann?$/.test(erpThemeNow());
/* sky / hill colours by time of day */
function plPeriod(h) { return h < 5 || h >= 21 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : 'evening'; }
const PL_SKY = {
  morning: { s: ['#ffd9b8', '#ffe9c9', '#cfe6ff'], sun: '#ffb547', hills: ['#a8d5a2', '#7cc27b', '#f5d46b', '#58a86b'], sunY: 0.62 },
  day: { s: ['#8ec5ff', '#b8dcff', '#e6f3ff'], sun: '#ffd23f', hills: ['#9fd69a', '#6dbe73', '#f2cf5b', '#4f9f63'], sunY: 0.28 },
  evening: { s: ['#5b5bd6', '#c47ad8', '#ffb59a'], sun: '#ff8a5b', hills: ['#8d7bd1', '#6a5cc0', '#f0a56b', '#4d3fa3'], sunY: 0.6 },
  night: { s: ['#151a46', '#26306e', '#3c3f8f'], sun: '#f4f1d0', hills: ['#2c3577', '#232b66', '#3a3f8c', '#1a2056'], sunY: 0.3 } };
function plScape(hour) {
  const p = plPeriod(hour), C = PL_SKY[p], W = 1000, H = 300, sx = 760, sy = H * C.sunY;
  const stars = p === 'night' ? Array.from({ length: 40 }, (_, i) => { const x = (i * 197) % W, y = (i * 83) % 150; return `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.6}" fill="#fff" opacity="${0.4 + (i % 5) / 10}"/>`; }).join('') : '';
  const cloud = (x, y, k, o) => `<g transform="translate(${x} ${y}) scale(${k})" opacity="${o}"><ellipse cx="0" cy="0" rx="46" ry="16" fill="#fff"/><ellipse cx="-24" cy="4" rx="28" ry="12" fill="#fff"/><ellipse cx="22" cy="-8" rx="30" ry="16" fill="#fff"/></g>`;
  return `<svg class="pl-scape" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="plSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.s[0]}"/><stop offset=".55" stop-color="${C.s[1]}"/><stop offset="1" stop-color="${C.s[2]}"/></linearGradient>
    <radialGradient id="plSun"><stop offset="0" stop-color="${C.sun}"/><stop offset=".55" stop-color="${C.sun}" stop-opacity=".55"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#plSky)"/>${stars}
    <circle cx="${sx}" cy="${sy}" r="120" fill="url(#plSun)" opacity=".55"/><circle class="pl-sun" cx="${sx}" cy="${sy}" r="${p === 'night' ? 26 : 38}" fill="${C.sun}"/>${p === 'night' ? `<circle cx="${sx + 11}" cy="${sy - 8}" r="22" fill="${C.s[1]}"/>` : ''}
    <g class="pl-clouds">${p === 'night' ? '' : cloud(250, 70, 1, .85) + cloud(540, 46, .7, .7) + cloud(880, 96, .8, .6)}</g>
    <g transform="translate(0 -78)"><path d="M0 210 C120 170 260 165 380 190 S620 230 760 190 S940 150 1000 170 V300 H0Z" fill="${C.hills[0]}"/>
    <path d="M0 240 C140 205 300 215 430 236 S700 255 820 224 S960 205 1000 214 V300 H0Z" fill="${C.hills[1]}"/>
    <path d="M0 262 C180 240 360 250 520 268 S820 280 1000 252 V300 H0Z" fill="${C.hills[2]}"/>
    <g transform="translate(820 176)" opacity="${p === 'night' ? .9 : .95}"><path d="M0 52V22l18-11v11l18-11v11l18-11v41z" fill="${C.hills[3]}"/><rect x="58" y="6" width="9" height="46" fill="${C.hills[3]}"/>
      <rect x="6" y="32" width="8" height="7" rx="1" fill="${p === 'night' ? '#ffd76a' : '#fff'}" opacity=".9"/><rect x="24" y="32" width="8" height="7" rx="1" fill="${p === 'night' ? '#ffd76a' : '#fff'}" opacity=".9"/><rect x="42" y="32" width="8" height="7" rx="1" fill="${p === 'night' ? '#ffd76a' : '#fff'}" opacity=".9"/>
      <path d="M86 52V-6h3v58z M89 -6h-46v2h46z" fill="#f79009"/><line class="pl-hook" x1="52" y1="-4" x2="52" y2="16" stroke="#475467" stroke-width="1.2"/></g>
    <path d="M0 284 C200 270 420 282 600 290 S860 296 1000 280 V300 H0Z" fill="${C.hills[3]}" opacity=".85"/><rect y="298" width="${W}" height="90" fill="${C.hills[3]}" opacity=".85"/></g>
  </svg>`;
}
/* ring for today's to-dos */
function plRing() {
  let tot = 0, done = 0; try { const T = (MINE.todos || []).filter(t => t.due === today() || (!t.due && !t.done)); tot = T.length; done = T.filter(t => t.done).length; } catch (e) { }
  const pc = tot ? done / tot : 0, R = 34, L = 2 * Math.PI * R;
  return `<div class="pl-ring" title="Өнөөдрийн хийх ажил"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${R}" class="pl-r0"/><circle cx="42" cy="42" r="${R}" class="pl-r1" stroke-dasharray="${(L * pc).toFixed(1)} ${L.toFixed(1)}"/></svg><span><b>${done}/${tot}</b><small>өнөөдөр</small></span></div>`;
}
/* hero: landscape behind the existing greeting, ring on the right */
{ const _h = dsHero; dsHero = function () { const html = _h.apply(this, arguments); if (!isPlan()) return html; return html.replace('<div class="ds-hero">', `<div class="ds-hero pl-hero">${plScape(new Date().getHours())}`).replace('<div class="hr-art">', `<div class="hr-art">${plRing()}`); }; }
/* theme names in the picker, the day/night switch, and the one-time switch to the new look */
(() => {
  const sel = document.getElementById('skinSel');
  if (sel && !sel.querySelector('[value="plan"]')) { sel.insertAdjacentHTML('afterbegin', '<option value="plan">Planner — цайвар (шинэ)</option><option value="plann">Planner — шөнө (шинэ)</option>'); sel.value = erpThemeNow(); }
  try { if (!localStorage.getItem('kh-plan-v1')) { localStorage.setItem('kh-plan-v1', '1'); erpTheme(erpThemeDark() ? 'plann' : 'plan'); } } catch (e) { }
  const tg = document.querySelector('#sbTg');
  if (tg) tg.addEventListener('click', e => { const k = erpThemeNow(); if (k === 'plan' || k === 'plann') { e.stopImmediatePropagation(); erpTheme(k === 'plan' ? 'plann' : 'plan'); try { localStorage.setItem('kh-erpt-light', 'plan'); } catch (x) { } if (ERP.route === 'dash') erpGo('dash'); } }, true);
})();
