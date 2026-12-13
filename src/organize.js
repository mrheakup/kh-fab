/* ================= Kh International — tidy-up: grouped menu, favourites + recent, quick create, hide unused, simpler job page =================
   • Menu items carry a third field (group) → sub-headers inside an app («Тооцоо», «Зураг, DXF»…).
   • ⭐ Favourites and the last 4 visited pages sit at the top of the sidebar; «+ Шинэ» creates the common records in one click.
   • «✎ Цэс тохируулах» hides apps / items nobody uses (per computer) and sets favourites.
   • Job page: «Энгийн / Бүрэн» view. Simple = only the cards needed every day are open, the rest fold to one line
     (click the card header to open / close; remembered). Smart buttons with nothing in them are hidden. */
const ORG = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('kh-org') || '{}'); } catch (e) { } return Object.assign({ fav: ['quotes', 'jobs', 'nest'], hide: [], recent: [], cards: {}, simple: true }, o); })();
const orgSave = () => { try { localStorage.setItem('kh-org', JSON.stringify(ORG)); } catch (e) { } };
const orgItem = k => { for (const a of ERP_APPS) { const i = a.items.find(x => x[0] === k); if (i) return [a, i]; } return null; };
const orgHidden = k => ORG.hide.includes(k);
/* remember visited pages */
{ const _go = erpGo; erpGo = function (route) { const r = _go.apply(this, arguments); try { if (orgItem(route) && route !== 'dash') { ORG.recent = [route, ...ORG.recent.filter(x => x !== route)].slice(0, 6); orgSave(); } } catch (e) { } return r; }; }

const ORG_NEW = [
  ['Үнийн санал', 'quote', () => { const q = newQuote(); erpGo('quotes', { keep: 1 }); J.sel = q.id; J.sub = 'quote'; save(); renderJobs(); erpNav(); }],
  ['Ажил', 'mfg', () => { const j = newJob(); erpGo('jobs', { keep: 1 }); J.sel = j.id; J.sub = 'main'; save(); renderJobs(); erpNav(); }],
  ['Худалдан авалтын захиалга (PO)', 'buy', () => { const p = newPO({}); save(); poGo('po', p.id); }],
  ['Чанарын шалгалт', 'qual', () => { const q = newQC({}); save(); mfGo('qc', q.id); }],
  ['NCR — үл тохирол', 'qual', () => { const n = newNCR({}); save(); mfGo('ncr', n.id); }],
  ['Даалгавар', 'task', () => { const t = newTask({}); save(); erpGo('team'); if (typeof TM !== 'undefined') { TM.sel = t.id; renderTeam(); } }],
  ['Лазер өрөлт', 'cut', () => erpGo('nest')],
  ['Хийх ажил / тэмдэглэл', 'task', () => { if (typeof mineDrawer === 'function') mineDrawer(true); }]];

