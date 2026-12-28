/* ================= Утасны хувилбар — нэмэлт: нэвтрэх (PIN), «Миний» даалгавар, чанарын шалгалт (QC) =================
   Extends the Wi-Fi phone page (link_ui.js MOB): when «Эрхийн хяналт» is on the phone signs in with name + PIN and
   every change is made in that person's name; phones get the person's own tasks and the open QC records to fill in. */
const MOB_SESS = {};
{
  const _state = MOB.state;
  MOB.state = function (b) {
    const s = _state.call(this, b);
    s.acl = typeof accOn === 'function' && accOn();
    s.pinPeople = people().filter(p => p.active !== false && p.pin).map(p => p.name);
    s.tasks = tasks().filter(t => t.status !== 'done').map(t => ({ id: t.id, title: t.title || '', st: t.status, prio: t.prio || 'med', due: t.due || '', who: pName(t.assignee) || '', job: t.jobId ? jobLabel(findJob(t.jobId)) : '' }));
    s.qcs = (typeof qcs === 'function' ? qcs() : []).filter(q => !q.res).slice(0, 40).map(q => ({ id: q.id, no: q.no, type: qcT(q.type)[1], date: q.date, job: mfJobTxt(q.job), item: q.item || '', insp: pName(q.insp) || '', rows: (q.rows || []).map(r => ({ ch: r.ch || '', nom: r.nom || '', tol: r.tol || '', act: r.act || '', ok: r.ok || '' })), note: q.note || '' }));
    return s;
  };
  MOB.login = function (b) {
    const p = people().find(x => x.active !== false && lc(x.name) === lc(String(b.who || '').trim()));
    if (!p) throw new Error('Нэр олдсонгүй');
    return accCheck(p, String(b.pin || '')).then(ok => { if (!ok) throw new Error('PIN буруу'); const s = uid() + uid(); MOB_SESS[s] = p.id; return { ok: true, sess: s, who: p.name, acc: ACC_N(p.acc) }; });
  };
  MOB.ping = function (b) { return { ok: true, who: b.who || '' }; };
  MOB.task = function (b) {
    const t = tasks().find(x => x.id === b.id); if (!t) throw new Error('Даалгавар олдсонгүй'); if (!TSTAT.some(s => s[0] === b.st)) throw new Error('bad state');
    const o = t.status; t.status = b.st; if (b.st === 'done') t.done = today(); if (b.st === 'doing' && !t.assignee) { const p = people().find(x => lc(x.name) === lc(b.who || '')); if (p) t.assignee = p.id; }
    if (b.note) t.desc = (t.desc ? t.desc + '\n' : '') + `📱 ${b.who || ''}: ${b.note}`;
    const j = t.jobId && findJob(t.jobId); if (j) jobLog(`📱 ${b.who || 'Утас'}: даалгавар «${t.title}» ${(TSTAT.find(s => s[0] === o) || [, o])[1]} → ${(TSTAT.find(s => s[0] === b.st) || [, b.st])[1]}`, j);
    save(); setTimeout(mobRefresh, 50); return { ok: true };
  };
  MOB.qc = function (b) {
    const q = qcs().find(x => x.id === b.id); if (!q) throw new Error('Шалгалт олдсонгүй'); if (!['pass', 'cond', 'fail', ''].includes(b.res)) throw new Error('bad result');
    (b.rows || []).forEach((r, i) => { if (q.rows[i]) { q.rows[i].act = String(r.act ?? '').slice(0, 40); q.rows[i].ok = ['ok', 'ng', ''].includes(r.ok) ? r.ok : ''; } });
    if (b.note) q.note = String(b.note).slice(0, 800);
    const p = people().find(x => lc(x.name) === lc(b.who || '')); if (p) q.insp = p.id;
    if (b.res) { q.res = b.res; q.date = today(); } mfLog(q, `📱 ${b.who || 'Утас'}: ${b.res ? (QC_RES.find(r => r[0] === b.res) || [, b.res])[1] : 'хэмжилт хадгалсан'}`);
    if (b.res === 'fail' && b.ncr) { const n = newNCR({ src: 'int', job: q.job, mo: q.mo, qc: q.id, item: q.item, desc: `QC ${q.no} тэнцээгүй${b.note ? ': ' + b.note : ''}` }); mfLog(q, 'NCR ' + n.no + ' нээсэн'); }
    save(); setTimeout(mobRefresh, 50); return { ok: true };
  };
  /* sign-in required for every change while access control is on; the name comes from the session */
  Object.keys(MOB).forEach(k => { if (['state', 'login'].includes(k)) return; const f = MOB[k]; MOB[k] = function (b = {}) { if (typeof accOn === 'function' && accOn()) { const pid = MOB_SESS[b.sess]; if (!pid) throw new Error('Нэвтэрнэ үү'); b.who = pName(pid); b.by = b.by || b.who; } return f.call(this, b); }; });
}

