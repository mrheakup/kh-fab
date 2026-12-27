/* ================= Хэрэглэгчийн эрх — who may see and change what =================
   Each person (Баг → Хүмүүс) gets an access level and a 4–6 digit PIN. When «Эрхийн хяналт» is on, the app opens
   with a sign-in card (pick your name, type PIN); the menu, quick «+ Шинэ», launcher and routes follow the level,
   and for the shop level every money amount (₮) is masked on screen and documents with prices cannot be printed.
   PINs are stored as salted SHA-256 hashes in the shared data; the signed-in user is this PC's own (S.me, not synced).
   This is a working-discipline lock for a trusted team, not protection against someone who can open the data file. */
const ACC = [
  ['admin', 'Админ', 'Бүх эрх. Хэрэглэгч, эрх, тохиргоог удирдана'],
  ['office', 'Оффис / менежер', 'Бүх хэсэг — үнэ, санхүү, тайлан'],
  ['eng', 'Инженер', 'Үнийн санал, ажил, инженер, үйлдвэрлэл, чанар, агуулах. Нэхэмжлэх, ашгийн тайлангүй'],
  ['store', 'Агуулах', 'Агуулах, худалдан авалт, хүргэлт, мөшгөлт. Үнийн санал, нэхэмжлэх, тайлангүй'],
  ['shop', 'Цех', 'Ажил, үйлдвэрлэл, инженер, чанар, даалгавар. Үнэ, мөнгөн дүн харагдахгүй']];
const ACC_N = k => (ACC.find(a => a[0] === k) || ACC[1])[1];
const acl = () => (S.acl = S.acl && typeof S.acl === 'object' ? S.acl : { on: false });
const accMe = () => { const p = people().find(x => x.id === S.me); return p ? (p.acc || (acl().on ? 'shop' : 'admin')) : (acl().on ? 'none' : 'admin'); };
const accOn = () => !!acl().on;
const accLvl = () => accOn() ? accMe() : 'admin';
const accNoPrice = () => accLvl() === 'shop';
const accAdmin = () => accLvl() === 'admin';
function accCan(route) {
  const L = accLvl(); if (L === 'admin' || L === 'office') return true; if (L === 'none') return false;
  route = String(route || ''); const app = erpAppOf(route).k, base = route.split(':')[0];
  if (route === 'me' || route === 'team' || route === 'ideas' || route === 'insp') return true;
  if (L === 'eng') return !['rep'].includes(app) && route !== 'docs:invoices';
  if (L === 'shop') return ['mfg', 'cut', 'qual', 'team'].includes(app) && !['docs:scopes', 'mfg:wc'].includes(route) || route === 'stock';
  if (L === 'store') return ['stock', 'buy', 'team'].includes(app) || ['docs:dockets', 'docs:kits', 'mfg:trace', 'jobs', 'mfg:qc'].includes(route);
  return true;
}
const accHome = () => accCan('dash') ? 'dash' : 'me';
/* PIN hashing */
async function accHash(pin, salt) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function accSetPin(p, pin) { p.salt = uid(); p.pin = await accHash(pin, p.salt); save(); }
async function accCheck(p, pin) { return !!p.pin && (await accHash(pin, p.salt || '')) === p.pin; }

