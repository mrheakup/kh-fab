/* ================= Kh International — speed =================
   1. Saving: the data file is written compactly (scope risks / equipment and acceptance checklists that are still the
      untouched defaults are stored as a marker and rebuilt on load) and serialised in small slices between frames,
      so typing / clicking never freezes while the whole file is written.
   2. Calculations: quoteCalc / progCalc / jobMoney results are reused until something changes (any click, key, input,
      save, or data from the other computer), so lists and the dashboard over thousands of jobs open quickly. */

/* ---------- compact defaults ---------- */
const PF_DEF = (() => { let r = null, e = null, c = null;
  return { risks: () => r || (r = DEF_RISKS.map(([d, cause, p, i, prev, owner]) => ({ d, cause, p, i, prev, owner, note: '' }))),
    equip: () => e || (e = DEF_EQUIP.map(([name, cat, qty, unit, loc, st, stage]) => ({ name, cat, qty, unit, loc, st, stage, note: '' }))),
    checks: () => c || (c = DEF_CHECKS.map(([item, req]) => ({ item, req, res: '', note: '' }))) }; })();
const pfEqArr = (a, b) => { if (!Array.isArray(a) || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (!x || typeof x !== 'object') return false; const kx = Object.keys(x); if (kx.length !== Object.keys(y).length) return false; for (const k of kx) if (x[k] !== y[k]) return false; } return true; };
/* a job → a copy that leaves out default parts (the original is untouched) */
function pfCompactJob(j) {
  const sc = j.scope, ac = j.acc; let s2 = null, a2 = null;
  if (sc && typeof sc === 'object') { const d = []; if (pfEqArr(sc.risks, PF_DEF.risks())) d.push('risks'); if (pfEqArr(sc.equip, PF_DEF.equip())) d.push('equip');
    if (d.length) { s2 = Object.assign({}, sc); d.forEach(k => delete s2[k]); s2._d = d; } }
  if (ac && typeof ac === 'object' && pfEqArr(ac.checks, PF_DEF.checks())) { a2 = Object.assign({}, ac); delete a2.checks; a2._d = ['checks']; }
  if (!s2 && !a2) return j; const o = Object.assign({}, j); if (s2) o.scope = s2; if (a2) o.acc = a2; return o;
}
/* rebuild the left-out defaults */
function pfExpandJob(j) {
  if (!j) return j;
  const sc = j.scope; if (sc && Array.isArray(sc._d)) { sc._d.forEach(k => { if (k === 'risks' && !sc.risks) sc.risks = PF_DEF.risks().map(x => Object.assign({}, x)); if (k === 'equip' && !sc.equip) sc.equip = PF_DEF.equip().map(x => Object.assign({}, x)); }); delete sc._d; }
  const ac = j.acc; if (ac && Array.isArray(ac._d)) { if (!ac.checks) ac.checks = PF_DEF.checks().map(x => Object.assign({}, x)); delete ac._d; }
  return j;
}
const pfExpandAll = () => { (S.jobs || []).forEach(pfExpandJob); };
pfExpandAll();
{ const _jx = jx; jx = function (job) { if (job && ((job.scope && job.scope._d) || (job.acc && job.acc._d))) pfExpandJob(job); return _jx.apply(this, arguments); }; }
if (typeof applyState === 'function') { const _as = applyState; applyState = function () { const r = _as.apply(this, arguments); pfExpandAll(); pfBump(); return r; }; }

/* ---------- serialise in slices ---------- */
function pfStringifySync() { const o = Object.assign({}, S); o.jobs = (S.jobs || []).map(pfCompactJob); return JSON.stringify(o); }
async function pfStringifyAsync() {
  const jobs = (S.jobs || []).slice(), head = Object.assign({}, S); delete head.jobs;
  let txt = JSON.stringify(head); const parts = [], N = 120; let t0 = performance.now();
  for (let i = 0; i < jobs.length; i += N) {
    parts.push(jobs.slice(i, i + N).map(j => JSON.stringify(pfCompactJob(j))).join(','));
    if (performance.now() - t0 > 12) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
  }
  return txt.slice(0, -1) + (txt.length > 2 ? ',' : '') + '"jobs":[' + parts.join(',') + ']}';
}
let pfSaving = null, pfAgain = false, pfDirty = false;
saveNow = function (sync) {
  clearTimeout(saveT); saveT = 0; S._saved = Date.now();
  const write = txt => {
    if (window.kh && window.kh.dataSave) {
      try {
        if (sync && window.kh.dataSaveSync) { window.kh.dataSaveSync(txt); return Promise.resolve({ ok: true }); }
        return window.kh.dataSave(txt).then(r => { if (r && r.error) toast('⚠ Хадгалж чадсангүй: ' + r.error, 8000); else { try { localStorage.removeItem(KEY); } catch (e) { } if (typeof KL !== 'undefined' && KL.on) syncPush(txt); } return r || { ok: true }; });
      } catch (e) { toast('Хадгалж чадсангүй: ' + e.message); return Promise.resolve({ error: e.message }); }
    }
    try { localStorage.setItem(KEY, txt); } catch (e) { if (!saveWarned) { saveWarned = true; toast('⚠ Хөтчийн санах ой дүүрсэн — өгөгдөл хадгалагдсангүй! Desktop програм ашиглах эсвэл «Төсөл хадгалах»-аар нөөцлөнө үү', 9000); } }
    return Promise.resolve({ ok: true });
  };
  pfDirty = false;
  if (sync) return write(pfStringifySync());
  if (pfSaving) { pfAgain = true; return pfSaving; }
  pfSaving = (async () => { try { return await write(await pfStringifyAsync()); } catch (e) { console.error(e); return write(pfStringifySync()); } finally { pfSaving = null; if (pfAgain) { pfAgain = false; setTimeout(() => saveNow(false), 50); } } })();
  return pfSaving;
};
/* saves come after a short pause; an idle moment is used when there is one */
save = function () { pfBump(); pfDirty = true; clearTimeout(saveT); saveT = setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(() => saveNow(false), { timeout: 1500 }); else saveNow(false); }, 900); };

