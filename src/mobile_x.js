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
