/* ================= Telegram мэдэгдэл =================
   A Telegram bot posts what matters to a group or a person: quote approved, new job, job finished or late,
   new NCR, PO delivered, stock below minimum, a task given to someone — plus a short morning summary.
   The bot token and chat live on THIS computer only (localStorage), so only one PC sends; events come from comparing
   the data after every save (changes synced in from the other PC are noticed too). Needs internet on this PC. */
const TGC = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('kh-tg') || '{}'); } catch (e) { } return Object.assign({ on: false, token: '', chat: '', chatName: '', digest: '08:30', lastDigest: '', ev: { won: 1, job: 1, done: 1, late: 1, ncr: 1, po: 1, low: 1, task: 1 } }, o); })();
const tgSaveCfg = () => { try { localStorage.setItem('kh-tg', JSON.stringify(TGC)); } catch (e) { } };
const TG_EV = [['won', '✅ Үнийн санал батлагдсан'], ['job', '🆕 Шинэ ажил нээгдсэн'], ['done', '🏁 Ажил дууссан'], ['late', '⏰ Ажлын хугацаа хэтэрсэн'], ['ncr', '⚠️ Шинэ NCR (үл тохирол)'], ['po', '📦 Худалдан авалт ирсэн'], ['low', '📉 Агуулахын үлдэгдэл доод хэмжээнд'], ['task', '📌 Даалгавар өгсөн']];
const tgEsc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
async function tgApi(method, body, token = TGC.token) {
  let j; if (window.kh && window.kh.tgApi) j = await window.kh.tgApi(token, method, body || {});
  else { const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); j = await r.json().catch(() => ({ ok: false, description: 'HTTP ' + r.status })); }
  if (!j || !j.ok) throw new Error((j && j.description) || 'Telegram алдаа'); return j.result;
}
const TGQ = []; let tgBusy = false;
function tgSend(html) { if (!TGC.on || !TGC.token || !TGC.chat) return; TGQ.push(html); tgPump(); }
async function tgPump() {
  if (tgBusy || !TGQ.length) return; tgBusy = true;
  try { while (TGQ.length) { const batch = TGQ.splice(0, 6).join('\n\n'); try { await tgApi('sendMessage', { chat_id: TGC.chat, text: batch, parse_mode: 'HTML', disable_web_page_preview: true }); } catch (e) { console.warn('telegram', e); TGQ.unshift(batch); setTimeout(() => { tgBusy = false; tgPump(); }, 60000); return; } await new Promise(z => setTimeout(z, 1200)); } }
  finally { if (!TGQ.length) tgBusy = false; else tgBusy = false; }
}
/* ---------- what changed since the last save ---------- */
function tgSnap() {
  const jobs = {}; (S.jobs || []).forEach(j => { jobs[j.id] = { q: isQ(j), qst: j.qst || '', st: j.status || '', due: j.due || '', no: j.no, t: j.title || '', c: j.customer || '', conv: j.convertedTo || '' }; });
  const ncr = {}; try { ncrs().forEach(n => { ncr[n.id] = { no: n.no, t: [n.item, n.desc].filter(Boolean).join(' — '), job: n.job || '' }; }); } catch (e) { }
  const po = {}; try { pos().forEach(p => { po[p.id] = { st: p.status || '', no: p.no, sup: p.supplier || p.sup || '' }; }); } catch (e) { }
  const low = {}; try { stk().forEach(it => { if (stkLow(it)) low[it.id] = { n: stkName(it), q: it.qty, m: it.min, u: it.unit || '' }; }); } catch (e) { }
  const tk = {}; try { tasks().forEach(t => { tk[t.id] = { a: t.assignee || '', t: t.title || '', st: t.status, due: t.due || '' }; }); } catch (e) { }
  return { jobs, ncr, po, low, tk };
}
let TG_PREV = null;
function tgDiff() {
  if (!TGC.on || !TGC.chat) { TG_PREV = null; return; }
  const N = tgSnap(), P = TG_PREV; TG_PREV = N; if (!P) return;
  const E = TGC.ev, by = S.me && typeof pName === 'function' ? ` — ${tgEsc(pName(S.me))}` : '', out = [];
  Object.entries(N.jobs).forEach(([id, j]) => { const o = P.jobs[id];
    if (j.q && E.won && j.qst === 'won' && (!o || o.qst !== 'won')) out.push(`✅ <b>Үнийн санал батлагдлаа</b>\n${tgEsc(j.no)} · ${tgEsc(j.c)}\n${tgEsc(j.t)}${by}`);
    if (!j.q && E.job && !o) out.push(`🆕 <b>Шинэ ажил</b>\n${tgEsc(j.no)} · ${tgEsc(j.c)}\n${tgEsc(j.t)}${j.due ? `\nДуусах: ${tgEsc(j.due)}` : ''}${by}`);
    if (!j.q && E.done && o && !['done', 'given'].includes(o.st) && ['done', 'given'].includes(j.st)) out.push(`🏁 <b>Ажил ${j.st === 'given' ? 'хүлээлгэж өглөө' : 'дууслаа'}</b>\n${tgEsc(j.no)} · ${tgEsc(j.c)}\n${tgEsc(j.t)}${by}`); });
  if (E.ncr) Object.entries(N.ncr).forEach(([id, n]) => { if (!P.ncr[id]) out.push(`⚠️ <b>Шинэ NCR</b> ${tgEsc(n.no)}\n${tgEsc(n.t)}${n.job ? `\nАжил: ${tgEsc((findJob(n.job) || {}).no || '')}` : ''}${by}`); });
  if (E.po) Object.entries(N.po).forEach(([id, p]) => { const o = P.po[id]; if (o && o.st !== p.st && ['part', 'recv'].includes(p.st)) out.push(`📦 <b>${p.st === 'recv' ? 'Бараа бүрэн ирлээ' : 'Бараа хэсэгчлэн ирлээ'}</b>\n${tgEsc(p.no)} · ${tgEsc(p.sup)}${by}`); });
  if (E.low) Object.entries(N.low).forEach(([id, it]) => { if (!P.low[id]) out.push(`📉 <b>Үлдэгдэл бага</b>\n${tgEsc(it.n)}: ${tgEsc(it.q)} ${tgEsc(it.u)} (доод ${tgEsc(it.m)})`); });
  if (E.task) Object.entries(N.tk).forEach(([id, t]) => { const o = P.tk[id]; if (t.a && t.st !== 'done' && (!o || o.a !== t.a) && t.t) out.push(`📌 <b>Даалгавар</b> → ${tgEsc(pName(t.a))}\n${tgEsc(t.t)}${t.due ? `\nХугацаа: ${tgEsc(t.due)}` : ''}${by}`); });
  out.forEach(tgSend);
}
/* ---------- morning summary ---------- */
function tgDigestText() {
  const T = today(), J = (S.jobs || []).filter(j => !isQ(j) && !['done', 'given'].includes(j.status));
  const late = J.filter(j => j.due && j.due < T), dueT = J.filter(j => j.due === T), wk = J.filter(j => j.due > T && j.due <= addDays(T, 7));
  const qx = (S.jobs || []).filter(j => isQ(j) && ['draft', 'sent'].includes(j.qst || 'draft') && typeof qUntil === 'function' && qUntil(j.quote) && qUntil(j.quote) >= T && qUntil(j.quote) <= addDays(T, 3));
  let low = []; try { low = stk().filter(stkLow); } catch (e) { } let nc = []; try { nc = ncrs().filter(n => n.st !== 'closed'); } catch (e) { }
  const L = (arr, f, n = 6) => arr.slice(0, n).map(f).join('\n') + (arr.length > n ? `\n… +${arr.length - n}` : '');
  const dd = new Date(T + 'T12:00:00');
  let s = `☀️ <b>Өглөөний мэнд! ${dd.getMonth() + 1}/${dd.getDate()} — Kh International</b>\n`;
  s += `\n🔧 Идэвхтэй ажил: <b>${J.length}</b>`;
  if (late.length) s += `\n\n⏰ <b>Хугацаа хэтэрсэн (${late.length})</b>\n` + L(late, j => `• ${tgEsc(j.no)} ${tgEsc(j.title || '')} — ${tgEsc(j.due)}`);
  if (dueT.length) s += `\n\n📅 <b>Өнөөдөр дуусах (${dueT.length})</b>\n` + L(dueT, j => `• ${tgEsc(j.no)} ${tgEsc(j.title || '')}`);
  if (wk.length) s += `\n\n🗓 Энэ 7 хоногт: ${wk.length} ажил`;
  if (qx.length) s += `\n\n📄 <b>Хугацаа нь дуусах үнийн санал</b>\n` + L(qx, j => `• ${tgEsc(j.quote && j.quote.no || j.no)} ${tgEsc(j.customer || '')} — ${tgEsc(qUntil(j.quote))}`);
  if (nc.length) s += `\n\n⚠️ Нээлттэй NCR: ${nc.length}`;
  if (low.length) s += `\n\n📉 <b>Захиалах бараа (${low.length})</b>\n` + L(low, it => `• ${tgEsc(stkName(it))}: ${tgEsc(it.qty)} ${tgEsc(it.unit || '')}`);
  return s;
}
function tgDigestCheck() {
  if (!TGC.on || !TGC.chat || !TGC.digest) return; const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, T = today();
  if (TGC.lastDigest === T || hm < TGC.digest || now.getDay() === 0 && TGC.noSun) return; TGC.lastDigest = T; tgSaveCfg(); tgSend(tgDigestText());
}
{ const _s = save; save = function () { const r = _s.apply(this, arguments); clearTimeout(save._tg); save._tg = setTimeout(() => { try { tgDiff(); } catch (e) { console.warn(e); } }, 1500); return r; };
  setTimeout(() => { try { TG_PREV = TGC.on ? tgSnap() : null; } catch (e) { } }, 2500);
  setInterval(() => { try { tgDiff(); tgDigestCheck(); } catch (e) { } }, 60000); setTimeout(tgDigestCheck, 8000); }

