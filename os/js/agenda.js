/* Rubby OS — Agenda : mois, événements, anniversaires, jours fériés et rappels (tout reste sur le PC) */
(() => {
  const N = window.NOVA; if (!N || !N.app || !N.storage) return;
  if (N.icons && !N.icons.calendar) N.icons.calendar = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="8" cy="15" r="1"/><circle cx="12" cy="15" r="1"/></svg>';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const z = n => String(n).padStart(2, '0'), key = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], JOURS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const COLORS = ['#e11d48', '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6', '#ec4899'];
  const load = () => { const L = N.storage.get('agenda.ev'); return Array.isArray(L) ? L : []; }, save = L => N.storage.set('agenda.ev', L);
  /* jours fériés en France (Pâques par l’algorithme de Meeus) */
  const FERIES = {};
  function feries(y) { if (FERIES[y]) return FERIES[y]; const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    const P = new Date(y, mo - 1, da), add = n => key(new Date(y, mo - 1, da + n));
    return FERIES[y] = { [`${y}-01-01`]: 'Jour de l’an', [add(1)]: 'Lundi de Pâques', [`${y}-05-01`]: 'Fête du Travail', [`${y}-05-08`]: 'Victoire 1945', [add(39)]: 'Ascension', [add(50)]: 'Lundi de Pentecôte', [`${y}-07-14`]: 'Fête nationale', [`${y}-08-15`]: 'Assomption', [`${y}-11-01`]: 'Toussaint', [`${y}-11-11`]: 'Armistice', [`${y}-12-25`]: 'Noël', _p: key(P) }; }
  /* un événement tombe-t-il ce jour-là ? (répétitions : semaine, mois, année) */
  function on(ev, d) { const s = new Date(ev.date + 'T00:00'); if (d < s && key(d) !== ev.date) return false; if (key(d) === ev.date) return true;
    if (ev.rep === 'w') return d.getDay() === s.getDay(); if (ev.rep === 'm') return d.getDate() === s.getDate(); if (ev.rep === 'y') return d.getDate() === s.getDate() && d.getMonth() === s.getMonth(); return false; }
  const dayEvents = d => load().filter(e => on(e, d)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  function rubbyRappels(d) { try { let L = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^rubbyai\..+\.rappels$/.test(k)) L = L.concat(JSON.parse(localStorage.getItem(k) || '[]') || []); } return (Array.isArray(L) ? L : []).filter(r => key(new Date(r.at)) === key(d)).map(r => ({ id: 'r' + r.id, title: '⏰ ' + r.texte, time: `${z(new Date(r.at).getHours())}:${z(new Date(r.at).getMinutes())}`, color: '#e11d48', ro: 1 })); } catch (e) { return []; } }
  function remote(js) { let o; try { o = JSON.parse(js); } catch (e) { return null; }
    if (o.op === 'add' && o.ev) { const e = o.ev; if (!e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return { ok: false }; if (!/^\d{2}:\d{2}$/.test(e.time)) e.time = ''; if (!['', 'w', 'm', 'y'].includes(e.rep)) e.rep = ''; if (![-1, 0, 10, 60, 1440].includes(e.rem)) e.rem = 10; N.agenda.add(e); }
    if (o.op === 'del' && o.id) { save(load().filter(x => x.id !== o.id)); N.emit && N.emit('agenda'); }
    const out = [], t = new Date(); for (let i = 0; i < 45; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i), k = key(d), fe = feries(d.getFullYear())[k]; if (fe) out.push({ date: k, title: '🎉 ' + fe, ferie: 1 }); dayEvents(d).forEach(e => out.push({ id: e.id, date: k, time: e.time, title: e.title, color: e.color, rep: e.rep, note: e.note })); }
    return { ok: true, list: out }; }
  N.agenda = { remote, today: () => dayEvents(new Date()), add: ev => { const L = load(); const e = Object.assign({ id: Date.now() + '' + Math.random().toString(36).slice(2, 6), color: COLORS[3], rem: 10 }, ev); L.push(e); save(L); N.emit && N.emit('agenda'); return e; } };

  /* rappels : vérification toutes les 30 s */
  function tick() { const now = new Date(), done = N.storage.get('agenda.done') || {}; let ch = false;
    for (const d of [new Date(now.getFullYear(), now.getMonth(), now.getDate()), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)]) for (const e of load()) { if (!on(e, d) || e.rem == null || e.rem < 0) continue;
      const [h, m] = (e.time || '09:00').split(':').map(Number), at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m) - e.rem * 60000, k = e.id + '@' + key(d);
      if (now >= at && now - at < 6 * 3600e3 && !done[k]) { done[k] = 1; ch = true; N.notify && N.notify({ title: '📅 ' + e.title, body: (e.time ? 'À ' + e.time : 'Aujourd’hui') + (e.rem > 0 ? ` (dans ${e.rem >= 60 ? Math.round(e.rem / 60) + ' h' : e.rem + ' min'})` : '') + (e.note ? ' — ' + e.note : ''), app: 'agenda', args: { date: key(d) } }); } }
    if (ch) { const ks = Object.keys(done); if (ks.length > 500) ks.slice(0, ks.length - 300).forEach(k => delete done[k]); N.storage.set('agenda.done', done); } }
  if (!N.secondary) { setTimeout(tick, 8000); setInterval(tick, 30000); }

  N.app({ id: 'agenda', name: 'Agenda', icon: 'calendar', color: '#0ea5e9', cat: 'Productivité', system: true, single: true, w: 980, h: 660, desc: 'Ton calendrier : rendez-vous, anniversaires, jours fériés et rappels.',
    launch(win, args) {
      const now = new Date(); const st = { y: now.getFullYear(), m: now.getMonth(), sel: key(now), edit: null };
      win.body.innerHTML = `<div class="ag"><div class="ag-main"><header class="ag-bar"><button class="nv-btn sm" data-a="prev">‹</button><button class="nv-btn sm" data-a="today">Aujourd’hui</button><button class="nv-btn sm" data-a="next">›</button><h2 data-t></h2></header><div class="ag-grid" data-g></div></div><aside class="ag-side" data-s></aside></div>`;
      const $ = s => win.body.querySelector(s);
      function grid() { $('[data-t]').textContent = MOIS[st.m].replace(/^./, c => c.toUpperCase()) + ' ' + st.y; const F = feries(st.y), first = new Date(st.y, st.m, 1), off = (first.getDay() + 6) % 7, today = key(new Date()); let h = JOURS.map(j => `<div class="ag-h">${j}</div>`).join('');
        for (let i = 0; i < 42; i++) { const d = new Date(st.y, st.m, 1 - off + i), k = key(d), ev = dayEvents(d).concat(rubbyRappels(d)), fe = feries(d.getFullYear())[k];
          h += `<button class="ag-d ${d.getMonth() !== st.m ? 'out' : ''} ${k === today ? 'today' : ''} ${k === st.sel ? 'sel' : ''} ${d.getDay() % 6 === 0 ? 'we' : ''}" data-k="${k}"><span class="ag-n">${d.getDate()}</span>${fe ? `<span class="ag-f">${esc(fe)}</span>` : ''}${ev.slice(0, 3).map(e => `<span class="ag-e" style="--c:${e.color || COLORS[3]}">${e.time ? `<i>${e.time}</i> ` : ''}${esc(e.title)}</span>`).join('')}${ev.length > 3 ? `<span class="ag-more">+${ev.length - 3}</span>` : ''}</button>`; }
        $('[data-g]').innerHTML = h; }
      function side() { const d = new Date(st.sel + 'T00:00'), ev = dayEvents(d).concat(rubbyRappels(d)), fe = feries(d.getFullYear())[st.sel]; const e = st.edit;
        $('[data-s]').innerHTML = `<h3>${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${fe ? `<p class="ag-fe">🎉 ${esc(fe)} (férié)</p>` : ''}
          <div class="ag-list">${ev.length ? ev.map(x => `<div class="ag-it" style="--c:${x.color || COLORS[3]}"><div><b>${esc(x.title)}</b><small>${x.time || 'Toute la journée'}${x.rep ? ' · ' + { w: 'chaque semaine', m: 'chaque mois', y: 'chaque année' }[x.rep] : ''}${x.note ? ' · ' + esc(x.note) : ''}</small></div>${x.ro ? '' : `<button class="nv-btn sm" data-ed="${x.id}" title="Modifier">✏️</button><button class="nv-btn sm" data-del="${x.id}" title="Supprimer">🗑️</button>`}</div>`).join('') : '<p class="nv-mut">Rien de prévu. Profite ! 😊</p>'}</div>
          <form class="ag-form" data-f><h4>${e ? 'Modifier' : 'Ajouter'}</h4><input name="title" placeholder="Titre (ex : Dentiste, Anniv de Léa…)" maxlength="80" required value="${esc(e ? e.title : '')}">
          <div class="ag-row"><input name="date" type="date" value="${e ? e.date : st.sel}" required><input name="time" type="time" value="${e ? e.time || '' : ''}" title="Laisse vide pour toute la journée"></div>
          <div class="ag-row"><select name="rep"><option value="">Une seule fois</option><option value="w">Chaque semaine</option><option value="m">Chaque mois</option><option value="y">Chaque année (anniversaire)</option></select><select name="rem"><option value="-1">Pas de rappel</option><option value="0">Rappel à l’heure</option><option value="10">10 min avant</option><option value="60">1 h avant</option><option value="1440">La veille</option></select></div>
          <input name="note" placeholder="Note (facultatif)" maxlength="140" value="${esc(e ? e.note || '' : '')}"><div class="ag-cols">${COLORS.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${(e ? e.color === c : i === 3) ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div>
          <div class="ag-row"><button class="nv-btn pri" type="submit">${e ? 'Enregistrer' : 'Ajouter'}</button>${e ? '<button class="nv-btn" type="button" data-a="cancel">Annuler</button>' : ''}</div></form>`;
        const f = $('[data-f]'); f.rep.value = e ? e.rep || '' : ''; f.rem.value = String(e ? (e.rem == null ? -1 : e.rem) : 10); }
      const draw = () => { grid(); side(); };
      win.body.addEventListener('click', ev => { const t = ev.target.closest('[data-k],[data-a],[data-ed],[data-del]'); if (!t) return;
        if (t.dataset.k) { st.sel = t.dataset.k; const d = new Date(st.sel + 'T00:00'); if (d.getMonth() !== st.m) { st.m = d.getMonth(); st.y = d.getFullYear(); } st.edit = null; draw(); }
        else if (t.dataset.a === 'prev' || t.dataset.a === 'next') { st.m += t.dataset.a === 'next' ? 1 : -1; if (st.m < 0) { st.m = 11; st.y--; } if (st.m > 11) { st.m = 0; st.y++; } grid(); }
        else if (t.dataset.a === 'today') { const n = new Date(); st.y = n.getFullYear(); st.m = n.getMonth(); st.sel = key(n); draw(); }
        else if (t.dataset.a === 'cancel') { st.edit = null; side(); }
        else if (t.dataset.ed) { st.edit = load().find(x => x.id === t.dataset.ed) || null; side(); }
        else if (t.dataset.del) { const x = load().find(y => y.id === t.dataset.del); if (x) (N.ui && N.ui.confirm ? N.ui.confirm('Agenda', `Supprimer « ${x.title} »${x.rep ? ' (et toutes ses répétitions)' : ''} ?`) : Promise.resolve(true)).then(ok => { if (ok) { save(load().filter(y => y.id !== x.id)); draw(); } }); } });
      win.body.addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target, o = { title: f.title.value.trim(), date: f.date.value, time: f.time.value || '', rep: f.rep.value || '', rem: +f.rem.value, note: f.note.value.trim(), color: (f.querySelector('[name=color]:checked') || {}).value || COLORS[3] }; if (!o.title || !o.date) return;
        if (st.edit) { save(load().map(x => x.id === st.edit.id ? Object.assign(x, o) : x)); st.edit = null; } else N.agenda.add(o);
        st.sel = o.date; const d = new Date(o.date + 'T00:00'); st.m = d.getMonth(); st.y = d.getFullYear(); draw(); });
      if (args && args.date) { st.sel = args.date; const d = new Date(args.date + 'T00:00'); st.m = d.getMonth(); st.y = d.getFullYear(); }
      draw(); if (N.on) N.on('agenda', () => { if (win.body.isConnected) draw(); });
    } });
})();