/* ================= Өдөр тутмын үзлэг — утас ↔ компьютер =================
   • the phone gets the last 30 days of inspection records (history per machine, today's status of every machine);
   • a phone save updates the same machine/day/shift record (no duplicates) and this PC shows it at once:
     a notice in the corner with «Нээх», a Windows notification, and the inspection page opens on that day's record. */
{
  const _st = MOB.state;
  MOB.state = function (b) {
    const s = _st.call(this, b), I = IS(), from = addDays(today(), -30);
    s.irecs = I.recs.filter(r => r.date >= from).sort((a, b2) => (b2.date + b2.shift).localeCompare(a.date + a.shift)).slice(0, 400)
      .map(r => ({ id: r.id, mid: r.mid, date: r.date, shift: r.shift, by: r.by || '', chk: r.chk || '', concl: r.concl || '', res: r.res || [], notes: r.notes || [], note: r.note || '', src: r.src || '', at: r.at || '', ph: (r.photos || []).length }));
    return s;
  };
  const _in = MOB.insp;
  MOB.insp = async function (b) {
    const r = await _in.call(this, b), I = IS(), m = I.machines.find(x => x.id === b.mid), rec = I.recs.find(x => x.id === r.id);
    if (m && rec) inspPhoneNotice(m, rec, r.upd);
    return r;
  };
}
function inspPhoneNotice(m, rec, upd) {
  const bad = (rec.res || []).filter(v => v === 'bad').length, txt = `${m.no} ${m.name} — ${rec.by || ''}${bad ? ` · ⚠ ${bad} гэмтэл` : ' · ✓ хэвийн'}`;
  /* if the inspection page is open on this machine's day, it just shows the record */
  if (typeof IN2 !== 'undefined' && $('#inspMain') && !$('#inspMain').closest('[hidden]') && IN2.sel === m.id && IN2.tab === 'today' && (IN2.recId == null || IN2.recId === rec.id)) { IN2.recId = null; try { renderInsp(); } catch (e) { } }
  let box = $('#inspNotes'); if (!box) { box = document.createElement('div'); box.id = 'inspNotes'; box.className = 'insp-notes'; document.body.appendChild(box); }
  const n = document.createElement('div'); n.className = 'insp-note' + (bad ? ' bad' : '');
  n.innerHTML = `<b>📱 ${upd ? 'Үзлэг шинэчлэгдлээ' : 'Шинэ үзлэг ирлээ'}</b><span>${esc(txt)}</span><small>${esc(rec.date)} · ${rec.shift === 'pm' ? 'Үдэш' : 'Өглөө'}${rec.at ? ' · ' + esc(rec.at) : ''}</small><div><button class="btn sm primary">Нээх</button><button class="btn sm ghost" data-x>✕</button></div>`;
  n.querySelector('.primary').onclick = () => { n.remove(); erpGo('insp'); IN2.sel = m.id; IN2.tab = 'today'; IN2.recId = rec.id; renderInsp(); };
  n.querySelector('[data-x]').onclick = () => n.remove();
  box.prepend(n); setTimeout(() => n.classList.add('old'), 20000); while (box.children.length > 4) box.lastChild.remove();
  try { if (window.Notification && Notification.permission !== 'denied') { const show = () => { const no = new Notification(upd ? 'Үзлэг шинэчлэгдлээ' : 'Шинэ үзлэг (утаснаас)', { body: txt, silent: false }); no.onclick = () => { window.focus(); n.querySelector('.primary').click(); }; }; Notification.permission === 'granted' ? show() : Notification.requestPermission().then(p => { if (p === 'granted') show(); }); } } catch (e) { }
}
/* photos of a record on the desktop day view */
{ const _rim = renderInspMain; renderInspMain = function () { const r = _rim.apply(this, arguments); const rec = IN2 && IN2.draft; document.querySelectorAll('#inspMain img[data-irp]').forEach(async im => { const u = rec && rec.photos && rec.photos[+im.dataset.irp]; if (!u) return; im.src = await attData(u); im.onclick = () => { const o = document.createElement('div'); o.className = 'ir-zoom'; o.innerHTML = `<img src="${im.src}">`; o.onclick = () => o.remove(); document.body.appendChild(o); }; }); return r; }; }
