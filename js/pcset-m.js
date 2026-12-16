/* ==========================================================================
   RUBBY MOBILE — ⚙️ RÉGLAGES DU PC À DISTANCE
   Depuis le téléphone : installer / mettre à jour des applis sur le PC, choisir la sortie son,
   le mode d'alimentation, voir le Wi-Fi, allumer/couper le Bluetooth.
   (PC sous Rubby OS 1.48 ou plus récent)
   ========================================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = t => (typeof toast === 'function' ? toast(t) : alert(t));
  const call = (f, ...a) => RL.cmd({ t: 'pcset', f, a });
  const POP = [['Claude', 'Anthropic.Claude'], ['Discord', 'Discord.Discord'], ['Steam', 'Valve.Steam'], ['Epic Games', 'EpicGames.EpicGamesLauncher'], ['Spotify', 'Spotify.Spotify'], ['Chrome', 'Google.Chrome'], ['OBS Studio', 'OBSProject.OBSStudio'], ['VLC', 'VideoLAN.VLC'], ['Battle.net', 'Blizzard.BattleNet'], ['EA app', 'ElectronicArts.EADesktop'], ['Minecraft', 'Mojang.MinecraftLauncher'], ['Roblox', 'Roblox.Roblox']];
  const TABS = [['applis', '📦 Applis'], ['son', '🔊 Son'], ['ecran', '🖥️ Écran'], ['alim', '⚡ Énergie'], ['reseau', '📶 Réseau'], ['agenda', '📅 Agenda']];
  async function open(tab) {
    if (typeof RL === 'undefined' || !RL.online) return say('PC éteint ou hors ligne');
    tab = tab || localStorage.getItem('rubby.pcset.tab') || 'applis';
    const o = sheet('<b>⚙️ Réglages du PC</b><p class="sub">Chargement…</p>', () => {});
    const box = o.querySelector('.fm-box');
    const head = () => `<b>⚙️ Réglages du PC</b><div style="display:flex;gap:6px;flex-wrap:wrap">${TABS.map(([k, l]) => `<button class="btn sm ${k === tab ? 'acc' : 'ghost'}" data-t="${k}">${l}</button>`).join('')}</div>`;
    const set = h => { box.innerHTML = head() + h + '<button class="btn ghost" data-x="1">Fermer</button>'; };
    const load = t => set(`<p class="sub">${esc(t || 'Chargement…')}</p>`);
    let jobT = null;
    const V = {
      async applis() {
        set(`<div style="display:flex;gap:6px"><input class="inp" data-q placeholder="Chercher une appli (ex. Discord)" style="flex:1"><button class="btn sm acc" data-s="1">🔎</button></div><div class="card list" data-res style="margin:0;display:none"></div>
          <p class="sub" style="margin:4px 0 0"><b>Populaires</b></p><div class="card list" style="margin:0">${POP.map(([n, id]) => `<div class="it"><div><b>${esc(n)}</b><small data-j="${id}"></small></div><button class="btn sm acc" data-i="${id}" style="margin-left:auto;flex:none">Installer</button></div>`).join('')}</div>
          <p class="sub" style="margin:4px 0 0"><b>Mises à jour</b></p><div class="card list" data-u style="margin:0"><div class="it"><small>Recherche…</small></div></div>`);
        call('wgUpgrades').then(u => { const el = box.querySelector('[data-u]'); if (!el) return; el.innerHTML = Array.isArray(u) && u.length ? u.map(x => `<div class="it"><div><b>${esc(x.name)}</b><small>${esc(x.version)} → ${esc(x.extra)}</small><small data-j="${esc(x.id)}"></small></div><button class="btn sm ghost" data-up="${esc(x.id)}" style="margin-left:auto;flex:none">Mettre à jour</button></div>`).join('') : '<div class="it"><small>Tout est à jour ✓</small></div>'; }).catch(() => {});
        poll();
      },
      async son() {
        load(); const a = await call('audio'); if (!a) return set('<p class="sub">Mets à jour Rubby OS sur le PC.</p>');
        set(`<p class="sub" style="margin:0"><b>Sortie son du PC</b></p><div class="card list" style="margin:0">${(a.out || []).map(d => `<div class="it"><div class="ic">🔊</div><div><b>${esc(d.name)}</b><small>${d.def ? 'Utilisée' : ''}</small></div>${d.def ? '<b style="margin-left:auto;color:#22c55e">✓</b>' : `<button class="btn sm ghost" data-a="${esc(d.id)}" style="margin-left:auto;flex:none">Utiliser</button>`}</div>`).join('') || '<div class="it"><small>Aucune</small></div>'}</div>`);
      },
      async ecran() {
        load(); const [n, d, rc] = await Promise.all([RL.cmd({ t: 'night' }).catch(() => null), call('display').catch(() => null), RL.cmd({ t: 'rec' }).catch(() => null)]);
        if (!n && !d) return set('<p class="sub">Mets à jour Rubby OS sur le PC (1.61).</p>');
        set(`<div class="card list" style="margin:0">${n ? `<div class="it"><div class="ic">🌅</div><div><b>Éclairage nocturne</b><small>${n.on ? 'Activé' : n.auto ? 'Auto de 21h à 7h' : 'Désactivé'}</small></div><button class="btn sm ${n.on ? 'ghost' : 'acc'}" data-n="${n.on ? 0 : 1}" style="margin-left:auto;flex:none">${n.on ? 'Couper' : 'Activer'}</button></div>` : ''}
          ${d && d.brightness >= 0 ? `<div class="it"><div class="ic">☀️</div><div style="flex:1"><b>Luminosité</b><input type="range" min="0" max="100" value="${d.brightness}" data-br style="width:100%"></div></div>` : ''}
          ${d && d.cur ? `<div class="it"><div class="ic">🖥️</div><div><b>${d.cur.w} × ${d.cur.h}</b><small>${d.cur.hz} Hz</small></div></div>` : ''}
          ${rc ? `<div class="it"><div class="ic">🎬</div><div><b>Filmer l’écran du PC</b><small>${rc.on ? '🔴 Enregistrement en cours' : 'Vidéo enregistrée dans Vidéos › Rubby'}</small></div><button class="btn sm ${rc.on ? 'ghost' : 'acc'}" data-rc="${rc.on ? 0 : 1}" style="margin-left:auto">${rc.on ? '⏹ Arrêter' : '⏺ Filmer'}</button></div>` : ''}</div>
          <div class="card" style="margin:0;display:grid;gap:6px"><b>🟨 Post-it sur le bureau du PC</b><textarea class="inp" data-pit rows="3" maxlength="1000" placeholder="Écris un mot, il s’affichera sur l’écran du PC"></textarea><button class="btn sm acc" data-pi="1">Coller sur le bureau</button></div>`);
        const br = box.querySelector('[data-br]'); if (br) br.onchange = () => call('bright', +br.value).catch(() => {});
      },
      async alim() {
        load(); const p = await call('power'); if (!p) return set('<p class="sub">Mets à jour Rubby OS sur le PC.</p>');
        set(`<div class="card list" style="margin:0">${(p.plans || []).map(x => `<div class="it"><div><b>${esc(x.name)}</b></div>${x.on ? '<b style="margin-left:auto;color:#22c55e">✓</b>' : `<button class="btn sm ghost" data-p="${x.id}" style="margin-left:auto;flex:none">Choisir</button>`}</div>`).join('')}</div>`);
      },
      async agenda(r) {
        if (!r) { load('Agenda du PC…'); r = await RL.cmd({ t: 'agenda', op: 'list' }); }
        if (!r || !r.ok) return set('<p class="sub">Agenda indisponible : mets Rubby OS à jour (1.70 ou plus récent) et allume le PC.</p>');
        const d0 = new Date(), z2 = n => String(n).padStart(2, '0'), kd = d => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`, k0 = kd(d0), k1 = kd(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1)); let last = '';
        const rows = r.list.slice(0, 60).map(x => { const h = x.date !== last ? `<p class="sub" style="margin:8px 0 2px"><b>${x.date === k0 ? 'Aujourd’hui' : x.date === k1 ? 'Demain' : esc(new Date(x.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</b></p>` : ''; last = x.date; return h + `<div class="it" style="border-left:4px solid ${esc(x.color || '#0ea5e9')}"><div><b>${esc(x.title)}</b><small>${x.time ? esc(x.time) : 'Toute la journée'}${x.note ? ' · ' + esc(x.note) : ''}</small></div>${x.id ? `<button class="btn sm ghost" data-ad="${esc(x.id)}" style="margin-left:auto" title="Supprimer">🗑️</button>` : ''}</div>`; }).join('');
        set(`<div class="card" style="margin:0;display:grid;gap:6px"><input class="inp" data-at placeholder="Nouveau : Dentiste, Anniv de Léa…" maxlength="80"><div style="display:flex;gap:6px"><input class="inp" type="date" data-ae value="${k0}" style="flex:1"><input class="inp" type="time" data-ah style="flex:1"></div>
          <div style="display:flex;gap:6px"><select class="inp" data-ar style="flex:1"><option value="">Une fois</option><option value="w">Chaque semaine</option><option value="m">Chaque mois</option><option value="y">Chaque année</option></select><button class="btn sm acc" data-aa="1">Ajouter</button></div></div>
          <div class="card list" style="margin:0">${rows || '<div class="it"><small>Rien de prévu les 45 prochains jours 😊</small></div>'}</div>`);
      },
      async reseau() {
        load('Réseau du PC…'); const [w, b] = await Promise.all([call('wifi').catch(() => null), call('bt').catch(() => null)]);
        const s = (w && w.state) || {};
        set(`<div class="card list" style="margin:0"><div class="it"><div class="ic">📶</div><div><b>${s.none ? 'Pas de Wi-Fi' : s.connected ? 'Wi-Fi : ' + esc(s.ssid) : 'Wi-Fi non connecté'}</b><small>${s.connected ? 'Signal ' + s.signal + ' %' : 'Le PC est relié par câble ou le Wi-Fi est coupé'}</small></div></div>
          ${b && b.has ? `<div class="it"><div class="ic">ᛒ</div><div><b>Bluetooth ${b.on ? 'activé' : 'désactivé'}</b><small>${(b.devices || []).filter(d => d.ok).map(d => esc(d.name)).join(', ') || 'Aucun appareil connecté'}</small></div><button class="btn sm ghost" data-bt="${b.on ? 0 : 1}" style="margin-left:auto;flex:none">${b.on ? 'Couper' : 'Activer'}</button></div>` : ''}</div>`);
      }
    };
    const poll = () => { clearInterval(jobT); jobT = setInterval(async () => { if (!o.isConnected) return clearInterval(jobT); if (tab !== 'applis') return; try { const l = await call('wgJobs'); (l || []).forEach(j => { box.querySelectorAll(`[data-j="${CSS.escape(j.id)}"]`).forEach(el => { el.textContent = j.state === 'run' ? j.msg + (j.pct ? ' ' + j.pct + ' %' : '') : j.msg; }); }); } catch (e) {} }, 2500); };
    const go = async t => { tab = t; localStorage.setItem('rubby.pcset.tab', t); try { await V[t](); } catch (e) { set(`<p class="sub">${esc(e.message || e)}</p>`); } };
    const search = async () => { const q = (box.querySelector('[data-q]') || {}).value || ''; const r = box.querySelector('[data-res]'); if (!q.trim()) return; r.style.display = ''; r.innerHTML = '<div class="it"><small>Recherche…</small></div>'; try { const l = await call('wgSearch', q.trim()); r.innerHTML = (l || []).slice(0, 15).map(x => `<div class="it"><div><b>${esc(x.name)}</b><small>${esc(x.id)}</small><small data-j="${esc(x.id)}"></small></div><button class="btn sm acc" data-i="${esc(x.id)}" style="margin-left:auto;flex:none">Installer</button></div>`).join('') || '<div class="it"><small>Rien trouvé</small></div>'; } catch (e) { r.innerHTML = `<div class="it"><small>${esc(e.message || e)}</small></div>`; } };
    o.onclick = async e => {
      if (e.target === o) { clearInterval(jobT); return o.remove(); }
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      try {
        if (d.x) { clearInterval(jobT); return o.remove(); }
        if (d.t) return go(d.t);
        if (d.s) return search();
        if (d.i || d.up) { b.disabled = true; b.textContent = '…'; await call('wgRun', d.i ? 'install' : 'upgrade', d.i || d.up); say('Installation lancée sur le PC'); return; }
        if (d.a) { await call('audioSet', d.a); return go('son'); }
        if (d.p) { await call('powerSet', d.p); return go('alim'); }
        if (d.n != null) { await RL.cmd({ t: 'night', v: { on: d.n === '1' } }); return go('ecran'); }
        if (d.aa) { const t = box.querySelector('[data-at]').value.trim(); if (!t) return say('Écris un titre'); b.disabled = true; const r = await RL.cmd({ t: 'agenda', op: 'add', ev: { title: t, date: box.querySelector('[data-ae]').value, time: box.querySelector('[data-ah]').value || '', rep: box.querySelector('[data-ar]').value, rem: 10, note: '' } }); say('Ajouté à l’agenda du PC 📅'); return V.agenda(r); }
        if (d.ad) { if (!confirm('Supprimer cet événement de l’agenda du PC ?')) return; const r = await RL.cmd({ t: 'agenda', op: 'del', id: d.ad }); return V.agenda(r); }
        if (d.rc != null) { b.disabled = true; await RL.cmd({ t: 'rec', on: d.rc === '1' }); say(d.rc === '1' ? 'Le PC filme son écran 🎬' : 'Vidéo enregistrée sur le PC'); return go('ecran'); }
        if (d.pi) { const t = box.querySelector('[data-pit]').value.trim(); if (!t) return say('Écris quelque chose'); const ok = await RL.cmd({ t: 'postit', text: t }).catch(() => null); say(ok ? 'Post-it collé sur le bureau du PC 🟨' : 'Mets à jour Rubby OS (1.74)'); if (ok) box.querySelector('[data-pit]').value = ''; return; }
        if (d.bt) { await call('radio', 'bt', d.bt === '1'); setTimeout(() => go('reseau'), 1200); return; }
      } catch (er) { say(er.message || String(er)); b.disabled = false; }
    };
    o.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-q]')) search(); });
    go(tab);
  }
  window.rcPcSet = open;
  /* bouton sur l'accueil, à côté de Tâches */
  const row = document.querySelector('.homex');
  if (row && !document.getElementById('pcsetBtn')) { const b = document.createElement('button'); b.id = 'pcsetBtn'; b.innerHTML = '<i>⚙️</i>Réglages'; b.onclick = () => open(); row.appendChild(b); }
})();

/* vignette en direct de l'écran du PC sur l'accueil (toutes les 15 s quand l'appli est ouverte) */
(function () {
  const box = document.getElementById('pcThumb'); if (!box || typeof RL === 'undefined') return;
  const img = box.querySelector('img'); let busy = false, fails = 0;
  const tick = async () => {
    const h = document.getElementById('s-home'), homeOn = h && h.classList.contains('on');
    if (!RL.online || document.hidden || !homeOn || localStorage.getItem('rubby.thumb') === '0') { if (!RL.online) box.hidden = true; return; }
    if (busy || fails > 3) return; busy = true;
    try { const d = await RL.cmd({ t: 'thumb' }); if (typeof d === 'string' && d.startsWith('data:image')) { img.src = d; box.hidden = false; fails = 0; } else fails++; } catch (e) { fails++; }
    busy = false;
  };
  RL.on('state', s => { fails = 0; if (s === 'online') setTimeout(tick, 1500); else box.hidden = true; });
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();