/* ---------- reuse calculation results until something changes ---------- */
let PF_EP = 1, PF_T = Date.now();
function pfBump() { PF_EP++; PF_T = Date.now(); }
['input', 'change', 'drop', 'paste'].forEach(ev => document.addEventListener(ev, pfBump, true));
const PF_MAPS = [], pfForget = job => PF_MAPS.forEach(M => M.delete(job));
const pfMemo = fn => { const M = new WeakMap(); PF_MAPS.push(M); return function (job) {
  if (arguments.length !== 1 || !job || typeof job !== 'object') return fn.apply(this, arguments);
  if (Date.now() - PF_T > 60000) pfBump();
  const c = M.get(job); if (c && c.ep === PF_EP) return c.v;
  const v = fn.call(this, job); M.set(job, { ep: PF_EP, v }); return v; }; };
quoteCalc = pfMemo(quoteCalc); progCalc = pfMemo(progCalc); jobMoney = pfMemo(jobMoney);
/* the open job / quotation form always recalculates (that is where edits happen) */
{ const _rjm = renderJobMain; renderJobMain = function () { const j = typeof findJob === 'function' && J.sel ? findJob(J.sel) : null; if (j) { pfForget(j); (S.jobs || []).forEach(c => { if (c.parent === j.id) pfForget(c); }); } return _rjm.apply(this, arguments); }; }

/* closing the program: if anything is not yet on disk (waiting, or being written in slices), write it now —
   otherwise the next start showed the data from before the last change */
window.addEventListener('beforeunload', () => { if (pfDirty || pfSaving) { try { saveNow(true); } catch (e) { } } });

/* ---------- updates: install as soon as the new version is downloaded ----------
   Before, the new version was installed only when the program was closed, so every start opened the previous
   version first. Now: ready right after start → restarts by itself in 10 s (can be cancelled);
   later → a banner «Шинэ хувилбар бэлэн — Дахин эхлүүлэх». Data is written first. */
const PF_START = Date.now();
function pfInstallNow() { try { saveNow(true); } catch (e) { } try { window.kh.installUpdate(); } catch (e) { } }
function pfUpdBanner(v, auto) {
  if ($('#pfUpd')) return; const b = document.createElement('div'); b.id = 'pfUpd'; b.className = 'pf-upd';
  let n = 10; b.innerHTML = `<span>⬆ <b>v${esc(v || '')}</b> шинэ хувилбар бэлэн.${auto ? ` <span id="pfUpdN">${n}</span> секундын дараа дахин эхэлнэ.` : ''}</span><button class="btn sm primary" id="pfUpdGo">Одоо дахин эхлүүлэх</button><button class="btn sm ghost" id="pfUpdNo">Дараа</button>`;
  document.body.appendChild(b); let t = 0;
  if (auto) t = setInterval(() => { n--; const e = $('#pfUpdN'); if (e) e.textContent = n; if (n <= 0) { clearInterval(t); pfInstallNow(); } }, 1000);
  b.querySelector('#pfUpdGo').onclick = () => { clearInterval(t); b.querySelector('#pfUpdGo').textContent = 'Шинэчилж байна…'; pfInstallNow(); };
  b.querySelector('#pfUpdNo').onclick = () => { clearInterval(t); b.remove(); toast('Програмыг хаахад шинэ хувилбар суугдана'); };
}
if (window.kh && window.kh.onUpdate) window.kh.onUpdate(s => { if (s && s.state === 'ready') pfUpdBanner(s.version, Date.now() - PF_START < 3 * 60 * 1000); });
