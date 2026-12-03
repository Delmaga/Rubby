/* ==========================================================================
   RUBBY BUSINESS — socle commun des applis métier (RH, Compta, Informatique, CVC/SAV)
   • Données en ligne (table biz_records, une ligne = un enregistrement JSON),
     protégées par module : seuls l'admin et les rôles spéciaux concernés y accèdent.
   • Composants : navigation, tableaux (tri, recherche, filtres, export CSV),
     fiches (formulaires typés), documents joints, indicateurs, graphiques, impression.
   • Mise à jour en direct quand un collègue modifie une donnée.
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sb = () => N.account && N.account.sb;
  const B = window.RBIZ = { esc };

  /* ---------- formats ---------- */
  B.money = (v, cur = '€') => (Number(v) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + cur;
  B.num = v => (Number(v) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  B.date = v => v ? new Date(v).toLocaleDateString('fr-FR') : '';
  B.dt = v => v ? new Date(v).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  B.today = () => new Date().toISOString().slice(0, 10);
  B.days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  B.workdays = (a, b) => { let n = 0; const d = new Date(a), e = new Date(b); if (isNaN(d) || isNaN(e)) return 0; while (d <= e) { const w = d.getDay(); if (w && w !== 6) n++; d.setDate(d.getDate() + 1); } return n; };

  /* ---------- données ---------- */
  const CACHE = {};
  B.list = async (mod, kind, force) => {
    const k = mod + ':' + kind; if (!force && CACHE[k] && Date.now() - CACHE[k].at < 15000) return CACHE[k].rows;
    const { data, error } = await sb().from('biz_records').select('id, data, created_at, updated_at, created_by').eq('module', mod).eq('kind', kind).order('updated_at', { ascending: false }).limit(5000);
    if (error) throw new Error(error.message);
    const rows = (data || []).map(r => Object.assign({ _id: r.id, _created: r.created_at, _updated: r.updated_at }, r.data)); CACHE[k] = { at: Date.now(), rows }; return rows;
  };
  B.get = async (mod, kind, id) => (await B.list(mod, kind)).find(r => r._id === id);
  B.save = async (mod, kind, rec, id) => {
    const data = {}; for (const [k, v] of Object.entries(rec)) if (!k.startsWith('_')) data[k] = v;
    const q = id ? sb().from('biz_records').update({ data }).eq('id', id).select('id').single() : sb().from('biz_records').insert({ module: mod, kind, data }).select('id').single();
    const { data: r, error } = await q; if (error) throw new Error(error.message); delete CACHE[mod + ':' + kind]; N.emit('biz:changed', { mod, kind }); return r.id;
  };
  B.remove = async (mod, kind, id) => { const { error } = await sb().from('biz_records').delete().eq('id', id); if (error) throw new Error(error.message); delete CACHE[mod + ':' + kind]; N.emit('biz:changed', { mod, kind }); };
  B.next = async (mod, key) => { const { data, error } = await sb().rpc('biz_next', { m: mod, k: key }); if (error) throw new Error(error.message); return data; };
  B.invalidate = mod => { for (const k of Object.keys(CACHE)) if (k.startsWith(mod + ':')) delete CACHE[k]; };
  /* documents joints */
  B.docs = async (mod, path) => { const { data, error } = await sb().storage.from('biz').list(mod + '/' + path, { limit: 500 }); if (error) throw new Error(error.message); return (data || []).filter(x => x.id); };
  B.upload = async (mod, path, file) => { const { error } = await sb().storage.from('biz').upload(mod + '/' + path + '/' + file.name.replace(/[\\/]/g, '-'), file, { upsert: true }); if (error) throw new Error(error.message); };
  B.openDoc = async (mod, path, name) => { const { data, error } = await sb().storage.from('biz').createSignedUrl(mod + '/' + path + '/' + name, 300, { download: name }); if (error) throw new Error(error.message); (window.rubbyNative && rubbyNative.openExternal) ? rubbyNative.openExternal(data.signedUrl) : window.open(data.signedUrl); };
  B.delDoc = async (mod, path, name) => { const { error } = await sb().storage.from('biz').remove([mod + '/' + path + '/' + name]); if (error) throw new Error(error.message); };
  /* temps réel : un collègue modifie → on rafraîchit */
  let chan = null;
  N.on('account', a => { try { if (chan) sb().removeChannel(chan); } catch (e) {} chan = null; if (!a || !a.profile || !sb() || N.secondary) return;
    chan = sb().channel('biz-live').on('postgres_changes', { event: '*', schema: 'public', table: 'biz_records' }, p => { const r = p.new && p.new.module ? p.new : p.old; if (r && r.module) { B.invalidate(r.module); N.emit('biz:changed', { mod: r.module, kind: r.kind, remote: true }); } }).subscribe(); });

  /* ---------- formulaire typé ----------
     champ : { k, l, t: text|number|money|date|select|textarea|email|tel|check|ref|tags|color|percent, o: options, ref: {kind, label}, req, w: 2 (pleine largeur), def, ro } */
  B.fieldHTML = (f, v, refs) => {
    const val = v == null ? (typeof f.def === 'function' ? f.def() : f.def == null ? '' : f.def) : v, a = `data-k="${f.k}" ${f.ro ? 'readonly' : ''} ${f.req ? 'required' : ''}`;
    let inp;
    if (f.t === 'textarea') inp = `<textarea class="nv-in" rows="${f.rows || 3}" ${a}>${esc(val)}</textarea>`;
    else if (f.t === 'select') inp = `<select class="nv-in" ${a}>${(f.empty === false ? '' : '<option value=""></option>')}${(typeof f.o === 'function' ? f.o() : f.o).map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    else if (f.t === 'ref') inp = `<select class="nv-in" ${a}><option value=""></option>${(refs[f.ref.kind] || []).map(r => `<option value="${r._id}" ${r._id === val ? 'selected' : ''}>${esc(typeof f.ref.label === 'function' ? f.ref.label(r) : r[f.ref.label])}</option>`).join('')}</select>`;
    else if (f.t === 'check') inp = `<label class="rbz-ck"><input type="checkbox" ${a} ${val ? 'checked' : ''}> ${esc(f.cl || 'Oui')}</label>`;
    else if (f.t === 'tags') inp = `<input class="nv-in" ${a} value="${esc(Array.isArray(val) ? val.join(', ') : val)}" placeholder="séparés par des virgules">`;
    else inp = `<input class="nv-in" type="${{ number: 'number', money: 'number', percent: 'number', date: 'date', email: 'email', tel: 'tel', color: 'color', time: 'time', month: 'month' }[f.t] || 'text'}" ${f.t === 'money' ? 'step="0.01"' : f.t === 'number' || f.t === 'percent' ? 'step="any"' : ''} ${a} value="${esc(val)}">`;
    return `<label class="rbz-f ${f.w === 2 || f.t === 'textarea' ? 'w2' : ''}"><span>${esc(f.l)}${f.req ? ' *' : ''}</span>${inp}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`;
  };
  B.readForm = (el, fields) => { const o = {}; for (const f of fields) { const i = el.querySelector(`[data-k="${f.k}"]`); if (!i) continue; let v = f.t === 'check' ? i.checked : i.value; if (['number', 'money', 'percent'].includes(f.t)) v = v === '' ? null : Number(v); if (f.t === 'tags') v = String(v).split(',').map(x => x.trim()).filter(Boolean); o[f.k] = v; } return o; };
  B.validate = (o, fields) => { for (const f of fields) if (f.req && (o[f.k] == null || o[f.k] === '' || (Array.isArray(o[f.k]) && !o[f.k].length))) return 'Champ obligatoire : ' + f.l; return null; };
  B.loadRefs = async (mod, fields) => { const refs = {}; for (const f of fields) if (f.t === 'ref' && !refs[f.ref.kind]) refs[f.ref.kind] = await B.list(f.ref.mod || mod, f.ref.kind); return refs; };
  B.form = async (title, fields, rec, opts) => {
    opts = opts || {}; const refs = await B.loadRefs(opts.mod, fields);
    return N.ui.dialog({ title, wide: true, html: `<div class="rbz-form">${fields.map(f => B.fieldHTML(f, rec ? rec[f.k] : undefined, refs)).join('')}</div>${opts.extra || ''}`,
      buttons: [{ l: 'Annuler', v: null }, ...(opts.del ? [{ l: 'Supprimer', v: '__del' }] : []), { l: opts.ok || 'Enregistrer', pri: true, v: el => { const o = B.readForm(el, fields); const er = B.validate(o, fields); if (er) { N.notify({ title, body: er }); return undefined; } return o; } }] });
  };

  /* ---------- tableau générique ---------- */
  B.table = (el, cfg) => {
    /* cfg : { rows, cols:[{k,l,f(r),t,sum}], search:true, filters:[{k,l,o}], onOpen(r), actions:html, title, exportName, empty, rowClass(r) } */
    let q = '', sortK = cfg.sort || null, dir = cfg.dir || -1; const flt = {};
    const val = (r, c) => c.v ? c.v(r) : r[c.k];
    const draw = () => {
      let rows = cfg.rows.filter(r => !q || cfg.cols.some(c => String(c.f ? c.f(r) : val(r, c) ?? '').toLowerCase().includes(q)) && true);
      for (const [k, v] of Object.entries(flt)) if (v) rows = rows.filter(r => String(r[k] ?? '') === v);
      if (sortK) { const c = cfg.cols.find(x => x.k === sortK) || { k: sortK }; const cmp = (x, y) => x == null && y == null ? 0 : x == null ? -1 : y == null ? 1 : typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', { numeric: true }); rows = rows.slice().sort((a, b) => cmp(val(a, c), val(b, c)) * dir); }
      const sums = cfg.cols.some(c => c.sum) ? `<tfoot><tr>${cfg.cols.map(c => `<td>${c.sum ? (c.t === 'money' ? B.money(rows.reduce((s, r) => s + (Number(val(r, c)) || 0), 0)) : B.num(rows.reduce((s, r) => s + (Number(val(r, c)) || 0), 0))) : ''}</td>`).join('')}</tr></tfoot>` : '';
      el.querySelector('.rbz-tb').innerHTML = `<table class="rbz-t"><thead><tr>${cfg.cols.map(c => `<th data-s="${c.k}" class="${c.t === 'money' || c.t === 'number' ? 'r' : ''}">${esc(c.l)}${sortK === c.k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr data-i="${i}" class="${cfg.rowClass ? cfg.rowClass(r) : ''}">${cfg.cols.map(c => `<td class="${c.t === 'money' || c.t === 'number' ? 'r' : ''}">${c.f ? c.f(r) : c.t === 'money' ? B.money(val(r, c)) : c.t === 'date' ? B.date(val(r, c)) : esc(val(r, c))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cfg.cols.length}" class="rbz-empty">${esc(cfg.empty || 'Rien pour l’instant.')}</td></tr>`}</tbody>${sums}</table>`;
      el.querySelector('.rbz-count').textContent = rows.length + ' élément' + (rows.length > 1 ? 's' : '');
      el._rows = rows;
    };
    el.innerHTML = `<div class="rbz-tbar">${cfg.title ? `<h2>${esc(cfg.title)}</h2>` : ''}<input class="nv-in rbz-q" placeholder="Rechercher…">${(cfg.filters || []).map(f => `<select class="nv-in rbz-fl" data-fk="${f.k}"><option value="">${esc(f.l)} : tous</option>${f.o.map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}">${esc(l)}</option>`; }).join('')}</select>`).join('')}<span class="rbz-count"></span><span class="sp"></span>${cfg.actions || ''}<button class="nv-btn sm" data-csv>⬇ CSV</button></div><div class="rbz-tb"></div>`;
    el.querySelector('.rbz-q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
    el.querySelectorAll('.rbz-fl').forEach(s => s.onchange = () => { flt[s.dataset.fk] = s.value; draw(); });
    el.querySelector('.rbz-tb').onclick = e => { const th = e.target.closest('th[data-s]'); if (th) { if (sortK === th.dataset.s) dir = -dir; else { sortK = th.dataset.s; dir = 1; } return draw(); } const tr = e.target.closest('tr[data-i]'); if (tr && cfg.onOpen && !e.target.closest('button,a,input')) cfg.onOpen(el._rows[+tr.dataset.i], e); };
    el.querySelector('[data-csv]').onclick = () => B.csv(cfg.exportName || 'export', cfg.cols, el._rows || cfg.rows);
    draw(); return { draw, setRows: r => { cfg.rows = r; draw(); } };
  };
  B.csv = (name, cols, rows) => {
    const cell = v => { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const txt = '﻿' + cols.map(c => cell(c.l)).join(';') + '\n' + rows.map(r => cols.map(c => { const v = c.csv ? c.csv(r) : c.v ? c.v(r) : r[c.k]; return cell(c.t === 'money' || c.t === 'number' ? String(Number(v) || 0).replace('.', ',') : Array.isArray(v) ? v.join(', ') : v); }).join(';')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name + '-' + B.today() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  /* ---------- indicateurs et graphiques (SVG, sans librairie) ---------- */
  B.kpis = list => `<div class="rbz-kpis">${list.map(k => `<div class="rbz-k ${k.tone || ''}"><small>${esc(k.l)}</small><b>${k.v}</b>${k.s ? `<span>${k.s}</span>` : ''}</div>`).join('')}</div>`;
  B.bars = (data, o) => { o = o || {}; const W = o.w || 560, H = o.h || 200, max = Math.max(1, ...data.map(d => Math.abs(d.v))), bw = (W - 40) / Math.max(1, data.length);
    return `<svg class="rbz-chart" viewBox="0 0 ${W} ${H + 30}" preserveAspectRatio="none">${[0, .5, 1].map(f => `<line x1="30" x2="${W}" y1="${10 + (H - 10) * (1 - f)}" y2="${10 + (H - 10) * (1 - f)}" class="g"/><text x="26" y="${14 + (H - 10) * (1 - f)}" class="ax" text-anchor="end">${o.money ? (max >= 10000 ? Math.round(max * f / 1000) + 'k' : Math.round(max * f) + ' €') : Math.round(max * f * 10) / 10}</text>`).join('')}
      ${data.map((d, i) => { const h = (H - 10) * Math.abs(d.v) / max; return `<rect x="${34 + i * bw + bw * .15}" y="${H - h}" width="${bw * .7}" height="${Math.max(1, h)}" rx="3" class="${d.v < 0 ? 'neg' : d.c || ''}"><title>${esc(d.l)} : ${o.money ? B.money(d.v) : B.num(d.v)}</title></rect><text x="${34 + i * bw + bw / 2}" y="${H + 16}" class="ax" text-anchor="middle">${esc(d.l)}</text>`; }).join('')}</svg>`; };
  B.donut = (data, o) => { o = o || {}; const tot = data.reduce((s, d) => s + d.v, 0) || 1; let a = 0; const C = ['#e11d48', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#64748b', '#ec4899', '#14b8a6'];
    return `<div class="rbz-donut"><svg viewBox="0 0 42 42">${data.map((d, i) => { const p = d.v / tot * 100, s = `<circle r="15.9" cx="21" cy="21" fill="none" stroke="${d.c || C[i % C.length]}" stroke-width="6" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${25 - a}"><title>${esc(d.l)}</title></circle>`; a += p; return s; }).join('')}<text x="21" y="23" text-anchor="middle" class="dc">${o.center || ''}</text></svg><ul>${data.map((d, i) => `<li><i style="background:${d.c || C[i % C.length]}"></i>${esc(d.l)} <b>${o.money ? B.money(d.v) : B.num(d.v)}</b></li>`).join('')}</ul></div>`; };

  /* ---------- impression (factures, fiches, rapports) ---------- */
  B.print = (title, html) => {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:13px/1.45 system-ui,Segoe UI,Arial;color:#111;margin:32px}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border-bottom:1px solid #ddd;padding:7px 6px;text-align:left}th{background:#f4f4f5}.r{text-align:right}.muted{color:#666}.tot td{font-weight:700;border-top:2px solid #111}.box{border:1px solid #ddd;border-radius:8px;padding:10px 12px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}@page{margin:14mm}</style></head><body>${html}</body></html>`); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(() => f.remove(), 2000); }, 300);
  };

  /* ---------- appli métier : coque (menu + vues) ---------- */
  B.app = def => {
    N.app({ id: def.id, name: def.name, icon: def.icon || 'briefcase', color: def.color, cat: 'Entreprise', system: true, single: true, pin: false, w: 1240, h: 760, size: '3 Mo', desc: def.desc,
      launch(win, args) {
        if (!N.account || !N.account.profile) { win.body.innerHTML = '<p style="padding:24px">Connecte-toi pour utiliser cette appli.</p>'; return; }
        let view = (args && args.view) || def.views[0][0];
        win.body.innerHTML = `<div class="rbz"><nav><div class="rbz-brand" style="--c:${def.color}"><b>${esc(def.name)}</b><small>${esc(def.tag || '')}</small></div>${def.views.map(([k, l, ic]) => k === '-' ? `<h6>${esc(l)}</h6>` : `<button data-v="${k}"><span>${ic || ''}</span>${esc(l)}</button>`).join('')}</nav><main></main></div>`;
        const main = win.body.querySelector('main'), nav = win.body.querySelector('nav');
        const ctx = { win, main, mod: def.module, go: (v, a) => go(v, a), reload: () => go(view, ctx.args) };
        async function go(v, a) { view = v; ctx.args = a; nav.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); main.innerHTML = '<p class="nv-mut" style="padding:20px">Chargement…</p>'; main.onclick = null; try { await def.render[v](main, ctx, a); } catch (x) { main.innerHTML = `<div style="padding:20px"><p class="rba-err">${esc(x.message || x)}</p>${/permission|refus|row-level|RLS|JWT/i.test(String(x.message)) ? '<p class="nv-mut">Ton compte n’a pas accès à ce module (demande le rôle spécial à l’administrateur).</p>' : ''}</div>`; } }
        nav.onclick = e => { const b = e.target.closest('[data-v]'); if (b) go(b.dataset.v); };
        const off = N.on('biz:changed', ev => { if (ev.mod === def.module && ev.remote && win.body.isConnected && !document.querySelector('.nv-dlg, .nv-modal')) clearTimeout(ctx.rt), ctx.rt = setTimeout(() => go(view, ctx.args), 600); });
        go(view, args && args.arg);
      } });
  };

  /* ---------- vue CRUD standard pour un type d'enregistrement ---------- */
  B.crud = async (main, ctx, o) => {
    /* o : { kind, title, fields, cols, filters, label(r), defaults(), beforeSave(rec, old), afterSave(rec,id), docs:true, extraActions, empty } */
    const rows = await B.list(ctx.mod, o.kind);
    const t = B.table(main, { title: o.title, rows, cols: o.cols, filters: o.filters, exportName: ctx.mod + '-' + o.kind, empty: o.empty, rowClass: o.rowClass, sort: o.sort, dir: o.dir,
      actions: (o.extraActions || '') + (o.readonly ? '' : `<button class="nv-btn sm pri" data-new>＋ ${esc(o.newLabel || 'Ajouter')}</button>`),
      onOpen: r => B.editRec(ctx, o, r) });
    const nb = main.querySelector('[data-new]'); if (nb) nb.onclick = () => B.editRec(ctx, o, null);
    return t;
  };
  B.editRec = async (ctx, o, r) => {
    const fields = typeof o.fields === 'function' ? o.fields(r) : o.fields;
    let docsHTML = '';
    if (r && o.docs) { try { const d = await B.docs(ctx.mod, o.kind + '/' + r._id); docsHTML = `<div class="rbz-docs"><b>Documents</b>${d.map(x => `<span data-doc="${esc(x.name)}">📄 ${esc(x.name)} <button data-dl>Ouvrir</button><button data-rm>✕</button></span>`).join('') || '<small class="nv-mut">Aucun</small>'}<button class="nv-btn sm" data-up>＋ Joindre</button><input type="file" multiple hidden></div>`; } catch (e) {} }
    const meta = r ? `<p class="nv-mut rbz-meta">Créé le ${B.dt(r._created)} · modifié le ${B.dt(r._updated)}</p>` : '';
    const dlgP = B.form(r ? (o.label ? o.label(r) : 'Modifier') : (o.newLabel || 'Nouveau'), fields, r || (o.defaults ? o.defaults() : null), { mod: ctx.mod, del: !!r && !o.noDelete, extra: docsHTML + meta + (o.detail && r ? await o.detail(r, ctx) : '') });
    setTimeout(() => { const box = document.querySelector('.rbz-docs'); if (!box || !r) return; const inp = box.querySelector('input[type=file]'); const path = o.kind + '/' + r._id;
      box.onclick = async e => { const sp = e.target.closest('[data-doc]'); try { if (e.target.closest('[data-up]')) return inp.click(); if (sp && e.target.closest('[data-dl]')) return B.openDoc(ctx.mod, path, sp.dataset.doc); if (sp && e.target.closest('[data-rm]')) { await B.delDoc(ctx.mod, path, sp.dataset.doc); sp.remove(); } } catch (x) { N.notify({ title: 'Documents', body: x.message }); } };
      inp.onchange = async () => { for (const f of inp.files) { try { await B.upload(ctx.mod, path, f); box.insertAdjacentHTML('afterbegin', `<span data-doc="${esc(f.name)}">📄 ${esc(f.name)} <button data-dl>Ouvrir</button><button data-rm>✕</button></span>`); } catch (x) { N.notify({ title: 'Documents', body: x.message }); } } inp.value = ''; }; }, 80);
    const res = await dlgP; if (res == null) return;
    try {
      if (res === '__del') { if (!await N.ui.confirm('Supprimer', 'Supprimer définitivement cet élément ?', 'Supprimer', true)) return; await B.remove(ctx.mod, o.kind, r._id); N.notify({ title: o.title, body: 'Supprimé.' }); return ctx.reload(); }
      const rec = Object.assign({}, r || {}, res); if (o.beforeSave) await o.beforeSave(rec, r, ctx);
      const id = await B.save(ctx.mod, o.kind, rec, r && r._id); if (o.afterSave) await o.afterSave(rec, id, r, ctx); ctx.reload();
    } catch (x) { N.notify({ title: o.title, body: x.message || String(x) }); }
  };
})();
