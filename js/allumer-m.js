/* ==========================================================================
   RUBBY MOBILE — ⚡ ALLUMER MON PC
   1. Rubby demande aux autres appareils Rubby OS du compte, allumés chez toi, d'envoyer le
      signal d'allumage (Wake-on-LAN) sur ton réseau.
   2. Sinon : la bonne méthode pour TA box (Freebox Connect, Proxy WOL Bbox…) avec l'adresse MAC
      déjà prête, ou la solution qui marche toujours (prise connectée + réglage BIOS).
   3. Rubby surveille : dès que le PC est allumé, il se reconnecte tout seul.
   La fiche du PC (MAC, adresse, prêt ou pas) est publiée par Rubby OS (Système Rubby → Allumer ce PC).
   ========================================================================== */
(function () {
  const M = window.RubbyAccount; if (!M) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = localStorage, say = t => (typeof toast === 'function' ? toast(t) : alert(t));
  const BOX = {
    free: { n: 'Freebox', how: ['Ouvre l’appli <b>Freebox Connect</b> (ou l’appli Free).', 'Réseau → choisis ton PC dans la liste.', 'Appuie sur <b>Wake-on-LAN / Réveiller</b>. Ça marche aussi quand tu n’es pas chez toi.'] },
    bbox: { n: 'Bbox', how: ['Une fois : active le <b>Proxy WOL</b> dans l’interface de ta Bbox.', 'Installe une appli « Wake on LAN » et ajoute ton PC avec l’adresse MAC ci-dessus.', 'Hors de chez toi : mets l’adresse IP publique de ta Bbox comme destination.'] },
    orange: { n: 'Livebox', how: ['Chez toi (Wi-Fi de la Livebox) : une appli « Wake on LAN » avec l’adresse MAC ci-dessus.', 'Hors de chez toi, la Livebox oublie souvent un PC éteint : la solution sûre est la <b>prise connectée</b> (plus bas).'] },
    sfr: { n: 'SFR / RED', how: ['Chez toi (Wi-Fi de la box) : une appli « Wake on LAN » avec l’adresse MAC ci-dessus.', 'Hors de chez toi : la solution sûre est la <b>prise connectée</b> (plus bas).'] },
    autre: { n: 'Autre', how: ['Chez toi : une appli « Wake on LAN » avec l’adresse MAC ci-dessus.', 'Partout ailleurs : la <b>prise connectée</b> (plus bas).'] }
  };
  const PLUG = ['Une fois, dans le BIOS du PC (Suppr ou F2 à l’allumage) : « Restore on AC Power Loss » / « Après coupure de courant » → <b>Allumé (Power On)</b>.', 'Branche le PC sur une prise connectée Wi-Fi (Tapo, Meross, Konyks… environ 10 €).', 'Pour allumer : dans l’appli de la prise, coupe le courant, <b>attends 30 secondes</b>, puis remets-le → le PC démarre. Marche de partout, quelle que soit ta box.', 'Sur le PC : Réglages du PC → Alimentation → « Sauter l’écran de connexion de Windows », pour que Rubby démarre tout seul et se reconnecte.'];

  async function cards() {
    const sb = M.sb, uid = M.uid(); if (!sb || !uid) return {};
    try { const { data } = await sb.storage.from('perso').download(uid + '/.rubby/allumage.json'); if (!data) return {}; const j = JSON.parse(await data.text()); return (j && j.pcs) || {}; } catch (e) { return {}; }
  }
  async function online(host) {
    try { const { data } = await M.sb.from('devices').select('pc_name,last_seen').eq('user_id', M.uid()); const d = (data || []).find(x => String(x.pc_name).toLowerCase() === String(host).toLowerCase()); return d ? Date.now() - new Date(d.last_seen) < 150000 : false; } catch (e) { return false; }
  }
  /* demande aux autres Rubby OS du compte d'envoyer le signal ; réponse = nom de celui qui l'a envoyé */
  function relay(pc) {
    return new Promise(res => {
      const sb = M.sb, id = Math.random().toString(36).slice(2); let done = false;
      const ch = sb.channel('rubby-wake-' + M.uid(), { config: { broadcast: { self: false, ack: true } } });
      const end = v => { if (done) return; done = true; setTimeout(() => { try { sb.removeChannel(ch); } catch (e) {} }, 500); res(v); };
      ch.on('broadcast', { event: 'sent' }, ({ payload: p }) => { if (p && p.id === id) end(p.by || 'un PC Rubby'); });
      ch.subscribe(st => { if (st === 'SUBSCRIBED') { for (let i = 0; i < 3; i++) setTimeout(() => ch.send({ type: 'broadcast', event: 'wake', payload: { id, mac: pc.mac, ip: pc.ip, prefix: pc.prefix, host: pc.host } }), i * 700); } });
      setTimeout(() => end(null), 6000);
    });
  }

  let watchT = null;
  function watch(pc, o, max) {
    clearInterval(watchT); const t0 = Date.now();
    watchT = setInterval(async () => {
      const st = o.querySelector('#wkLive'); if (!st || !document.body.contains(o)) return clearInterval(watchT);
      const s = Math.round((Date.now() - t0) / 1000);
      if ((typeof RL !== 'undefined' && RL.online) || await online(pc.host)) { clearInterval(watchT); st.innerHTML = '✅ <b>' + esc(pc.host) + ' est allumé !</b> Rubby se reconnecte.'; try { RL.connect(); } catch (e) {} if (navigator.vibrate) navigator.vibrate([60, 40, 60]); return; }
      if (s > (max || 180)) { clearInterval(watchT); st.innerHTML = 'Pas de réponse. Le PC n’a peut-être pas reçu le signal : utilise la méthode de ta box ci-dessous.'; return; }
      st.textContent = 'En attente du démarrage… ' + s + ' s'; try { if (typeof RL !== 'undefined' && !RL.online && s % 15 === 0) RL.connect(); } catch (e) {}
    }, 3000);
  }

  async function open() {
    if (typeof RL !== 'undefined' && RL.online) { say('Ton PC est déjà allumé'); return; }
    const o = sheet('<b>⚡ Allumer mon PC</b><p class="sub">Chargement…</p>', () => {});
    const all = await cards(), list = Object.values(all).sort((a, b) => (b.at || 0) - (a.at || 0));
    const want = (typeof RL !== 'undefined' && RL.cfg && RL.cfg.name) || LS.getItem('rubby.wake.pc') || '';
    let pc = list.find(p => p.host && want && p.host.toLowerCase() === want.toLowerCase()) || list[0];
    let box = LS.getItem('rubby.wake.box') || '';
    const draw = (live) => {
      const box_ = BOX[box];
      o.querySelector('.fm-box').innerHTML = `<b>⚡ Allumer mon PC</b>
        ${!pc ? `<p class="sub" style="margin:4px 0">Ton PC n’est pas encore préparé. Sur le PC : <b>Système Rubby → Allumer ce PC depuis mon téléphone</b>. Le plus simple, sans box ni matériel : active la <b>veille rallumable</b>. Ensuite, reviens ici.</p>` : `
        ${list.length > 1 ? `<div class="seg" style="display:flex;gap:6px;flex-wrap:wrap">${list.map(p => `<button class="btn sm ${p === pc ? 'acc' : 'ghost'}" data-a="pc:${esc(p.host)}">${esc(p.host)}</button>`).join('')}</div>` : ''}
        <div class="card list" style="margin:0"><div class="it"><div class="ic">🖥️</div><div><b>${esc(pc.host)}</b><small>${pc.smart && pc.smart.on ? 'Veille rallumable activée (réveil toutes les ' + (pc.smart.min || 5) + ' min)' : pc.ready ? 'Prêt à être allumé à distance' : 'Réglages incomplets sur le PC (Système Rubby → Allumer ce PC)'}${pc.wired === false && !(pc.smart && pc.smart.on) ? ' · en Wi-Fi : branche plutôt un câble' : ''}${pc.light ? '<br>🌙 Veille Rubby : le PC reste joignable, ouvre simplement « Prendre la main »' : ''}${pc.ver ? '<br>Rubby OS ' + esc(pc.ver) : ''}</small></div></div>${pc.ver ? `<div style="margin:8px 2px 0;font-size:13px;line-height:1.6"><b>Prêt pour ce soir ?</b><br>${pc.smart && pc.smart.on ? '✅' : '⚠️'} Veille rallumable${pc.smart && pc.smart.on ? '' : ' : à activer dans l’appli Allumage du PC'}<br>${pc.light || pc.winLock === false ? '✅ Pas d’écran noir au réveil' + (pc.light ? ' (veille Rubby)' : '') : pc.winLock ? '⚠️ Windows demande le mot de passe au réveil : écran noir sur ton tel. À régler une fois devant le PC (Allumage › « Prise en main après une veille »)' : '❔ Mot de passe au réveil : inconnu'}<br>${pc.rlock ? '✅ Verrou Rubby avec ton code' : '⚠️ Pas de code Rubby : choisis-en un dans Allumage'}</div>` : ''}
          <div class="it"><div class="ic">🔑</div><div><b style="font-family:monospace">${esc(pc.mac)}</b><small>Adresse MAC (l’identité du PC)</small></div><button class="btn sm ghost" data-a="copy" style="margin-left:auto;flex:none">Copier</button></div></div>
        <button class="btn acc" data-a="go">⚡ Allumer maintenant</button>
        <p class="sub" id="wkLive" style="margin:0;min-height:18px">${live || ''}</p>`}
        <p class="sub" style="margin:6px 0 0"><b>Ta box</b></p>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${Object.entries(BOX).map(([k, b]) => `<button class="btn sm ${box === k ? 'acc' : 'ghost'}" data-a="box:${k}">${b.n}</button>`).join('')}</div>
        ${box_ ? `<div class="card list" style="margin:0">${box_.how.map((h, i) => `<div class="it"><div class="ic">${i + 1}</div><div><small style="font-size:13px">${h}</small></div></div>`).join('')}</div>` : ''}
        <details><summary class="sub" style="cursor:pointer">🔌 La solution qui marche toujours : prise connectée</summary><div class="card list" style="margin:6px 0 0">${PLUG.map((h, i) => `<div class="it"><div class="ic">${i + 1}</div><div><small style="font-size:13px">${h}</small></div></div>`).join('')}</div></details>
        <button class="btn ghost" data-a="x">Fermer</button>`;
    };
    draw();
    o.onclick = async e => {
      if (e.target === o) { clearInterval(watchT); return o.remove(); }
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'x') { clearInterval(watchT); return o.remove(); }
      if (k.startsWith('box:')) { box = k.slice(4); LS.setItem('rubby.wake.box', box); return draw(); }
      if (k.startsWith('pc:')) { pc = list.find(p => p.host === k.slice(3)) || pc; LS.setItem('rubby.wake.pc', pc.host); return draw(); }
      if (k === 'copy') { try { await navigator.clipboard.writeText(pc.mac); say('Adresse MAC copiée'); } catch (er) { say(pc.mac); } return; }
      if (k === 'go') {
        a.disabled = true; a.textContent = 'Envoi du signal…';
        /* demande d'allumage lue par le PC en « veille rallumable » à son prochain réveil */
        try { await M.sb.storage.from('perso').upload(M.uid() + '/.rubby/allumage-demande.json', new Blob([JSON.stringify({ host: pc.host, at: Date.now(), id: Math.random().toString(36).slice(2) })], { type: 'application/json' }), { upsert: true, cacheControl: '0' }); } catch (er) {}
        const smart = pc.smart && pc.smart.on;
        const by = await relay(pc);
        if (smart && !by) { draw('😴 Ton PC est en veille rallumable : il se réveille dans <b>moins de ' + (pc.smart.min || 5) + ' min</b> et restera allumé. Rubby se reconnecte tout seul.'); watch(pc, o, (pc.smart.min || 5) * 60 + 120); return; }
        draw(by ? '📡 Signal envoyé par <b>' + esc(by) + '</b>. En attente du démarrage…' : box ? 'Aucun autre appareil Rubby n’est allumé chez toi : utilise la méthode de ta box ci-dessous. Rubby surveille et se reconnecte dès que le PC démarre.' : 'Aucun autre appareil Rubby n’est allumé chez toi : choisis ta box ci-dessous pour la bonne méthode. Rubby surveille et se reconnecte dès que le PC démarre.');
        watch(pc, o);
      }
    };
  }
  window.RubbyWake = { open };
  /* « allume mon PC » demandé à Rubby : on ouvre directement la page d'allumage */
  if (location.hash === '#allumer') { history.replaceState(null, '', location.pathname + location.search); const go = () => (M.uid && M.uid() ? open() : setTimeout(go, 800)); setTimeout(go, 1200); }

  /* bouton central : allumé → prendre la main ; éteint → l'allumer */
  window.togglePower = function () {
    if (typeof RL === 'undefined' || !RL.cfg) { if (typeof go === 'function') go('setup'); return; }
    if (RL.online) { go('con'); return; }
    RL.connect(); open();
  };
  /* bouton visible sur l'accueil */
  const home = document.getElementById('s-home');
  if (home && !document.getElementById('wkHomeBtn')) {
    const ref = home.querySelector('.btn.ghost'); const b = document.createElement('button'); b.id = 'wkHomeBtn'; b.className = 'btn ghost'; b.style.cssText = 'margin:0 0 10px;border-color:#22c55e88;background:linear-gradient(135deg,#16a34a33,#22c55e14);font-weight:700'; b.textContent = '⚡ Allumer mon PC'; b.onclick = open;
    if (ref && ref.parentNode) ref.parentNode.insertBefore(b, ref.nextSibling); else home.appendChild(b);
    let info = null; const upd = () => { b.hidden = typeof RL !== 'undefined' && !!RL.online; b.textContent = '⚡ Allumer mon PC' + (info ? ((info.ready || (info.smart && info.smart.on)) ? (info.winLock && !info.light ? ' · ⚠️ écran noir au réveil' : ' · prêt') : ' · à préparer sur le PC') : ''); }; upd(); try { RL.on('state', upd); } catch (e) {}
    /* petit état « prêt / à préparer » sur le bouton, d'après la fiche publiée par le PC */
    setTimeout(async () => { try { const all = await cards(), want = (typeof RL !== 'undefined' && RL.cfg && RL.cfg.name) || LS.getItem('rubby.wake.pc') || ''; const l = Object.values(all); info = l.find(p => want && p.host && p.host.toLowerCase() === want.toLowerCase()) || l[0] || null; upd(); } catch (e) {} }, 4000);
  }
})();