/* ---------- settings: a 4th section in «🔗 Холболт» ---------- */
function tgSection() {
  return `<div class="lksec" id="tgSec"><b>4. Telegram мэдэгдэл</b><p class="note">Чухал үйл явдал болон өглөөний товчоог Telegram групп руу илгээнэ. Зөвхөн <u>энэ компьютер</u> илгээнэ — хоёр компьютер дээр зэрэг асааж болохгүй (давхар ирнэ). Интернэт хэрэгтэй.</p>
    ${TGC.token && TGC.chat ? '' : `<ol class="note tg-steps"><li>Telegram дээр <b>@BotFather</b>-д <span class="mono">/newbot</span> гэж бичээд нэр өгнө → <b>token</b> ирнэ.</li><li>Token-ийг доор хуулж «Холбох» дарна.</li><li>Ботоо мэдэгдэл авах групп руугаа нэмээд тэнд нэг мессеж (жишээ: <span class="mono">/start</span>) бичнэ.</li><li>«Чат олох» дарж группээ сонгоно.</li></ol>`}
    <div class="addrow"><input id="tgTok" class="mono" placeholder="123456789:AA…  (bot token)" value="${esc(TGC.token)}" style="flex:1"><button class="btn sm" id="tgConn">Холбох</button></div>
    <div class="addrow"><span class="mono lkpath">${TGC.chat ? '💬 ' + esc(TGC.chatName || TGC.chat) : '— чат сонгоогүй —'}</span><button class="btn sm ghost" id="tgFind">Чат олох</button>${TGC.chat ? '<button class="btn sm ghost" id="tgTest">Туршиж илгээх</button><button class="btn sm ghost" id="tgDig">Товчоо одоо илгээх</button>' : ''}</div>
    <div id="tgChats"></div>
    ${TGC.chat ? `<div class="tg-ev">${TG_EV.map(([k, n]) => `<label class="check"><input type="checkbox" data-tgev="${k}"${TGC.ev[k] ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <div class="addrow"><label class="check"><input type="checkbox" id="tgOn"${TGC.on ? ' checked' : ''}><span><b>Мэдэгдэл асаах</b></span></label><label class="fld" style="display:inline-grid;width:150px">Өглөөний товчоо<input id="tgTime" type="time" value="${esc(TGC.digest || '')}"></label><label class="check"><input type="checkbox" id="tgSun"${TGC.noSun ? ' checked' : ''}><span>Ням гарагт илгээхгүй</span></label></div>` : ''}</div>`;
}
function tgBind(d, re) {
  const q = s => d.querySelector(s);
  q('#tgConn').onclick = async () => { const t = q('#tgTok').value.trim(); if (!/^\d+:[\w-]{20,}$/.test(t)) { toast('Token буруу хэлбэртэй байна'); return; } try { const me = await tgApi('getMe', {}, t); TGC.token = t; TGC.bot = me.username; tgSaveCfg(); toast(`🤖 @${me.username} холбогдлоо — одоо ботоо группт нэмээд «Чат олох» дарна уу`, 7000); re(); } catch (e) { toast('Холбогдсонгүй: ' + e.message, 7000); } };
  q('#tgFind').onclick = async () => { if (!TGC.token) { toast('Эхлээд token оруулж холбоно уу'); return; } try { const U = await tgApi('getUpdates', { limit: 100, allowed_updates: ['message', 'my_chat_member'] }); const C = new Map(); U.forEach(u => { const c = (u.message || u.my_chat_member || {}).chat; if (c) C.set(c.id, c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.username || String(c.id)); });
      const box = q('#tgChats'); box.innerHTML = C.size ? `<div class="tg-chats">${[...C].map(([id, n]) => `<button class="btn sm" data-tgc="${id}" data-n="${esc(n)}">💬 ${esc(n)}</button>`).join('')}</div>` : '<p class="note bad">Чат олдсонгүй. Ботыг группт нэмээд тэнд мессеж бичсэн эсэхээ шалгаад дахин дарна уу. (Групп дээр ботын «privacy»-г BotFather → /setprivacy → Disable болгох хэрэгтэй байж магадгүй.)</p>';
      box.querySelectorAll('[data-tgc]').forEach(b => b.onclick = async () => { TGC.chat = b.dataset.tgc; TGC.chatName = b.dataset.n; TGC.on = true; tgSaveCfg(); TG_PREV = tgSnap(); try { await tgApi('sendMessage', { chat_id: TGC.chat, text: '✅ Kh International — KH Fab мэдэгдэл энэ чатад холбогдлоо.' }); } catch (e) { } toast('Холбогдлоо — туршилтын мессеж илгээлээ'); re(); }); } catch (e) { toast('Алдаа: ' + e.message, 7000); } };
  const ts = q('#tgTest'); if (ts) ts.onclick = async () => { try { await tgApi('sendMessage', { chat_id: TGC.chat, text: `🔔 Туршилт — KH Fab${S.me ? ' (' + pName(S.me) + ')' : ''}` }); toast('Илгээлээ'); } catch (e) { toast('Алдаа: ' + e.message, 7000); } };
  const dg = q('#tgDig'); if (dg) dg.onclick = async () => { try { await tgApi('sendMessage', { chat_id: TGC.chat, text: tgDigestText(), parse_mode: 'HTML' }); toast('Товчоо илгээлээ'); } catch (e) { toast('Алдаа: ' + e.message, 7000); } };
  d.querySelectorAll('[data-tgev]').forEach(c => c.onchange = () => { TGC.ev[c.dataset.tgev] = c.checked ? 1 : 0; tgSaveCfg(); });
  const on = q('#tgOn'); if (on) on.onchange = () => { TGC.on = on.checked; tgSaveCfg(); TG_PREV = TGC.on ? tgSnap() : null; toast(TGC.on ? 'Telegram мэдэгдэл асаалаа' : 'Telegram мэдэгдэл унтарлаа'); };
  const tm = q('#tgTime'); if (tm) tm.onchange = () => { TGC.digest = tm.value; if (TGC.lastDigest === today() && tm.value > new Date().toTimeString().slice(0, 5)) TGC.lastDigest = ''; tgSaveCfg(); };
  const sn = q('#tgSun'); if (sn) sn.onchange = () => { TGC.noSun = sn.checked; tgSaveCfg(); };
}
{ const _lp = linkPanel; linkPanel = async function () { await _lp.apply(this, arguments); const boxes = document.querySelectorAll('.skdlg .lkbox'), box = boxes[boxes.length - 1]; if (!box || box.querySelector('#tgSec')) return;
    const w = document.createElement('div'); w.innerHTML = tgSection(); box.appendChild(w.firstElementChild);
    tgBind(box, () => { const dl = box.closest('.skdlg'); if (dl) dl.remove(); linkPanel().then(() => { const s = document.querySelector('.skdlg #tgSec'); if (s) s.scrollIntoView({ block: 'center' }); }); }); }; }
