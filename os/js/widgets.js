/* Rubby OS — Panneau Widgets (Win+W) : météo, agenda, PC, musique, bloc-notes, raccourcis */
(() => {
  const N = window.NOVA, RN = window.rubbyNative || null; if (!N || N.secondary) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = { el: null, t: null };
  const WMO = c => c === 0 ? ['☀️', 'Grand soleil'] : c <= 2 ? ['🌤️', 'Peu nuageux'] : c === 3 ? ['☁️', 'Couvert'] : c <= 48 ? ['🌫️', 'Brouillard'] : c <= 57 ? ['🌦️', 'Bruine'] : c <= 67 ? ['🌧️', 'Pluie'] : c <= 77 ? ['❄️', 'Neige'] : c <= 82 ? ['🌧️', 'Averses'] : c <= 86 ? ['🌨️', 'Averses de neige'] : ['⛈️', 'Orage'];
  const gb = (n) => (n / 1073741824).toFixed(1);
  async function meteo(force) { const ville = N.storage.get('widgets.ville') || ''; if (!ville) return null; const c = N.storage.get('widgets.meteo'); if (!force && c && c.ville === ville && Date.now() - c.t < 20 * 60e3) return c;
    try {
    const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(ville))).json(); const p = g && g.results && g.results[0]; if (!p) throw new Error('Ville introuvable');
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,weather_code,apparent_temperature,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`)).json();
    const o = { ville, nom: p.name, t: Date.now(), cur: m.current, daily: m.daily }; N.storage.set('widgets.meteo', o); return o;
    } catch (e) { if (c && c.ville === ville && c.cur) return c; throw new Error(/fetch|network/i.test(e.message) ? 'pas d’Internet pour l’instant' : e.message); } }
  function card(id, title, body) { return `<section class="wg-card" data-w="${id}"><h4>${title}</h4>${body}</section>`; }
  async function fill() { const el = W.el; if (!el) return; const now = new Date(), h = now.getHours();
    const prenom = (N.account && N.account.profile && (N.account.profile.display_name || N.account.profile.username)) || '';
    el.querySelector('[data-hello]').innerHTML = `<b>${h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'}${prenom ? ' ' + esc(prenom) : ''} 👋</b><span>${now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>`;
    /* agenda */
    const ag = el.querySelector('[data-w=agenda] .wg-b'); if (ag) { if (!N.agenda) ag.innerHTML = '<small>Agenda indisponible</small>'; else { const t = N.agenda.today(), d2 = new Date(); d2.setDate(d2.getDate() + 1);
      const tm = N.agenda.remote ? ((N.agenda.remote(JSON.stringify({ op: 'list' })) || {}).list || []).filter(x => x.date === `${d2.getFullYear()}-${String(d2.getMonth() + 1).padStart(2, '0')}-${String(d2.getDate()).padStart(2, '0')}`) : [];
      ag.innerHTML = (t.length ? t.map(e => `<div class="wg-ev" style="--c:${e.color || '#0ea5e9'}"><i>${e.time || 'Journée'}</i>${esc(e.title)}</div>`).join('') : '<small>Rien aujourd’hui 😌</small>') + (tm.length ? `<p class="wg-sub">Demain</p>` + tm.slice(0, 3).map(e => `<div class="wg-ev" style="--c:${e.color || '#64748b'}"><i>${e.time || 'Journée'}</i>${esc(e.title)}</div>`).join('') : ''); } }
    /* PC */
    const pc = el.querySelector('[data-w=pc] .wg-b'); if (pc && RN && RN.stats) { try { const s = await RN.stats(); const ram = Math.round(s.memUsed / s.memTotal * 100); pc.innerHTML = `<div class="wg-bar"><span>Processeur</span><b>${s.cpu} %</b><div><i style="width:${s.cpu}%"></i></div></div><div class="wg-bar"><span>Mémoire</span><b>${gb(s.memUsed)} / ${gb(s.memTotal)} Go</b><div><i style="width:${ram}%"></i></div></div><small>Allumé depuis ${Math.floor(s.uptime / 3600)} h ${Math.floor(s.uptime % 3600 / 60)} min</small>`; } catch (e) {} }
    /* musique */
    const mu = el.querySelector('[data-w=music] .wg-b'); if (mu && RN && RN.music) { try { const m = await RN.music.state(); mu.innerHTML = m && m.title ? `<div class="wg-mu"><div><b>${esc(m.title)}</b><small>${esc(m.artist || m.app || '')}</small></div><button data-m="prev">⏮</button><button data-m="toggle">${/Playing/i.test(m.status) ? '⏸' : '▶'}</button><button data-m="next">⏭</button></div>` : '<small>Aucune musique en cours</small>'; } catch (e) {} }
    /* météo */
    const me = el.querySelector('[data-w=meteo] .wg-b'); if (me) { const ville = N.storage.get('widgets.ville') || '';
      if (!ville) me.innerHTML = `<form data-ville class="wg-ville"><input name="v" placeholder="Ta ville (ex : Lyon)" maxlength="60"><button class="nv-btn sm pri">OK</button></form>`;
      else { try { const o = await meteo(); const [ic, lb] = WMO(o.cur.weather_code); const wb = document.querySelector('.wg-btn'); if (wb) wb.textContent = ic + ' ' + Math.round(o.cur.temperature_2m) + '°'; const J = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
        me.innerHTML = `<div class="wg-met"><span class="wg-big">${ic}</span><div><b class="wg-t">${Math.round(o.cur.temperature_2m)}°</b><small>${lb} · ressenti ${Math.round(o.cur.apparent_temperature)}° · ${esc(o.nom)}</small></div><button class="wg-x" data-chg title="Changer de ville">✏️</button></div><div class="wg-days">${o.daily.time.map((d, i) => `<div><small>${i ? J[new Date(d + 'T12:00').getDay()] : 'auj.'}</small><span>${WMO(o.daily.weather_code[i])[0]}</span><b>${Math.round(o.daily.temperature_2m_max[i])}°</b><small>${Math.round(o.daily.temperature_2m_min[i])}°</small></div>`).join('')}</div>`; }
        catch (e) { me.innerHTML = `<small>Météo indisponible (${esc(e.message || 'pas d’Internet')})</small> <button class="wg-x" data-chg title="Changer de ville">✏️</button>`; } } }
  }
  function open() { if (W.el) return close();
    const el = document.createElement('div'); el.className = 'wg-panel'; el.tabIndex = -1;
    el.innerHTML = `<div class="wg-hello" data-hello></div>
      ${card('meteo', '🌤️ Météo', '<div class="wg-b"><small>…</small></div>')}
      ${card('agenda', '📅 Agenda <button class="wg-x" data-go="agenda" title="Ouvrir l’agenda">↗</button>', '<div class="wg-b"></div>')}
      ${RN ? card('pc', '🖥️ Mon PC <button class="wg-x" data-go="taskmgr" title="Gestionnaire des tâches">↗</button>', '<div class="wg-b"><small>…</small></div>') : ''}
      ${RN && RN.music ? card('music', '🎵 Musique', '<div class="wg-b"></div>') : ''}
      ${card('note', '📝 Bloc-notes', `<textarea class="wg-note" data-note placeholder="Note rapide… (enregistrée toute seule)" maxlength="2000">${esc(N.storage.get('widgets.note') || '')}</textarea>`)}
      <section class="wg-card"><h4>⚡ Raccourcis</h4><div class="wg-sc">${[['visio', '🖼️', 'Photos'], ['rec', '🎬', 'Filmer'], ['agenda', '📅', 'Agenda'], ['pcset', '⚙️', 'Réglages PC'], ['pcfiles', '🗂️', 'Fichiers'], ['postit', '🟨', 'Post-it'], ['rubbyia', '💬', 'Rubby']].filter(([id]) => N.apps[id]).map(([id, ic, l]) => `<button data-go="${id}"><span>${ic}</span>${l}</button>`).join('')}</div></section>`;
    document.body.appendChild(el); W.el = el; requestAnimationFrame(() => el.classList.add('on')); fill(); W.t = setInterval(fill, 5000); el.focus();
    let nt = null; el.addEventListener('input', e => { if (e.target.matches('[data-note]')) { clearTimeout(nt); nt = setTimeout(() => N.storage.set('widgets.note', e.target.value), 400); } });
    el.addEventListener('submit', e => { e.preventDefault(); const v = e.target.v && e.target.v.value.trim(); if (v) { N.storage.set('widgets.ville', v); N.storage.set('widgets.meteo', null); fill(); } });
    el.addEventListener('click', async e => { const b = e.target.closest('[data-go],[data-m],[data-chg]'); if (!b) return;
      if (b.dataset.go) { close(); N.launch(b.dataset.go); } else if (b.dataset.m && RN && RN.music) { await RN.music.cmd(b.dataset.m).catch(() => {}); setTimeout(fill, 500); } else if (b.dataset.chg != null) { N.storage.set('widgets.ville', ''); fill(); } });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    setTimeout(() => document.addEventListener('pointerdown', W.out = ev => { if (W.el && !W.el.contains(ev.target)) close(); }, true), 50); }
  function close() { if (!W.el) return; clearInterval(W.t); document.removeEventListener('pointerdown', W.out, true); const el = W.el; W.el = null; el.classList.remove('on'); setTimeout(() => el.remove(), 250); }
  N.widgets = { open, close, toggle: () => W.el ? close() : open() };
  if (RN && RN.on) RN.on('rubby:summon', w => { if (w === 'widgets') N.widgets.toggle(); });
  /* bouton météo dans la barre */
  const label = () => { const c = N.storage.get('widgets.meteo'); return c && c.cur && c.ville === N.storage.get('widgets.ville') ? WMO(c.cur.weather_code)[0] + ' ' + Math.round(c.cur.temperature_2m) + '°' : '🌤️'; };
  function btn() { const tray = document.querySelector('.nv-tray'); if (!tray) return; let b = tray.querySelector('.wg-btn'); if (!b) { b = document.createElement('button'); b.className = 'nv-tb wg-btn'; b.title = 'Widgets (Win+W)'; b.onclick = e => { e.stopPropagation(); N.widgets.toggle(); }; tray.insertBefore(b, tray.firstChild); } const l = label(); if (b.textContent !== l) b.textContent = l; }
  /* petit bonjour de Rubby, une fois par jour : météo + agenda */
  async function hello() { const d = new Date(), k = d.toDateString(); if (d.getHours() < 6 || N.storage.get('widgets.hello') === k || document.querySelector('.rba-gate')) return; N.storage.set('widgets.hello', k);
    let w = ''; try { const o = await meteo(); if (o) w = `${WMO(o.cur.weather_code)[0]} ${Math.round(o.cur.temperature_2m)}° à ${o.nom}`; } catch (e) {}
    const ev = N.agenda ? N.agenda.today() : []; const h = d.getHours();
    const body = [w, ev.length ? `📅 ${ev.length === 1 ? 'Aujourd’hui' : ev.length + ' choses aujourd’hui'} : ${ev.slice(0, 3).map(e => (e.time ? e.time + ' ' : '') + e.title).join(', ')}` : 'Rien de prévu aujourd’hui, profite ! 😊'].filter(Boolean).join(' · ');
    N.notify && N.notify({ title: (h < 12 ? 'Coucou, bonne journée' : h < 18 ? 'Re-coucou' : 'Bonsoir') + ' ! 🌟', body: body + ' (Win+W pour tout voir)', app: 'rubbyia' }); }
  const helloTry = (n = 0) => { if (document.querySelector('.rba-gate')) return n < 200 && setTimeout(() => helloTry(n + 1), 15000); setTimeout(hello, 8000); }; setTimeout(helloTry, 10000);
  setInterval(btn, 2000); setInterval(() => meteo().then(btn).catch(() => {}), 20 * 60e3); setTimeout(() => meteo().then(btn).catch(() => {}), 5000);

})();