/* ---------- sign-in card ---------- */
function accLogin(force) {
  if (!accOn()) return; let ov = $('#accLogin'); if (ov) return;
  if (!force && S.me && people().some(p => p.id === S.me && p.active !== false) && sessionStorage.getItem('kh-acc-ok') === S.me) return;
  const P = people().filter(p => p.active !== false && p.pin);
  ov = document.createElement('div'); ov.id = 'accLogin'; ov.className = 'acc-ov';
  let sel = null, pin = '';
  const draw = () => {
    ov.innerHTML = `<div class="acc-card"><div class="acc-h"><img src="${esc(typeof logoSrc === 'function' ? logoSrc() : '')}" alt=""><div><b>Kh International</b><small>Нэвтрэх</small></div></div>
      ${!sel ? `<p class="acc-q">Та хэн бэ?</p><div class="acc-ppl">${P.map(p => `<button data-ap="${p.id}"><span class="av" style="background:${avCol(p.name)}">${esc(initials(p.name))}</span><b>${esc(p.name)}</b><small>${esc(ACC_N(p.acc))}</small></button>`).join('') || '<p class="note">PIN тохируулсан хүн алга. Админ «Баг → Хүмүүс»-ээс тохируулна.</p>'}</div>
        <button class="acc-lnk" data-arec="1">PIN мартсан / сэргээх код</button>`
      : `<button class="acc-back" data-aback="1">‹ Буцах</button><div class="acc-who"><span class="av" style="background:${avCol(sel.name)}">${esc(initials(sel.name))}</span><b>${esc(sel.name)}</b><small>${esc(ACC_N(sel.acc))}</small></div>
        <div class="acc-dots">${Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="acc-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map(k => `<button data-ak="${k}">${k}</button>`).join('')}</div><p class="acc-err" id="accErr"></p>`}</div>`;
    ov.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { sel = P.find(p => p.id === b.dataset.ap); pin = ''; draw(); });
    const bk = ov.querySelector('[data-aback]'); if (bk) bk.onclick = () => { sel = null; draw(); };
    const rc = ov.querySelector('[data-arec]'); if (rc) rc.onclick = accRecover;
    ov.querySelectorAll('[data-ak]').forEach(b => b.onclick = () => key(b.dataset.ak));
  };
  const key = async k => {
    if (!sel) return; if (k === '⌫') pin = pin.slice(0, -1); else if (k === '✓') return submit(); else if (pin.length < 6) pin += k;
    draw(); if (pin.length >= 4 && pin.length === (sel.pinLen || 4)) submit();
  };
  const submit = async () => {
    if (await accCheck(sel, pin)) { S.me = sel.id; try { sessionStorage.setItem('kh-acc-ok', sel.id); } catch (e) { } save(); ov.remove(); accApply(); toast(`Сайн байна уу, ${sel.name}!`); const r = ERP.route || 'dash'; erpGo(accCan(r) ? r : accHome()); }
    else { pin = ''; draw(); const e = $('#accErr'); if (e) e.textContent = 'PIN буруу байна'; const c = ov.querySelector('.acc-card'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } }
  };
  ov.addEventListener('keydown', e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); else if (e.key === 'Enter') key('✓'); else if (e.key === 'Escape' && sel) { sel = null; draw(); } });
  ov.tabIndex = -1; document.body.appendChild(ov); draw(); setTimeout(() => ov.focus(), 30);
}
async function accRecover() {
  const code = prompt('Сэргээх кодыг оруулна уу (эрхийн хяналтыг асаахад гарсан 8 тэмдэгт):'); if (!code) return;
  const a = acl(); if (a.rec && (await accHash(code.trim().toUpperCase(), a.recSalt || '')) === a.rec) { a.on = false; save(); const o = $('#accLogin'); if (o) o.remove(); accApply(); toast('Эрхийн хяналт түр унтарлаа — Баг → Хүмүүс хэсгээс PIN-ээ шинэчилж дахин асаана уу', 9000); erpGo('team'); if (typeof TM !== 'undefined') { TM.tab = 'people'; } }
  else alert('Код буруу байна');
}
function accLogout() { try { sessionStorage.removeItem('kh-acc-ok'); } catch (e) { } accLogin(true); }