/* sidebar: same look as before + favourites, recent, groups, hidden items, «+ Шинэ», «✎ Цэс» */
sbSync = function () {
  const sb = $('#erpSb'); if (!sb) return; document.documentElement.toggleAttribute('data-sbmin', SB.min);
  const r = ERP.route || 'dash', cur = erpAppOf(r);
  const badge = { qual: typeof ncrs === 'function' ? ncrs().filter(n => n.st !== 'closed').length : 0, buy: typeof pos === 'function' ? pos().filter(poLate).length : 0, team: typeof tasks === 'function' ? tasks().filter(t => t.status !== 'done' && t.assignee === S.me).length : 0, mfg: topJobs().filter(j => !isQ(j) && !['done', 'given'].includes(j.status) && j.due && j.due < today()).length };
  const fav = ORG.fav.filter(k => orgItem(k) && !orgHidden(k)), rec = ORG.recent.filter(k => orgItem(k) && !orgHidden(k) && !fav.includes(k)).slice(0, 4);
  const qi = k => { const [a, i] = orgItem(k); return `<button data-erp="${k}" class="${k === r ? 'on' : ''}" style="--ac:${a.c}"><i class="sbq-dot"></i>${esc(i[1])}</button>`; };
  const quick = SB.min ? '' : `<div class="sb-quick"><button class="sb-new" id="sbNew">+ Шинэ</button>${fav.length ? `<div class="sbq-h">⭐ Дуртай</div>${fav.map(qi).join('')}` : ''}${rec.length ? `<div class="sbq-h">🕘 Сүүлд</div>${rec.map(qi).join('')}` : ''}</div>`;
  const apps = ERP_APPS.map(a => Object.assign({}, a, { items: a.items.filter(i => !orgHidden(i[0])) })).filter(a => a.items.length);
  sb.querySelector('#sbNav').innerHTML = quick + apps.map(a => { const on = a.k === cur.k, open = on && !SB.min && a.items.length > 1 && (SB.open[a.k] ?? true);
    let g0 = null; const items = a.items.map(([k, n, g]) => { const h = g && g !== g0 ? `<div class="sb-gh">${esc(g)}</div>` : ''; g0 = g || g0; return `${h}<button data-erp="${k}" class="${k === r ? 'on' : ''}">${esc(n)}<i class="sb-star${ORG.fav.includes(k) ? ' on' : ''}" data-star="${k}" title="${ORG.fav.includes(k) ? 'Дуртайгаас хасах' : 'Дуртайд нэмэх'}">★</i></button>`; }).join('');
    return `<div class="sb-g${on ? ' on' : ''}${open ? ' open' : ''}"><button class="sb-i" data-sbapp="${a.k}" title="${esc(a.n)}" style="--ac:${a.c}"><i>${erpIcon(a.ic)}</i><span>${esc(a.n)}</span>${badge[a.k] ? `<em>${badge[a.k]}</em>` : ''}${a.items.length > 1 ? sbChev : ''}</button>
      ${a.items.length > 1 ? `<div class="sb-sub"><div>${items}</div></div>` : ''}</div>`; }).join('') + (SB.min ? '' : `<button class="sb-edit" id="sbEdit">✎ Цэс тохируулах</button>`);
  const td = typeof mineTodos === 'function' ? mineTodos('today').length : 0, late = typeof MINE !== 'undefined' ? MINE.todos.filter(t => !t.done && t.due && t.due < today()).length : 0;
  sb.querySelector('#sbCard').innerHTML = `<div class="sbc-ic">📝</div><b>Миний жагсаалт</b><p>${td ? `Өнөөдөр <b>${td}</b> зүйл${late ? `, <b class="bad">${late}</b> хэтэрсэн` : ''}` : 'Өнөөдрийн жагсаалт хоосон 🎉'}</p><button class="sbc-b">+ Хийх ажил / тэмдэглэл</button>`;
  sb.querySelector('.sbc-b').onclick = () => mineDrawer(true);
  const dark = typeof erpThemeDark === 'function' && erpThemeDark(); sb.querySelector('#sbTg').classList.toggle('on', dark); sb.querySelector('#sbTgL').textContent = dark ? 'Харанхуй' : 'Цайвар';
  const nb = sb.querySelector('#sbNew'); if (nb) nb.onclick = e => { e.stopPropagation(); orgNewMenu(nb); };
  const ed = sb.querySelector('#sbEdit'); if (ed) ed.onclick = orgMenuDlg;
  if (!sb._orgStar) { sb._orgStar = 1; sb.querySelector('#sbNav').addEventListener('click', e => { const s = e.target.closest('[data-star]'); if (!s) return; e.stopPropagation(); e.preventDefault(); const k = s.dataset.star; ORG.fav = ORG.fav.includes(k) ? ORG.fav.filter(x => x !== k) : [...ORG.fav, k]; orgSave(); sbSync(); }, true); }
};
function orgNewMenu(btn) {
  let m = $('#orgNewM'); if (m) { m.remove(); return; }
  m = document.createElement('div'); m.id = 'orgNewM'; m.className = 'org-newm';
  m.innerHTML = ORG_NEW.map(([n, ic], i) => `<button data-on="${i}">${erpIcon(ic)}<span>${esc(n)}</span></button>`).join('');
  document.body.appendChild(m); const b = btn.getBoundingClientRect(); m.style.left = b.left + 'px'; m.style.top = (b.bottom + 4) + 'px';
  m.addEventListener('click', e => { const x = e.target.closest('[data-on]'); if (!x) return; m.remove(); ORG_NEW[+x.dataset.on][2](); });
  setTimeout(() => document.addEventListener('click', function f(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', f); } }), 0);
}
function orgMenuDlg() {
  const d = document.createElement('div'); d.className = 'skdlg';
  d.innerHTML = `<div class="skbox jsu-box org-box"><div class="si-hd"><h3>✎ Цэс тохируулах</h3><button class="btn ghost sm" data-x>✕</button></div>
    <p class="muted">Хэрэглэдэггүй хэсгийн чагтыг авбал цэснээс нуугдана (энэ компьютер дээр). ★ дарж дуртайд нэмнэ — цэсний дээд талд гарна. Өгөгдөл устахгүй.</p>
    <div class="org-apps">${ERP_APPS.map(a => `<div class="org-app"><b style="color:${a.c}">${esc(a.n)}</b>${a.items.map(([k, n, g]) => `<label class="org-it"><input type="checkbox" data-show="${k}"${orgHidden(k) ? '' : ' checked'}${k === 'dash' ? ' disabled' : ''}><span>${esc(n)}${g ? ` <small class="muted">· ${esc(g)}</small>` : ''}</span><i class="sb-star${ORG.fav.includes(k) ? ' on' : ''}" data-fav="${k}">★</i></label>`).join('')}</div>`).join('')}</div>
    <div class="si-ft"><button class="btn ghost" id="orgReset">Анхны байдалд</button><button class="btn primary" data-x>Болсон</button></div></div>`;
  document.body.appendChild(d); const close = () => { d.remove(); sbSync(); erpNav(); };
  d.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', close)); d.addEventListener('click', e => { if (e.target === d) close(); });
  d.addEventListener('change', e => { const k = e.target.dataset.show; if (!k) return; ORG.hide = e.target.checked ? ORG.hide.filter(x => x !== k) : [...ORG.hide, k]; orgSave(); sbSync(); });
  d.addEventListener('click', e => { const s = e.target.closest('[data-fav]'); if (!s) return; e.preventDefault(); const k = s.dataset.fav; ORG.fav = ORG.fav.includes(k) ? ORG.fav.filter(x => x !== k) : [...ORG.fav, k]; s.classList.toggle('on', ORG.fav.includes(k)); orgSave(); sbSync(); });
  d.querySelector('#orgReset').addEventListener('click', () => { ORG.hide = []; ORG.fav = ['quotes', 'jobs', 'nest']; orgSave(); d.remove(); orgMenuDlg(); sbSync(); });
}
/* the app launcher and the top menu skip hidden items too */
{ const _en = erpNav; erpNav = function () { const r = _en.apply(this, arguments); try { $$('#erpNav .erp-menu [data-erp]').forEach(b => { if (orgHidden(b.dataset.erp)) b.remove(); }); } catch (e) { } return r; }; }

/* ---------- job page: simple / full view, foldable cards ---------- */
const ORG_FOLD = ['Төсөв', 'Агуулахаас зарцуулсан', 'Даалгавар', 'Ажлын загвар', 'Түүх', 'Фолдер', 'Худалдан авалт', 'Бүрэлдэхүүн'];
const orgCardKey = c => { const h = c.querySelector(':scope > .bcard-h'); if (!h) return ''; const t = [...h.childNodes].map(n => n.nodeType === 3 ? n.textContent : (n.matches && n.matches('button,.pill,span.sp,small,select,input,a') ? '' : n.textContent)).join('').replace(/[\d·%₮/]+/g, '').replace(/^[^\wА-Яа-яӨөҮүЁё]+/, '').trim(); return t.split(/\s+/).slice(0, 3).join(' '); };
function orgJobPage() {
  const el = $('#jobsMain'), job = findJob(J.sel); if (!el || !job || isQ(job)) return;
  const sheet = el.querySelector('.erp-sheet'); if (!sheet || sheet.dataset.org) return; sheet.dataset.org = 1;
  /* view switch */
  const sw = document.createElement('div'); sw.className = 'org-view';
  sw.innerHTML = `<span class="seg"><button data-ov="1" class="${ORG.simple ? 'on' : ''}" title="Өдөр бүр хэрэглэдэг хэсгүүд л нээлттэй">Энгийн</button><button data-ov="0" class="${ORG.simple ? '' : 'on'}" title="Бүх хэсэг нээлттэй">Бүрэн</button></span><button class="btn sm ghost" data-ofold="all">Бүгдийг хураах</button><button class="btn sm ghost" data-ofold="none">Бүгдийг дэлгэх</button>`;
  sheet.prepend(sw);
  const cards = [...sheet.querySelectorAll(':scope > .jcard')].filter(c => c.querySelector(':scope > .bcard-h'));
  const shut = c => { const k = orgCardKey(c); if (!k) return false; if (ORG.cards[k] != null) return ORG.cards[k]; return ORG.simple && ORG_FOLD.some(f => k.startsWith(f)); };
  cards.forEach(c => { const k = orgCardKey(c); if (!k) return; c.classList.add('org-fold'); c.classList.toggle('org-shut', shut(c));
    c.querySelector(':scope > .bcard-h').addEventListener('click', e => { if (e.target.closest('button,a,select,input,label,summary')) return; const s = !c.classList.contains('org-shut'); c.classList.toggle('org-shut', s); ORG.cards[k] = s; orgSave(); }); });
  sw.addEventListener('click', e => { const b = e.target.closest('[data-ov],[data-ofold]'); if (!b) return;
    if (b.dataset.ov != null) { ORG.simple = b.dataset.ov === '1'; ORG.cards = {}; orgSave(); }
    else cards.forEach(c => { const k = orgCardKey(c); if (k) ORG.cards[k] = b.dataset.ofold === 'all'; });
    orgSave(); renderJobMain(); });
  /* smart buttons: hide empty ones in simple view */
  if (ORG.simple) { const sm = el.querySelector('.erp-smart'); if (sm) { let n = 0; sm.querySelectorAll('[data-sm]').forEach(b => { const v = (b.querySelector('.v') || {}).textContent || ''; if (/^(0|—|0\/0|0%)$/.test(v.trim()) && !['quote', 'scope', 'chat'].includes(b.dataset.sm)) { b.hidden = true; n++; } });
    if (n) { const m = document.createElement('button'); m.className = 'org-more'; m.textContent = `+${n}`; m.title = 'Хоосон товчнуудыг харуулах'; m.addEventListener('click', () => { sm.querySelectorAll('[data-sm][hidden]').forEach(b => b.hidden = false); m.remove(); }); sm.appendChild(m); } } }
}
{ const _rjm = renderJobMain; renderJobMain = function () { const r = _rjm.apply(this, arguments); try { orgJobPage(); } catch (e) { console.error(e); } return r; }; }
setTimeout(() => { try { sbSync(); erpNav(); } catch (e) { } }, 0);