/* ---------- apply: menu, routes, money mask ---------- */
function accApply() {
  const on = accOn(), np = accNoPrice();
  document.documentElement.toggleAttribute('data-noprice', np);
  document.documentElement.setAttribute('data-acc', accLvl());
  try { sbSync(); } catch (e) { } try { erpNav(); } catch (e) { }
  accMask(document.body);
  const u = $('#erpUser'); if (u && on) u.title = `${pName(S.me) || '—'} · ${ACC_N(accMe())} — дарж гарах / хэрэглэгч солих`;
}
const ACC_RX = /(?:[−-]?\d[\d\s\u00a0\u202f,.]*\s?(?:сая\s)?₮|₮\s?[−-]?\d[\d\s\u00a0\u202f,.]*)/g;
function accMask(root) {
  if (!accNoPrice() || !root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.includes('₮') && !(n.parentElement && n.parentElement.closest('script,style,textarea,#accLogin')) ? 1 : 2 });
  const L = []; while (w.nextNode()) L.push(w.currentNode); L.forEach(n => { const v = n.nodeValue.replace(ACC_RX, '•••• ₮'); if (v !== n.nodeValue) n.nodeValue = v; });
  if (!root.querySelectorAll) return;
  root.querySelectorAll('input').forEach(i => { if (/₮/.test(i.value)) i.value = i.value.replace(ACC_RX, '•••• ₮'); });
  /* table columns whose header is a money column (₮, үнэ, дүн, ашиг, margin, зардал) */
  const MONEY_TH = /₮|үнэ|дүн|ашиг|margin|зардал|гэрээ|нэхэмж|төлбөр|орлого|price|amount|cost|profit/i;
  root.querySelectorAll('table').forEach(t => { const hr = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!hr) return; const idx = []; let c = 0; [...hr.cells].forEach(th => { if (MONEY_TH.test(th.textContent)) for (let k = 0; k < (th.colSpan || 1); k++) idx.push(c + k); c += th.colSpan || 1; }); if (!idx.length) return;
    [...t.tBodies].concat(t.tFoot ? [t.tFoot] : []).forEach(b => [...b.rows].forEach(r => { let x = 0; [...r.cells].forEach(td => { if (idx.includes(x) && /\d/.test(td.textContent) && !td.dataset.npm) { td.dataset.npm = 1; td.textContent = '••••'; } x += td.colSpan || 1; }); })); });
  root.querySelectorAll('.erp-kpi,.ds-kpi,.kpi').forEach(k => { if (/₮|сая|ашиг|орлого|борлуулалт|margin/i.test(k.textContent)) k.querySelectorAll('b,strong,.v,.n').forEach(v => { if (/\d/.test(v.textContent)) v.textContent = '••••'; }); });
}
{ let t = 0; new MutationObserver(ms => { if (!accNoPrice() || t) return; t = requestAnimationFrame(() => { t = 0; accMask(document.getElementById('app') || document.body); [...document.body.children].forEach(c => { if (c.id !== 'app' && c.id !== 'accLogin') accMask(c); }); }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); }

/* routes + menus */
{ const _go = erpGo; erpGo = function (route, o) { if (accOn() && !accCan(route)) { toast(`🔒 «${(erpAppOf(route).items.find(i => i[0] === route) || [, route])[1]}» — танд эрх алга (${ACC_N(accLvl())})`); route = accHome(); } return _go(route, o); };
  const _sb = sbSync; sbSync = function () { if (!accOn()) return _sb(); const add = []; ERP_APPS.forEach(a => a.items.forEach(([k]) => { if (!accCan(k) && !ORG.hide.includes(k)) add.push(k); })); ORG.hide.push(...add); try { return _sb(); } finally { ORG.hide = ORG.hide.filter(k => !add.includes(k)); } };
  const _nav = erpNav; erpNav = function () { _nav(); if (!accOn()) return; document.querySelectorAll('#erpNav .erp-menu [data-erp]').forEach(b => { b.hidden = !accCan(b.dataset.erp); }); };
  const _la = erpLaunch; erpLaunch = function (open) { _la(open); if (!accOn()) return; const L = $('#erpLaunch'); if (L) L.querySelectorAll('[data-app]').forEach(b => { const a = ERP_APPS.find(x => x.k === b.dataset.app); b.hidden = !a || !a.items.some(i => accCan(i[0])); }); };
  const ICON_APP = { quote: 'quotes', mfg: 'jobs', buy: 'po', qual: 'mfg:qc', cut: 'nest' };
  const _onm = orgNewMenu; orgNewMenu = function (btn) { if (!accOn()) return _onm(btn); const keep = ORG_NEW.slice(); const ok = keep.filter(([, ic]) => !ICON_APP[ic] || accCan(ICON_APP[ic])); ORG_NEW.length = 0; ORG_NEW.push(...ok); try { return _onm(btn); } finally { ORG_NEW.length = 0; ORG_NEW.push(...keep); } };
  /* documents with prices: no print/PDF/Excel for the shop level */
  const guard = (name, test) => { const f = window[name]; if (typeof f !== 'function') return; window[name] = function (...a) { if (accNoPrice() && test(...a)) { toast('🔒 Үнэтэй баримт хэвлэх эрх алга'); return; } return f.apply(this, a); }; };
  guard('quoteFormOut', () => true); guard('invOut', () => true); guard('jobDocOut', (j, id) => ['quote', 'cost'].includes(id));
  /* job page: hide the quotation step for the shop level */
  const _rjm = renderJobMain; renderJobMain = function () { if (accNoPrice() && ['quote', 'prog', 'acc'].includes(J.sub)) J.sub = 'main'; const r = _rjm.apply(this, arguments); if (accNoPrice()) document.querySelectorAll('[data-jsub="quote"],[data-jsub="prog"],[data-jsub="acc"]').forEach(b => { b.hidden = true; }); return r; };
  const _ss = setModule; setModule = function (v) { _ss(v); if (accOn() && !accCan(erpCurRoute())) erpGo(accHome()); };
}
/* the round user button: sign out / switch */
{ const u = $('#erpUser'); if (u) u.addEventListener('click', e => { if (!accOn()) return; e.stopImmediatePropagation(); if (confirm(`${pName(S.me) || ''} — гарах уу? (хэрэглэгч солих)`)) accLogout(); }, true); }

/* ---------- settings (Баг → «Эрх» dialog) ---------- */
function accDlg() {
  if (accOn() && !accAdmin()) { toast('🔒 Зөвхөн админ эрх тохируулна'); return; }
  let d = $('#accDlg'); if (d) d.remove(); d = document.createElement('div'); d.id = 'accDlg'; d.className = 'acc-ov dim';
  const P = people(), a = acl();
  d.innerHTML = `<div class="acc-set"><div class="acc-sh"><b>🔐 Хэрэглэгчийн эрх</b><span class="sp"></span><button class="btn ghost sm" data-ax="close">✕</button></div>
    <p class="note">Хүн бүрт эрхийн түвшин, 4–6 оронтой PIN өгнө. Хяналтыг асаавал програм нээгдэхэд нэр, PIN асууна. <b>Цех</b> түвшинд мөнгөн дүн (₮) харагдахгүй.</p>
    <table class="dt acc-t"><thead><tr><th>Хүн</th><th>Албан тушаал</th><th>Эрх</th><th>PIN</th></tr></thead><tbody>${P.filter(p => p.active !== false).map(p => `<tr data-apid="${p.id}"><td><span class="av" style="background:${avCol(p.name)}">${esc(initials(p.name))}</span> ${esc(p.name)}${p.id === S.me ? ' <small class="muted">(та)</small>' : ''}</td><td class="muted">${esc(p.role || '')}</td>
      <td><select data-aacc>${ACC.map(([k, n]) => `<option value="${k}"${(p.acc || 'shop') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></td>
      <td>${p.pin ? '<span class="pill ok">✓ тохируулсан</span> ' : '<span class="pill">байхгүй</span> '}<button class="btn ghost sm" data-apin>${p.pin ? 'Солих' : 'Тохируулах'}</button></td></tr>`).join('')}</tbody></table>
    <div class="acc-lv">${ACC.map(([k, n, ds]) => `<div><b>${n}</b><small>${ds}</small></div>`).join('')}</div>
    <div class="acc-foot"><label class="check"><input type="checkbox" id="accOn"${a.on ? ' checked' : ''}><span><b>Эрхийн хяналт асаах</b> — програм нээхэд нэвтэрнэ</span></label><span class="sp"></span>${a.on ? '<button class="btn sm" data-ax="out">Гарах / хэрэглэгч солих</button>' : ''}</div></div>`;
  document.body.appendChild(d);
  d.querySelector('[data-ax="close"]').onclick = () => d.remove(); d.addEventListener('click', e => { if (e.target === d) d.remove(); });
  const out = d.querySelector('[data-ax="out"]'); if (out) out.onclick = () => { d.remove(); accLogout(); };
  d.querySelectorAll('[data-apid]').forEach(tr => { const p = P.find(x => x.id === tr.dataset.apid);
    tr.querySelector('[data-aacc]').onchange = e => { if (p.id === S.me && accOn() && e.target.value !== 'admin') { if (!confirm('Өөрийн админ эрхийг хасвал дахиж эрх тохируулж чадахгүй. Үргэлжлүүлэх үү?')) { e.target.value = 'admin'; return; } } p.acc = e.target.value; save(); accApply(); };
    tr.querySelector('[data-apin]').onclick = async () => { const v = prompt(`${p.name} — шинэ PIN (4–6 орон):`); if (v == null) return; if (!/^\d{4,6}$/.test(v)) { alert('PIN нь 4–6 оронтой тоо байна'); return; } const v2 = prompt('PIN-ээ дахин оруулна уу:'); if (v2 !== v) { alert('Таарсангүй'); return; } p.pinLen = v.length; await accSetPin(p, v); accDlg(); toast(`${p.name} — PIN тохирлоо`); }; });
  d.querySelector('#accOn').onchange = async e => {
    if (!e.target.checked) { a.on = false; save(); accApply(); accDlg(); toast('Эрхийн хяналт унтарлаа'); return; }
    const me = P.find(p => p.id === S.me);
    if (!me) { e.target.checked = false; alert('Эхлээд өөрийгөө сонгоно уу (баруун дээд дугуй товч → нэрээ сонгох), тэгээд өөртөө Админ эрх, PIN тохируулна.'); return; }
    if ((me.acc || 'shop') !== 'admin' || !me.pin) { e.target.checked = false; alert(`${me.name} — өөртөө «Админ» эрх, PIN тохируулсны дараа асаана.`); return; }
    const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
    a.recSalt = uid(); a.rec = await accHash(code, a.recSalt); a.on = true; save(); try { sessionStorage.setItem('kh-acc-ok', S.me); } catch (er) { } accApply(); accDlg();
    alert(`Эрхийн хяналт асаалаа.\n\nСЭРГЭЭХ КОД:  ${code}\n\nЭнэ кодыг бичиж аваад аюулгүй газар хадгална уу. Админ PIN-ээ мартвал үүгээр сэргээнэ. Дахиж харагдахгүй.`);
  };
}
/* entry points: «🔐 Эрх» in the team page header + after start-up */
{ const _rts = typeof renderTeamSide === 'function' ? renderTeamSide : null;
  if (_rts) renderTeamSide = function () { const r = _rts.apply(this, arguments); const s = $('#teamSide'); if (s && !s.querySelector('#accBtn')) { const b = document.createElement('button'); b.id = 'accBtn'; b.className = 'btn ghost sm acc-btn'; b.textContent = '🔐 Хэрэглэгчийн эрх'; b.onclick = accDlg; s.prepend(b); } return r; };
  if (typeof ORG_NEW !== 'undefined') { } }
setTimeout(() => { accApply(); accLogin(); }, 300);
