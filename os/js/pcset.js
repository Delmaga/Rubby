/* ==========================================================================
   RÉGLAGES DU PC — Wi-Fi, Bluetooth, Son, Écran, Alimentation, Imprimantes, Applis
   Pour ne plus jamais avoir besoin des Paramètres de Windows.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.pc) return;
  const esc = N.esc || (s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const clean = m => String((m && m.message) || m || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  const toast = (t, b) => N.notify({ title: t, body: b || '', app: 'pcset' });
  const bars = s => { const n = s >= 80 ? 4 : s >= 55 ? 3 : s >= 30 ? 2 : 1; return `<span class="pcs-bars">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}" style="height:${i * 3 + 2}px"></i>`).join('')}</span>`; };
  N.icons.sliders = N.icons.sliders || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>';

  /* applis connues → identifiant winget (le Store de Rubby s'en sert aussi) */
  const WG = { discord: 'Discord.Discord', spotify: 'Spotify.Spotify', steam: 'Valve.Steam', epic: 'EpicGames.EpicGamesLauncher', chrome: 'Google.Chrome', firefox: 'Mozilla.Firefox', vlc: 'VideoLAN.VLC', obs: 'OBSProject.OBSStudio', notion: 'Notion.Notion', minecraft: 'Mojang.MinecraftLauncher', roblox: 'Roblox.Roblox', claude: 'Anthropic.Claude', battlenet: 'Blizzard.BattleNet', ea: 'ElectronicArts.EADesktop', ubisoft: 'Ubisoft.Connect', gog: 'GOG.Galaxy', valorant: 'RiotGames.Valorant.EU', lol: 'RiotGames.LeagueOfLegends.EUW', zip: '7zip.7zip', brave: 'Brave.Brave', telegram: 'Telegram.TelegramDesktop', whatsapp: '9NKSQGP7F2NH' };
  N.wingetIds = WG;
  const POP = [['Claude', 'Anthropic.Claude'], ['Discord', 'Discord.Discord'], ['Steam', 'Valve.Steam'], ['Epic Games', 'EpicGames.EpicGamesLauncher'], ['Spotify', 'Spotify.Spotify'], ['Google Chrome', 'Google.Chrome'], ['Firefox', 'Mozilla.Firefox'], ['VLC', 'VideoLAN.VLC'], ['OBS Studio', 'OBSProject.OBSStudio'], ['7-Zip', '7zip.7zip'], ['Battle.net', 'Blizzard.BattleNet'], ['EA app', 'ElectronicArts.EADesktop'], ['Ubisoft Connect', 'Ubisoft.Connect'], ['Minecraft', 'Mojang.MinecraftLauncher'], ['Roblox', 'Roblox.Roblox'], ['Telegram', 'Telegram.TelegramDesktop']];
  const jobs = new Map(); const jobListeners = new Set(); let wuRunning = false;
  if (RN.pc.onJob) RN.pc.onJob(j => { jobs.set(j.id, j); jobListeners.forEach(f => { try { f(j); } catch (e) {} }); if (j.state === 'ok' && j.kind !== 'uninstall') { toast(j.msg, j.id); try { N.reloadPcApps && N.reloadPcApps(true); } catch (e) {} } else if (j.state === 'err') toast('Appli : ' + j.msg, j.id); });
  N.wingetInstall = id => RN.pc.wgRun('install', id);

  /* raccourcis dans les petits panneaux de la barre (réseau, son) */
  const addQuick = () => { const p = document.getElementById('nvPop'); if (!p || !p.classList.contains('on') || p.querySelector('.pcs-q')) return; const k = p.dataset.k;
    const B = k === 'net' ? [['wifi', '📶 Wi-Fi et réseaux'], ['bt', 'ᛒ Bluetooth']] : k === 'vol' ? [['son', '🔊 Choisir la sortie son'], ['ecran', '🖥️ Écran']] : null; if (!B) return;
    const d = document.createElement('div'); d.className = 'pcs-q'; d.innerHTML = B.map(([t, l]) => `<button class="nv-btn sm" data-pcq="${t}">${l}</button>`).join(''); p.appendChild(d);
    const live = document.createElement('div'); live.className = 'pcs-ql'; live.innerHTML = '<div class="pcs-load" style="padding:8px 2px"><span class="pcs-spin"></span>…</div>'; p.insertBefore(live, d);
    const paint = async () => {
      try {
        if (k === 'net') { const w = await RN.pc.wifi(); const st = w.state || {}; if (st.none) { live.remove(); return; }
          live.innerHTML = (w.list || []).slice(0, 6).map(n => `<button class="pcs-qi ${st.ssid === n.ssid ? 'cur' : ''}" data-qw="${esc(n.ssid)}" data-k="${n.known ? 1 : 0}" data-s="${n.secure ? 1 : 0}">${bars(n.signal)}<span>${esc(n.ssid)}</span><small>${st.ssid === n.ssid ? 'Connecté' : n.secure ? '🔒' : ''}</small></button>`).join('') || (w.needLocation ? '<small class="nv-mut">Liste bloquée par Windows : ouvre Wi-Fi et réseaux.</small>' : '<small class="nv-mut">Aucun réseau Wi-Fi.</small>'); }
        if (k === 'vol') { const a = await RN.pc.audio(); live.innerHTML = '<small class="nv-mut">Sortie</small>' + (a.out || []).map(o => `<button class="pcs-qi ${o.def ? 'cur' : ''}" data-qa="${esc(o.id)}"><span>${o.def ? '🔊' : '🔈'}</span><span>${esc(o.name)}</span><small>${o.def ? '✓' : ''}</small></button>`).join(''); }
      } catch (e) { live.remove(); }
    };
    paint();
    live.addEventListener('click', async e => { const w = e.target.closest('[data-qw]'), a = e.target.closest('[data-qa]');
      try {
        if (a) { await RN.pc.audioSet(a.dataset.qa); return paint(); }
        if (w) { if (w.classList.contains('cur')) return; if (w.dataset.k !== '1' && w.dataset.s === '1') { p.classList.remove('on'); return N.launch('pcset', { tab: 'wifi' }); }
          w.querySelector('small').textContent = 'Connexion…'; await RN.pc.wifiConnect(w.dataset.qw, '', w.dataset.k === '1'); toast('Wi-Fi', 'Connecté à ' + w.dataset.qw); return paint(); }
      } catch (er) { toast('Réglages du PC', clean(er)); paint(); } });
    d.addEventListener('click', e => { const b = e.target.closest('[data-pcq]'); if (!b) return; p.classList.remove('on'); N.launch('pcset', { tab: b.dataset.pcq }); }); };
  let qq = false; const waitPop = () => { const p = document.getElementById('nvPop'); if (!p) return setTimeout(waitPop, 1500); new MutationObserver(() => { if (qq) return; qq = true; setTimeout(() => { qq = false; addQuick(); }, 40); }).observe(p, { childList: true, attributes: true, attributeFilter: ['class'] }); }; waitPop();

  /* fond d'écran du jour */
  async function applyDaily(force) { const w = N.settings.get('look.wall') || {}; if (!force && w.type !== 'daily') return; try { const c = await RN.wallDaily(); N.dailyWall = c.data; N.settings.set('look.wall', { type: 'daily', day: c.day }); if (force) toast('Fond d’écran du jour', c.title || 'Activé'); } catch (e) { if (force) toast('Fond d’écran du jour', /net::|fetch|réseau/i.test(clean(e)) ? 'Pas de connexion à Internet pour l’instant' : clean(e)); } }
  if (RN.wallDaily) { setTimeout(() => applyDaily(false), 3000); setInterval(() => applyDaily(false), 3 * 3600e3); }
  /* le menu Démarrer trouve aussi les réglages du PC (« wifi », « casque », « résolution »…) et propose d'installer une appli */
  const KW = [['wifi wi-fi réseau internet connexion', 'wifi', 'Wi-Fi et réseaux'], ['bluetooth casque manette souris enceinte associer', 'bt', 'Bluetooth'], ['son audio casque haut-parleur micro sortie', 'son', 'Sortie son et micro'],
    ['écran ecran résolution resolution hz fréquence luminosité fond photo', 'ecran', 'Écran'], ['alimentation énergie batterie veille performance démarrage connexion automatique', 'alim', 'Alimentation'], ['imprimante imprimer', 'impr', 'Imprimantes'],
    ['applis appli installer désinstaller logiciel programme mettre à jour', 'applis', 'Installer / désinstaller des applis'], ['démarrage demarrage lancement automatique', 'demarrage', 'Applis au démarrage'], ['stockage disque espace place nettoyer temporaires', 'stock', 'Stockage'], ['mises à jour windows update', 'wu', 'Mises à jour Windows']];
  N.startExtra = q => { const ql = String(q || '').toLowerCase().trim(); if (ql.length < 2) return '';
    const hits = KW.filter(([k, , l]) => k.split(' ').some(w => w.startsWith(ql) || ql.startsWith(w)) || l.toLowerCase().includes(ql));
    const ic = N.appIcon('pcset', 28);
    return (hits.length ? `<h6>Réglages du PC</h6><div class="nv-sl">${hits.slice(0, 5).map(([, t, l]) => `<button data-xlaunch="pcset" data-xargs='{"tab":"${t}"}'>${ic}<span>${esc(l)}</span></button>`).join('')}</div>` : '')
      + (ql.length >= 3 ? `<div class="nv-sl"><button data-xlaunch="store" data-xargs='${esc(JSON.stringify({ q: q }))}'>${N.appIcon('store', 28)}<span>Chercher « ${esc(q)} » dans le Store<small>et l’installer</small></span></button></div>` : ''); };
  const TABS = [['wifi', 'Wi-Fi'], ['bt', 'Bluetooth'], ['son', 'Son'], ['ecran', 'Écran'], ['alim', 'Alimentation'], ['impr', 'Imprimantes'], ['applis', 'Applis'], ['demarrage', 'Au démarrage'], ['stock', 'Stockage'], ['wu', 'Mises à jour Windows']];
  N.app({ id: 'pcset', name: 'Réglages du PC', icon: 'sliders', color: '#0ea5e9', cat: 'Système', system: true, single: true, w: 860, h: 640, desc: 'Wi-Fi, Bluetooth, son, écran, alimentation, imprimantes et applis — sans passer par Windows.',
    launch(win, args) {
      let tab = (args && args.tab) || N.storage.get('pcset.tab', 'wifi'), alive = true;
      win.body.innerHTML = `<div class="pcs"><nav class="pcs-nav">${TABS.map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</nav><main class="pcs-main"></main></div>`;
      const main = win.body.querySelector('.pcs-main');
      win.on && win.on('close', () => { alive = false; });
      win.on && win.on('args', a => { if (a && a.tab) go(a.tab); });
      const busy = t => { main.innerHTML = `<div class="pcs-load"><span class="pcs-spin"></span>${esc(t || 'Chargement…')}</div>`; };
      const fail = e => { main.innerHTML = `<div class="pcs-load">${esc(clean(e))} <button class="nv-btn sm" data-r="1">Réessayer</button></div>`; };
      const go = async k => { tab = k; N.storage.set('pcset.tab', k); win.body.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); try { await V[k](); } catch (e) { if (tab === k) fail(e); } };
      const V = {
        async wifi() {
          busy('Recherche des réseaux Wi-Fi…'); const w = await RN.pc.wifi(); if (tab !== 'wifi') return; const s = w.state || {};
          main.innerHTML = `<h2>Wi-Fi</h2>
            ${s.none ? `<p class="nv-mut">Pas de carte Wi-Fi sur ce PC (ou elle est désactivée).</p>` : `
            <section class="rbs-card"><div class="rbs-row"><div><b>${s.connected ? 'Connecté à ' + esc(s.ssid) : 'Pas connecté'}</b><p class="nv-mut">${s.connected ? 'Signal ' + s.signal + ' %' : 'Choisis un réseau ci-dessous.'}</p></div>
              ${s.connected ? `<button class="nv-btn sm" data-w="off">Se déconnecter</button>` : ''}<button class="nv-btn sm" data-w="radio-off">Couper le Wi-Fi</button><button class="nv-btn sm" data-w="radio-on">Allumer</button><button class="nv-btn sm" data-r="1">Actualiser</button></div></section>
            ${w.needLocation ? `<section class="rbs-card"><div class="rbs-row"><div><b>Windows bloque la liste des réseaux</b><p class="nv-mut">Il faut autoriser la localisation une fois (fenêtre de confirmation Windows).</p></div><button class="nv-btn sm pri" data-w="loc">Autoriser</button></div></section>` : ''}
            <section class="rbs-card pcs-list">${(w.list || []).map(n => `<div class="pcs-it ${s.ssid === n.ssid ? 'cur' : ''}">${bars(n.signal)}<div class="pcs-n"><b>${esc(n.ssid)}</b><small>${n.secure ? '🔒 Sécurisé' : 'Ouvert'}${n.known ? ' · enregistré' : ''}</small></div>
                ${s.ssid === n.ssid ? '<span class="pcs-ok">✓</span>' : `<button class="nv-btn sm pri" data-c="${esc(n.ssid)}" data-k="${n.known ? 1 : 0}" data-s="${n.secure ? 1 : 0}">Se connecter</button>`}
                ${n.known ? `<button class="nv-btn sm" data-f="${esc(n.ssid)}" title="Oublier ce réseau">Oublier</button>` : ''}</div>`).join('') || '<p class="nv-mut">Aucun réseau trouvé.</p>'}</section>`}`;
        },
        async bt() {
          busy('Bluetooth…'); const b = await RN.pc.bt(); if (tab !== 'bt') return;
          main.innerHTML = `<h2>Bluetooth</h2>${!b.has ? '<p class="nv-mut">Pas de Bluetooth sur ce PC.</p>' : `
            <section class="rbs-card"><div class="rbs-row"><div><b>Bluetooth ${b.on ? 'activé' : 'désactivé'}</b><p class="nv-mut">Casques, manettes, souris, enceintes…</p></div><button class="nv-btn sm ${b.on ? '' : 'pri'}" data-b="${b.on ? 'off' : 'on'}">${b.on ? 'Désactiver' : 'Activer'}</button></div></section>
            <h3>Mes appareils</h3><section class="rbs-card pcs-list">${b.devices.map(d => `<div class="pcs-it"><span class="pcs-dot ${d.ok ? 'on' : ''}"></span><div class="pcs-n"><b>${esc(d.name)}</b><small>${d.ok ? 'Prêt' : 'Associé · pas connecté'}</small></div></div>`).join('') || '<p class="nv-mut">Aucun appareil associé.</p>'}</section>
            <h3>Ajouter un appareil</h3><section class="rbs-card"><div class="rbs-row"><div><b>Associer</b><p class="nv-mut">Mets ton appareil en mode association (souvent : bouton appuyé quelques secondes), puis cherche.</p></div><button class="nv-btn sm pri" data-b="scan" ${b.on ? '' : 'disabled'}>Chercher</button></div><div class="pcs-list" data-scan></div></section>`}`;
        },
        async son() {
          busy('Son…'); const a = await RN.pc.audio(); if (tab !== 'son') return;
          const list = (l, k) => l.map(d => `<div class="pcs-it ${d.def ? 'cur' : ''}"><span class="pcs-ic">${k === 'out' ? '🔊' : '🎙️'}</span><div class="pcs-n"><b>${esc(d.name)}</b><small>${d.def ? 'Utilisé' : ''}</small></div>${d.def ? '<span class="pcs-ok">✓</span>' : `<button class="nv-btn sm" data-a="${esc(d.id)}">Utiliser</button>`}</div>`).join('') || '<p class="nv-mut">Aucun.</p>';
          main.innerHTML = `<h2>Son</h2><h3>Sortie (haut-parleurs, casque)</h3><section class="rbs-card pcs-list">${list(a.out, 'out')}</section><h3>Micro</h3><section class="rbs-card pcs-list">${list(a.in, 'in')}</section>`;
        },
        async ecran() {
          busy('Écran…'); const d = await RN.pc.display(); if (tab !== 'ecran') return;
          const res = [...new Map(d.modes.map(m => [m.w + 'x' + m.h, m])).values()];
          const hzs = d.modes.filter(m => m.w === d.cur.w && m.h === d.cur.h).map(m => m.hz).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => b - a);
          main.innerHTML = `<h2>Écran</h2>
            <section class="rbs-card"><div class="rbs-row"><div><b>Résolution</b><p class="nv-mut">Actuelle : ${d.cur.w} × ${d.cur.h}</p></div><select class="nv-in" data-e="res" style="width:auto">${res.map(m => `<option value="${m.w}x${m.h}" ${m.w === d.cur.w && m.h === d.cur.h ? 'selected' : ''}>${m.w} × ${m.h}</option>`).join('')}</select></div>
              <div class="rbs-row"><div><b>Fréquence</b><p class="nv-mut">Plus c'est haut, plus c'est fluide en jeu.</p></div><select class="nv-in" data-e="hz" style="width:auto">${hzs.map(h => `<option value="${h}" ${h === d.cur.hz ? 'selected' : ''}>${h} Hz</option>`).join('')}</select></div></section>
            ${d.brightness >= 0 ? `<section class="rbs-card"><div class="rbs-row"><div><b>Luminosité</b></div><input type="range" min="0" max="100" value="${d.brightness}" data-e="bright" style="width:260px"></div></section>` : ''}
            <p class="nv-mut">Après un changement, tu as 15 secondes pour confirmer, sinon l'écran revient comme avant.</p>
            <h3>Économiseur d’écran</h3><section class="rbs-card"><div class="rbs-row"><div><b>Grande horloge sur une belle photo</b><p class="nv-mut">Quand tu ne touches plus au PC et que le bureau Rubby est affiché.</p></div>
              <select class="nv-in" data-e="saver" style="width:auto">${[['0', 'Désactivé'], ['3', 'après 3 min'], ['5', 'après 5 min'], ['10', 'après 10 min'], ['20', 'après 20 min'], ['30', 'après 30 min']].map(([v, l]) => `<option value="${v}" ${(N.saverConf && (N.saverConf().on ? String(N.saverConf().min) : '0')) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="nv-btn sm" data-saver-test="1">Voir</button></div></section>
            <h3>Fond d’écran</h3><section class="rbs-card"><div class="rbs-row"><div><b>Photo du jour</b><p class="nv-mut">Une nouvelle photo magnifique chaque jour (Bing).</p></div><button class="nv-btn sm ${(N.settings.get('look.wall') || {}).type === 'daily' ? '' : 'pri'}" data-daily="1">${(N.settings.get('look.wall') || {}).type === 'daily' ? 'Activée ✓' : 'Activer'}</button></div><div class="rbs-row"><div><b>Diaporama de mes photos</b><p class="nv-mut">${N.wallShow && N.wallShow.get() ? 'Dossier : ' + esc(N.wallShow.get().dir) : 'Ouvre une photo dans la Visionneuse puis « 🔁 Dossier en fond ».'}</p></div>${N.wallShow && N.wallShow.get() ? `<select data-wsmin>${[1, 5, 10, 30, 60].map(m => `<option value="${m}" ${N.wallShow.get().min === m ? 'selected' : ''}>${m} min</option>`).join('')}</select><button class="nv-btn sm" data-wsnext="1">Suivante</button><button class="nv-btn sm" data-wsstop="1">Arrêter</button>` : ''}</div></section>`;
          if (RN.pc.gpu) { main.querySelector('h2').insertAdjacentHTML('afterend', '<section class="rbs-card" data-gpu><div class="pcs-load"><span class="pcs-spin"></span>Carte graphique…</div></section>');
            RN.pc.gpu().then(L => { const c = main.querySelector('[data-gpu]'); if (!c) return; if (!L || !L.length) return c.remove(); const Q = { nvidia: 'NVIDIA App', amd: 'AMD Software', intel: 'Intel Driver & Support Assistant' };
              c.innerHTML = L.map(g => { const age = g.date ? Math.floor((Date.now() - new Date(g.date)) / 864e5) : null; return `<div class="rbs-row"><div><b>🎮 ${esc(g.name)}</b><p class="nv-mut">Pilote ${esc(g.ver || '?')}${g.date ? ' du ' + new Date(g.date).toLocaleDateString('fr-FR') : ''}${age != null && age > 120 ? ` · <span style="color:#f59e0b">vieux de ${Math.round(age / 30)} mois, pense à le mettre à jour</span>` : age != null ? ' · à jour ✓' : ''}</p></div>${Q[g.vendor] ? `<button class="nv-btn sm ${age > 120 ? 'pri' : ''}" data-drv="${esc(Q[g.vendor])}">Mettre à jour le pilote</button>` : ''}</div>`; }).join(''); }).catch(() => { const c = main.querySelector('[data-gpu]'); c && c.remove(); }); }
          main.dataset.prev = JSON.stringify(d.cur);
        },
        async alim() {
          busy('Alimentation…'); const p = await RN.pc.power(); if (tab !== 'alim') return;
          const nice = n => /utilis|ultim/i.test(n) ? '🚀 ' + n : /perf|élev/i.test(n) ? '⚡ ' + n : /économ|saver|eco/i.test(n) ? '🍃 ' + n : '⚖️ ' + n;
          main.innerHTML = `<h2>Alimentation</h2><section class="rbs-card pcs-list">${p.plans.map(x => `<div class="pcs-it ${x.on ? 'cur' : ''}"><div class="pcs-n"><b>${esc(nice(x.name))}</b></div>${x.on ? '<span class="pcs-ok">✓</span>' : `<button class="nv-btn sm" data-p="${x.id}">Choisir</button>`}</div>`).join('')}</section>
            <section class="rbs-card"><div class="rbs-row"><div><b>Allumer ce PC depuis mon téléphone</b><p class="nv-mut">Veille rallumable, sans box.</p></div><button class="nv-btn sm" data-open="allumage">Ouvrir</button></div></section>
            <h3>Démarrage</h3><section class="rbs-card"><div class="rbs-row"><div><b>Sauter l’écran de connexion de Windows</b><p class="nv-mut" data-al>…</p></div><button class="nv-btn sm" data-al-t>…</button></div>${RN.pc.wakeLock ? '<div class="rbs-row"><div><b>Demander la connexion au réveil</b><p class="nv-mut">Quand le PC sort de la veille, Windows demande ton mot de passe ou ton code PIN : personne ne peut l’utiliser à ta place.</p></div><input type="checkbox" data-wl></div>' : ''}</section>`;
          if (RN.pc.wakeLock) RN.pc.wakeLock().then(w => { const c = main.querySelector('[data-wl]'); if (c) c.checked = !!w.on; }).catch(() => {});
          RN.pc.autoLogon().then(st => { const p2 = main.querySelector('[data-al]'), b2 = main.querySelector('[data-al-t]'); if (!p2) return; main.dataset.al = st.on ? '1' : '0';
            p2.textContent = st.on ? 'Activé : au démarrage, Windows s’ouvre tout seul et Rubby t’accueille directement (pratique aussi pour rallumer le PC à distance).' : 'Au démarrage, Windows s’ouvre tout seul : seul l’écran de connexion Rubby reste. Ton mot de passe Windows est rangé dans le coffre secret de Windows, jamais en clair.';
            b2.textContent = st.on ? 'Désactiver' : 'Activer'; b2.classList.toggle('pri', !st.on); }).catch(() => {});
        },
        async impr() {
          busy('Imprimantes…'); const l = await RN.pc.printers(); if (tab !== 'impr') return;
          main.innerHTML = `<h2>Imprimantes</h2><section class="rbs-card pcs-list">${l.map(x => `<div class="pcs-it ${x.def ? 'cur' : ''}"><span class="pcs-ic">🖨️</span><div class="pcs-n"><b>${esc(x.name)}</b><small>${x.def ? 'Par défaut' : ''}${x.off ? ' · hors ligne' : ''}</small></div>${x.def ? '<span class="pcs-ok">✓</span>' : `<button class="nv-btn sm" data-pr="${esc(x.name)}">Par défaut</button>`}</div>`).join('') || '<p class="nv-mut">Aucune imprimante.</p>'}</section>`;
        },
        async wu() {
          if (wuRunning) { main.innerHTML = '<h2>Mises à jour Windows</h2><div class="pcs-load"><span class="pcs-spin"></span>Installation en cours… Tu peux continuer à utiliser le PC.</div>'; return; }
          busy('Recherche des mises à jour Windows… (ça peut prendre une minute)'); const u = await RN.pc.wuList(); if (tab !== 'wu') return;
          main.innerHTML = `<h2>Mises à jour Windows</h2>
            ${u.reboot ? `<section class="rbs-card"><div class="rbs-row"><div><b>Redémarrage nécessaire</b><p class="nv-mut">Des mises à jour attendent un redémarrage pour se terminer.</p></div><button class="nv-btn sm pri" data-wr="1">Redémarrer</button></div></section>` : ''}
            <section class="rbs-card">${u.list.length ? `<div class="rbs-row"><div><b>${u.list.length} mise${u.list.length > 1 ? 's' : ''} à jour disponible${u.list.length > 1 ? 's' : ''}</b><p class="nv-mut">Windows te demandera ton accord une fois.</p></div><button class="nv-btn sm pri" data-wi="1">Tout installer</button></div>
              ${u.list.map(x => `<div class="pcs-it"><span class="pcs-ic">🪟</span><div class="pcs-n"><b title="${esc(x.title)}">${esc(x.title)}</b><small>${x.size ? Math.round(x.size / 1048576) + ' Mo' : ''}</small></div></div>`).join('')}` : '<p class="nv-mut">Windows est à jour ✓</p>'}</section>`;
        },
        async demarrage() {
          busy('Applis au démarrage…'); const l = await RN.pc.startup(); if (tab !== 'demarrage') return;
          main.innerHTML = `<h2>Au démarrage</h2><p class="nv-mut">Les applis qui se lancent toutes seules quand le PC démarre. Moins il y en a, plus le PC démarre vite.</p>
            <section class="rbs-card pcs-list">${l.map((x, i) => `<div class="pcs-it"><span class="pcs-ic">${x.on ? '🟢' : '⚪'}</span><div class="pcs-n"><b>${esc(x.name.replace(/\.lnk$/i, ''))}</b><small title="${esc(x.cmd)}">${esc(String(x.cmd).slice(0, 90))}</small></div><button class="nv-btn sm ${x.on ? '' : 'pri'}" data-su="${i}">${x.on ? 'Désactiver' : 'Activer'}</button></div>`).join('') || '<p class="nv-mut">Aucune appli au démarrage.</p>'}</section>`;
          main._su = l;
        },
        async stock() {
          const fmt = b => b >= 1e12 ? (b / 1e12).toFixed(1) + ' To' : b >= 1e9 ? (b / 1e9).toFixed(1) + ' Go' : b >= 1e6 ? Math.round(b / 1e6) + ' Mo' : Math.round(b / 1e3) + ' Ko';
          busy('Stockage…'); const [dr, sp] = await Promise.all([RN.fs.drives().catch(() => []), RN.fs.special().catch(() => ({}))]); if (tab !== 'stock') return;
          const F = [['Téléchargements', sp.downloads], ['Vidéos', sp.videos], ['Images', sp.pictures], ['Documents', sp.documents], ['Musique', sp.music], ['Bureau', sp.desktop]].filter(x => x[1]);
          main.innerHTML = `<h2>Stockage</h2><section class="rbs-card pcs-list">${dr.map(d => { const used = d.size ? 1 - d.free / d.size : 0; return `<div class="pcs-it"><span class="pcs-ic">💽</span><div class="pcs-n"><b>Disque ${esc(d.name)}</b><div class="pcs-bar"><i style="width:${Math.round(used * 100)}%;background:${used > .9 ? '#ef4444' : used > .75 ? '#f59e0b' : 'var(--acc,#0ea5e9)'}"></i></div><small>${fmt(d.free)} libres sur ${fmt(d.size)}</small></div></div>`; }).join('')}</section>
            <h3>Ce qui prend de la place</h3><section class="rbs-card pcs-list">${F.map(([n, p], i) => `<div class="pcs-it"><span class="pcs-ic">📁</span><div class="pcs-n"><b>${n}</b><small data-sz="${i}">calcul…</small></div><button class="nv-btn sm" data-open-dir="${esc(p)}">Ouvrir</button></div>`).join('')}</section>
            <h3>Nettoyage</h3><section class="rbs-card"><div class="rbs-row"><div><b>Fichiers temporaires</b><p class="nv-mut" data-tmp>calcul…</p></div><button class="nv-btn sm pri" data-clean="1" disabled>Nettoyer</button></div>
              <div class="rbs-row"><div><b>Corbeille</b><p class="nv-mut">Voir ou vider la corbeille du PC.</p></div><button class="nv-btn sm" data-open="pcbin">Ouvrir</button></div></section>`;
          F.forEach(([, p], i) => RN.fsx.size(p).then(r => { const el = main.querySelector(`[data-sz="${i}"]`); if (el) el.textContent = fmt(r.size) + (r.partial ? '+' : '') + ' · ' + r.files.toLocaleString('fr-FR') + ' fichiers'; }).catch(() => {}));
          RN.fsx.temp(false).then(r => { const el = main.querySelector('[data-tmp]'), b = main.querySelector('[data-clean]'); if (!el) return; el.textContent = r.n ? fmt(r.size) + ' à libérer (fichiers temporaires de plus de 2 jours).' : 'Rien à nettoyer ✓'; if (b) b.disabled = !r.n; }).catch(() => {});
        },
        async applis() {
          main.innerHTML = `<h2>Applis</h2>
            <section class="rbs-card"><div class="rbs-row"><input class="nv-in" data-q placeholder="Chercher une appli à installer (ex. Discord, Claude, OBS…)" style="flex:1"><button class="nv-btn sm pri" data-s="1">Chercher</button></div><div class="pcs-list" data-res></div></section>
            <h3>Populaires</h3><div class="pcs-grid">${POP.map(([n, id]) => `<div class="pcs-app"><b>${esc(n)}</b><button class="nv-btn sm pri" data-i="${id}">Installer</button><small data-j="${id}"></small></div>`).join('')}</div>
            <h3>Installées</h3><section class="rbs-card"><div class="rbs-row"><div><b>Désinstaller une appli</b><p class="nv-mut">Liste des applis installées sur ce PC.</p></div><button class="nv-btn sm" data-inl="1">Afficher</button></div><div class="pcs-list" data-inst-list></div></section>
            <h3>Mises à jour</h3><section class="rbs-card" data-upd><div class="pcs-load"><span class="pcs-spin"></span>Recherche des mises à jour…</div></section>`;
          paintJobs();
          RN.pc.wgUpgrades().then(u => { const el = main.querySelector('[data-upd]'); if (!el || tab !== 'applis') return; el.innerHTML = u.length ? `<div class="rbs-row"><div><b>${u.length} mise${u.length > 1 ? 's' : ''} à jour</b></div><button class="nv-btn sm pri" data-ua="1">Tout mettre à jour</button></div>` + u.map(x => `<div class="pcs-it"><div class="pcs-n"><b>${esc(x.name)}</b><small>${esc(x.version)} → ${esc(x.extra)}</small></div><button class="nv-btn sm" data-u="${esc(x.id)}">Mettre à jour</button><small data-j="${esc(x.id)}"></small></div>`).join('') : '<p class="nv-mut">Tout est à jour ✓</p>'; paintJobs(); }).catch(e => { const el = main.querySelector('[data-upd]'); if (el) el.innerHTML = `<p class="nv-mut">${esc(clean(e))}</p>`; });
        }
      };
      const paintJobs = () => main.querySelectorAll('[data-j]').forEach(el => { const j = jobs.get(el.dataset.j); el.textContent = j ? (j.state === 'run' ? j.msg + (j.pct ? ' ' + j.pct + ' %' : '') : j.msg) : ''; const b = el.parentNode.querySelector('[data-i],[data-u]'); if (b && j) b.disabled = j.state === 'run'; });
      const onJ = () => { if (alive && tab === 'applis') paintJobs(); }; jobListeners.add(onJ); win.on && win.on('close', () => jobListeners.delete(onJ));

      win.body.addEventListener('click', async e => {
        const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
        try {
          if (d.tab) return go(d.tab);
          if (d.r) return go(tab);
          if (d.open) return N.launch(d.open);
          if (d.w === 'off') { await RN.pc.wifiOff(); return go('wifi'); }
          if (d.w === 'radio-off' || d.w === 'radio-on') { await RN.pc.radio('wifi', d.w === 'radio-on'); setTimeout(() => go('wifi'), 1500); return; }
          if (d.w === 'loc') { await RN.pc.location(); toast('Wi-Fi', 'Autorisé. Recherche des réseaux…'); return go('wifi'); }
          if (d.c != null) {
            let pw = '';
            if (d.k !== '1' && d.s === '1') { pw = await N.ui.dialog({ title: 'Wi-Fi « ' + d.c + ' »', html: '<label class="nv-lbl">Mot de passe<input class="nv-in" type="password" autocomplete="off"></label>', buttons: [{ l: 'Annuler', v: null }, { l: 'Se connecter', v: o => o.querySelector('input').value, pri: true }] }); if (pw == null || pw === '') return; }
            t.disabled = true; t.textContent = 'Connexion…'; const s = await RN.pc.wifiConnect(d.c, pw, d.k === '1'); toast('Wi-Fi', 'Connecté à ' + s.ssid); return go('wifi');
          }
          if (d.f != null) { await RN.pc.wifiForget(d.f); return go('wifi'); }
          if (d.b === 'on' || d.b === 'off') { t.disabled = true; await RN.pc.radio('bt', d.b === 'on'); setTimeout(() => go('bt'), 1200); return; }
          if (d.b === 'scan') { const box = main.querySelector('[data-scan]'); t.disabled = true; t.textContent = 'Recherche…'; box.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>Recherche des appareils à proximité…</div>'; const l = await RN.pc.btScan(); t.disabled = false; t.textContent = 'Chercher'; box.innerHTML = l.map(x => `<div class="pcs-it"><span class="pcs-ic">📶</span><div class="pcs-n"><b>${esc(x.name)}</b></div><button class="nv-btn sm pri" data-pair="${esc(x.id)}">Associer</button></div>`).join('') || '<p class="nv-mut">Rien trouvé. Vérifie que l’appareil est en mode association.</p>'; return; }
          if (d.pair) { t.disabled = true; t.textContent = 'Association…'; await RN.pc.btPair(d.pair); toast('Bluetooth', 'Appareil associé ✓'); return go('bt'); }
          if (d.a) { await RN.pc.audioSet(d.a); return go('son'); }
          if (d.p) { await RN.pc.powerSet(d.p); return go('alim'); }
          if (d.pr) { await RN.pc.printerDefault(d.pr); return go('impr'); }
          if (d.i || d.u) { const j = await RN.pc.wgRun(d.i ? 'install' : 'upgrade', d.i || d.u); jobs.set(j.id, j); paintJobs(); return; }
          if (d.ua) { main.querySelectorAll('[data-u]').forEach(b => b.click()); return; }
          if (d.wr) { if (await N.ui.confirm('Redémarrer', 'Redémarrer le PC maintenant pour finir les mises à jour ?', 'Redémarrer')) RN.power('restart'); return; }
          if (d.wi) { wuRunning = true; go('wu'); toast('Mises à jour Windows', 'Installation lancée'); RN.pc.wuInstall().then(r => { wuRunning = false; toast('Mises à jour Windows', r.nothing ? 'Rien à installer' : r.ok ? (r.reboot ? 'Installées : redémarre le PC pour finir' : 'Installées ✓') : 'Certaines mises à jour ont échoué'); if (tab === 'wu') go('wu'); }).catch(er => { wuRunning = false; toast('Mises à jour Windows', clean(er)); if (tab === 'wu') go('wu'); }); return; }
          if ('alT' in d) { const on = main.dataset.al !== '1'; let pw = null;
            if (on) { pw = await N.ui.dialog({ title: 'Connexion automatique à Windows', html: '<p class="nv-mut">Entre ton mot de passe <b>Windows</b> (celui de ta session, pas celui de Rubby). Il est chiffré et rangé dans le coffre secret de Windows. Windows te demandera ensuite ton accord.</p><p class="nv-mut">Attention : n’importe qui allumant le PC arrivera sur l’écran de connexion Rubby.</p><label class="nv-lbl">Mot de passe Windows<input class="nv-in" type="password" autocomplete="off"></label>', buttons: [{ l: 'Annuler', v: null }, { l: 'Activer', v: o => o.querySelector('input').value, pri: true }] }); if (!pw) return; }
            t.disabled = true; t.textContent = '…'; await RN.pc.autoLogonSet(on, pw); pw = null; toast('Démarrage', on ? 'Connexion automatique activée' : 'Connexion automatique désactivée'); return go('alim'); }
          if (d.su != null) { const x = (main._su || [])[+d.su]; if (!x) return; t.disabled = true; await RN.pc.startupSet(x.appr, x.name, !x.on, x.scope); return go('demarrage'); }
          if (d.inl) { const box = main.querySelector('[data-inst-list]'); box.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>Liste des applis…</div>'; const l = await RN.pc.wgInstalled(); box.innerHTML = l.map(x => `<div class="pcs-it"><div class="pcs-n"><b>${esc(x.name)}</b><small>${esc(x.version)}</small></div><button class="nv-btn sm" data-un="${esc(x.id)}" data-nm="${esc(x.name)}">Désinstaller</button><small data-j="${esc(x.id)}"></small></div>`).join('') || '<p class="nv-mut">Aucune.</p>'; paintJobs(); return; }
          if (d.un) { if (!await N.ui.confirm('Désinstaller', 'Désinstaller « ' + d.nm + ' » de ce PC ?', 'Désinstaller', true)) return; const j = await RN.pc.wgRun('uninstall', d.un); jobs.set(j.id, j); paintJobs(); return; }
          if (d.openDir) { N.launch('pcfiles', { path: d.openDir }); return; }
          if (d.clean) { if (!await N.ui.confirm('Nettoyer', 'Supprimer les fichiers temporaires de plus de 2 jours ? (Les fichiers utilisés en ce moment sont ignorés.)', 'Nettoyer')) return; t.disabled = true; t.textContent = 'Nettoyage…'; const r = await RN.fsx.temp(true); toast('Nettoyage', Math.round(r.freed / 1e6) + ' Mo libérés'); return go('stock'); }
          if (d.drv) { go('applis'); setTimeout(() => { const q = main.querySelector('[data-q]'); if (q) { q.value = d.drv; search(); } }, 900); toast('Pilote graphique', 'Installe (ou mets à jour) « ' + d.drv + ' », puis ouvre-le pour mettre ton pilote à jour.'); return; }
          if (d.wsstop) { N.wallShow.stop(); return go('ecran'); }
          if (d.wsnext) { N.wallShow.next(); return; }
          if (d.daily) { t.disabled = true; t.textContent = 'Chargement…'; await applyDaily(true); return go('ecran'); }
          if (d.saverTest) { window.__rbSaver && window.__rbSaver(); return; }
          if (d.s) return search();
          if (d.inst) { const j = await RN.pc.wgRun('install', d.inst); jobs.set(j.id, j); paintJobs(); return; }
        } catch (er) { toast('Réglages du PC', clean(er)); if (d.c != null || d.pair) go(tab); }
      });
      const search = async () => {
        const q = (main.querySelector('[data-q]') || {}).value || ''; const box = main.querySelector('[data-res]'); if (!q.trim() || !box) return;
        box.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>Recherche…</div>';
        try { const l = await RN.pc.wgSearch(q.trim()); box.innerHTML = l.map(x => `<div class="pcs-it"><div class="pcs-n"><b>${esc(x.name)}</b><small>${esc(x.id)} · ${esc(x.version)}</small></div><button class="nv-btn sm pri" data-inst="${esc(x.id)}">Installer</button><small data-j="${esc(x.id)}"></small></div>`).join('') || '<p class="nv-mut">Rien trouvé.</p>'; paintJobs(); }
        catch (er) { box.innerHTML = `<p class="nv-mut">${esc(clean(er))}</p>`; }
      };
      win.body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-q]')) search(); });
      /* écran : changement avec retour automatique si pas confirmé */
      win.body.addEventListener('change', async e => {
        if (e.target.matches('[data-wl]')) { const on = e.target.checked; try { await RN.pc.wakeLockSet(on); toast('Veille', on ? 'Windows demandera ta connexion au réveil' : 'Plus de connexion demandée au réveil'); } catch (er) { e.target.checked = !on; } return; }
        if (e.target.matches('[data-wsmin]') && N.wallShow && N.wallShow.get()) { N.wallShow.start(N.wallShow.get().dir, +e.target.value); return; }
        const k = e.target.dataset.e; if (!k) return;
        if (k === 'bright') { RN.pc.bright(+e.target.value).catch(() => {}); return; }
        if (k === 'saver') { const v = +e.target.value; N.saverSet && N.saverSet(v ? { on: true, min: v } : { on: false }); return; }
        const prev = JSON.parse(main.dataset.prev || '{}'); let w = prev.w, h = prev.h, hz = prev.hz;
        if (k === 'res') { [w, h] = e.target.value.split('x').map(Number); hz = 0; } else hz = +e.target.value;
        try { await RN.pc.displaySet(w, h, hz); } catch (er) { toast('Écran', clean(er)); return go('ecran'); }
        let n = 15, kept = false;
        const ok = await new Promise(res => {
          const box = document.createElement('div'); box.className = 'pcs-keep'; box.innerHTML = `<b>Garder ce réglage ?</b><span data-n>Retour dans ${n} s</span><div><button class="nv-btn sm pri" data-y>Garder</button><button class="nv-btn sm" data-x>Annuler</button></div>`;
          document.body.appendChild(box); const tk = setInterval(() => { n--; const s = box.querySelector('[data-n]'); if (s) s.textContent = 'Retour dans ' + n + ' s'; if (n <= 0) { clearInterval(tk); box.remove(); res(false); } }, 1000);
          box.querySelector('[data-y]').onclick = () => { clearInterval(tk); box.remove(); res(true); }; box.querySelector('[data-x]').onclick = () => { clearInterval(tk); box.remove(); res(false); };
        });
        kept = ok; if (!kept) { try { await RN.pc.displaySet(prev.w, prev.h, prev.hz); } catch (er) {} }
        go('ecran');
      });
      go(tab);
    } });
})();

/* ==========================================================================
   CENTRE DE CONTRÔLE (comme les « paramètres rapides » de Windows 11, en mieux)
   Bouton dans la barre : Wi-Fi, Bluetooth, Ne pas déranger, Mode jeu, Économie,
   volume, luminosité, sortie son, batterie, verrouiller / veille / éteindre.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.pc) return;
  const esc = N.esc, clean = m => String((m && m.message) || m || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  let panel = null, btn = null;
  const ensureBtn = () => {
    const tray = document.querySelector('.nv-tray'); if (!tray || tray.querySelector('.pcs-qsb')) return;
    btn = document.createElement('button'); btn.className = 'nv-tb pcs-qsb'; btn.title = 'Centre de contrôle'; btn.setAttribute('aria-label', 'Centre de contrôle'); btn.innerHTML = N.ic('sliders', 18);
    tray.insertBefore(btn, tray.firstChild); btn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  };
  setInterval(ensureBtn, 2000); setTimeout(ensureBtn, 500);
  const close = () => { if (panel) { panel.remove(); panel = null; } };
  document.addEventListener('pointerdown', e => { if (panel && !panel.contains(e.target) && !(btn && btn.contains(e.target))) close(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  async function toggle() {
    if (panel) return close();
    panel = document.createElement('div'); panel.className = 'pcs-qs'; document.getElementById('nvScreen').appendChild(panel);
    const r = btn.getBoundingClientRect(); panel.style.right = Math.max(8, innerWidth - r.right - 40) + 'px'; panel.style.bottom = (innerHeight - r.top + 10) + 'px';
    panel.innerHTML = '<div class="pcs-load"><span class="pcs-spin"></span>…</div>';
    const [w, b, p, a, v, d, bat, nl, mu, ga] = await Promise.all([RN.pc.wifi().catch(() => null), RN.pc.bt().catch(() => null), RN.pc.power().catch(() => null), RN.pc.audio().catch(() => null), RN.pc.vol().catch(() => null), RN.pc.display().catch(() => null), navigator.getBattery ? navigator.getBattery().catch(() => null) : null, RN.night ? RN.night.get().catch(() => null) : null, RN.music ? RN.music.state().catch(() => null) : null, RN.gameAuto ? RN.gameAuto().catch(() => null) : null]);
    if (!panel) return;
    const plans = (p && p.plans) || [], cur = plans.find(x => x.on), perf = plans.find(x => /perf|élev|ultim|high/i.test(x.name)), eco = plans.find(x => /économ|econom|saver/i.test(x.name)), bal = plans.find(x => /équil|equil|balanc/i.test(x.name));
    const ws = (w && w.state) || {}, dnd = !!N.settings.get('sound.dnd');
    const tile = (k, ic, l, sub, on, dis) => `<button class="pcs-tile ${on ? 'on' : ''}" data-q="${k}" ${dis ? 'disabled' : ''}><i>${ic}</i><b>${l}</b><small>${esc(sub || '')}</small></button>`;
    panel.innerHTML = `<div class="pcs-tiles">
        ${tile('wifi', '📶', 'Wi-Fi', ws.none ? 'Absent' : ws.connected ? ws.ssid : 'Non connecté', ws.connected, ws.none)}
        ${tile('bt', 'ᛒ', 'Bluetooth', b && b.has ? (b.on ? ((b.devices || []).filter(x => x.ok).map(x => x.name)[0] || 'Activé') : 'Désactivé') : 'Absent', b && b.on, !(b && b.has))}
        ${tile('dnd', '🌙', 'Ne pas déranger', dnd ? 'Activé' : 'Désactivé', dnd)}
        ${tile('perf', '🎮', 'Mode jeu', 'Performances max', cur && perf && cur.id === perf.id, !perf)}
        ${tile('eco', '🍃', 'Économie', 'Batterie', cur && eco && cur.id === eco.id, !eco)}
        ${tile('wake', '⚡', 'Allumage', 'depuis le téléphone', false)}
        ${ga != null ? tile('gameauto', '🕹️', 'Jeu auto', ga ? 'Perf. pendant les jeux' : 'Désactivé', ga, !perf) : ''}
        ${nl ? tile('night', '🌅', 'Éclairage nocturne', nl.on ? 'Activé' : nl.auto ? 'Auto 21h–7h' : 'Désactivé', nl.on || nl.active) : ''}
        ${nl ? tile('nightauto', '🕘', 'Nocturne auto', nl.auto ? 'De 21h à 7h' : 'Désactivé', nl.auto) : ''}
        ${N.rec ? tile('rec', '🎬', 'Filmer l’écran', N.rec.on ? 'Enregistrement…' : 'Win+Maj+R', N.rec.on) : ''}
      </div>
      ${nl && (nl.on || nl.active) ? `<div class="pcs-sl"><button disabled>🌅</button><input type="range" min="5" max="50" value="${Math.round((nl.k || .22) * 100)}" data-s="night"><span>${Math.round((nl.k || .22) * 100)}</span></div>` : ''}
      ${mu && mu.title ? `<div class="pcs-mu"><div><b>${esc(mu.title)}</b><small>${esc(mu.artist || mu.app || '')}</small></div><button data-q="mprev">⏮</button><button data-q="mplay">${/play/i.test(mu.status || '') ? '⏸' : '▶'}</button><button data-q="mnext">⏭</button></div>` : ''}
      ${v && typeof v.master === 'number' ? `<div class="pcs-sl"><button data-q="mute" title="Couper le son">${v.mute ? '🔇' : '🔊'}</button><input type="range" min="0" max="100" value="${Math.round(v.master * 100)}" data-s="vol"><span>${Math.round(v.master * 100)}</span></div>` : ''}
      ${v && Array.isArray(v.apps) && v.apps.filter(x => x && x.pid != null).length ? `<details class="pcs-mix"><summary>Volume par appli (${v.apps.filter(x => x && x.pid != null).length})</summary>${v.apps.filter(x => x && x.pid != null).map(x => `<div class="pcs-sl"><span class="pcs-mixn" title="${esc(x.name || '')}">${esc(x.name || ('Appli ' + x.pid))}</span><input type="range" min="0" max="100" value="${Math.round((x.vol || 0) * 100)}" data-s="app" data-pid="${x.pid}"><span>${Math.round((x.vol || 0) * 100)}</span></div>`).join('')}</details>` : ''}
      ${d && d.brightness >= 0 ? `<div class="pcs-sl"><button disabled>☀️</button><input type="range" min="0" max="100" value="${d.brightness}" data-s="bright"><span>${d.brightness}</span></div>` : ''}
      ${a && (a.out || []).length > 1 ? `<select class="nv-in pcs-out" data-s="out">${a.out.map(o => `<option value="${esc(o.id)}" ${o.def ? 'selected' : ''}>🔈 ${esc(o.name)}</option>`).join('')}</select>` : ''}
      <div class="pcs-foot"><span>${bat && bat.level != null && !(bat.charging && bat.level === 1 && bat.chargingTime === 0) ? (bat.charging ? '⚡ ' : '🔋 ') + Math.round(bat.level * 100) + ' %' : ''}</span>
        <button class="nv-ib" data-q="set" title="Réglages du PC">⚙️</button><button class="nv-ib" data-q="lock" title="Verrouiller">🔒</button><button class="nv-ib" data-q="sleep" title="Veille">🌙</button><button class="nv-ib" data-q="off" title="Éteindre">⏻</button></div>`;
    panel.dataset.bal = bal ? bal.id : '';
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('.pcs-qs [data-q]'); if (!t || t.disabled) return; const k = t.dataset.q;
    try {
      if (k === 'wifi') { close(); return N.launch('pcset', { tab: 'wifi' }); }
      if (k === 'bt') { const on = !t.classList.contains('on'); t.classList.toggle('on', on); t.querySelector('small').textContent = on ? 'Activé' : 'Désactivé'; await RN.pc.radio('bt', on); return; }
      if (k === 'dnd') { const on = !N.settings.get('sound.dnd'); N.settings.set('sound.dnd', on); t.classList.toggle('on', on); t.querySelector('small').textContent = on ? 'Activé' : 'Désactivé'; return; }
      if (k === 'perf' || k === 'eco') { const P = (await RN.pc.power()).plans || []; const re = k === 'perf' ? /perf|élev|ultim|high/i : /économ|econom|saver/i; const target = P.find(x => re.test(x.name)), cur = P.find(x => x.on);
        const back = panel && panel.dataset.bal; const id = cur && target && cur.id === target.id ? (back || (P.find(x => !re.test(x.name)) || {}).id) : target && target.id; if (id) await RN.pc.powerSet(id); close(); return toggle(); }
      if (k === 'wake') { close(); return N.launch('allumage'); }
      if (k === 'mprev' || k === 'mplay' || k === 'mnext') { await RN.music.cmd({ mprev: 'prev', mplay: 'toggle', mnext: 'next' }[k]); if (k === 'mplay') t.textContent = t.textContent === '⏸' ? '▶' : '⏸'; return; }
      if (k === 'gameauto') { const on = !t.classList.contains('on'); await RN.gameAuto(on); t.classList.toggle('on', on); t.querySelector('small').textContent = on ? 'Perf. pendant les jeux' : 'Désactivé'; return; }
      if (k === 'rec') { close(); setTimeout(() => N.rec && N.rec.toggle(), 350); return; }
      if (k === 'night' || k === 'nightauto') { const cur = await RN.night.get(); await RN.night.set(k === 'night' ? { on: !cur.on } : { auto: !cur.auto }); close(); return toggle(); }
      if (k === 'mute') { const v = await RN.pc.vol(); await RN.pc.volSet(null, !(v && v.mute)); t.textContent = v && v.mute ? '🔊' : '🔇'; return; }
      if (k === 'set') { close(); return N.launch('pcset'); }
      if (k === 'lock') { close(); return RN.sec && RN.sec.lockNow(); }
      if (k === 'sleep') { close(); return RN.power('sleep'); }
      if (k === 'off') { close(); if (await N.ui.confirm('Éteindre', 'Éteindre le PC maintenant ?', 'Éteindre')) RN.power('shutdown'); return; }
    } catch (er) { N.notify({ title: 'Centre de contrôle', body: clean(er) }); }
  });
  let vt = null;
  document.addEventListener('input', e => { const s = e.target.closest('.pcs-qs [data-s]'); if (!s) return; const val = +s.value; if (s.nextElementSibling) s.nextElementSibling.textContent = val;
    clearTimeout(vt); vt = setTimeout(() => { if (s.dataset.s === 'vol') RN.pc.volSet(val / 100).catch(() => {}); if (s.dataset.s === 'bright') RN.pc.bright(val).catch(() => {}); if (s.dataset.s === 'night') RN.night.set({ k: val / 100 }).catch(() => {}); if (s.dataset.s === 'app') RN.pc.volApp(+s.dataset.pid, val / 100, null).catch(() => {}); }, 80); });
  document.addEventListener('change', e => { const s = e.target.closest('.pcs-qs [data-s="out"]'); if (s) RN.pc.audioSet(s.value).catch(er => N.notify({ title: 'Son', body: clean(er) })); });
})();

/* ==========================================================================
   RACCOURCIS WINDOWS REFAITS : Win+V (historique du presse-papiers), Win+P (écrans),
   Win+flèches sur les fenêtres de Rubby.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.on || !RN.clip) return;
  const esc = N.esc;
  function clipPanel() {
    RN.clip.list().then(L => {
      N.ui.dialog({ title: '📋 Presse-papiers', wide: true, html: L.length ? `<p class="nv-mut" style="margin:0 0 8px">Clique pour coller. (Gardé seulement tant que le PC est allumé.)</p><div class="pcs-clips">${L.map((t, i) => `<button class="pcs-clip" data-ci="${i}">${esc(t.length > 300 ? t.slice(0, 300) + '…' : t)}</button>`).join('')}</div>` : '<p class="nv-mut">Rien copié pour l’instant. Copie un texte (Ctrl+C) : il apparaîtra ici.</p>',
        buttons: [{ l: 'Tout effacer', v: 'clear' }, { l: 'Fermer', v: null, pri: true }],
        onOpen: o => o.addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (!b) return; const t = L[+b.dataset.ci]; const x = o.closest('.nv-dlg,.nv-ov') || o; const c = x.querySelector('.nv-btn.pri'); c && c.click(); RN.clip.paste(t); }) })
        .then(v => { if (v === 'clear') RN.clip.clear(); });
    });
  }
  function projPanel() {
    N.ui.dialog({ title: '🖥️ Écrans', html: `<div class="pcs-proj">${[['pc', '💻', 'Écran du PC seulement'], ['dup', '🪞', 'Dupliquer'], ['ext', '↔️', 'Étendre'], ['second', '📺', 'Deuxième écran seulement']].map(([k, ic, l]) => `<button class="pcs-tile" data-pj="${k}"><i>${ic}</i><b>${l}</b></button>`).join('')}</div>`, buttons: [{ l: 'Fermer', v: null }],
      onOpen: o => o.addEventListener('click', e => { const b = e.target.closest('[data-pj]'); if (!b) return; RN.project(b.dataset.pj); const x = o.closest('.nv-dlg,.nv-ov') || o; const c = x.querySelector('.nv-btn'); c && c.click(); }) });
  }
  function snapRubby(k) {
    const w = N.wm && N.wm.focused; if (!w || w.closing) return;
    if (k === 'win+40') return w.max ? N.wm.toggleMax(w, false) : N.wm.minimize(w);
    if (k === 'win+38') return N.wm.toggleMax(w, true);
    const A = N.wm.areaFor ? N.wm.areaFor(w) : N.wm.area(); if (w.max) N.wm.toggleMax(w, false);
    const half = Math.round(A.w / 2); Object.assign(w.el.style, { left: (k === 'win+37' ? A.x : A.x + half) + 'px', top: A.y + 'px', width: half + 'px', height: A.h + 'px' });
  }
  const EMO = { 'Souvent': '😂 ❤️ 😍 🥰 😊 😭 😘 👍 🙏 🔥 ✨ 😅 😎 🤔 🙄 😢 🥺 😡 👀 💀 🎉 💯 ✅ 👏'.split(' '), 'Visages': '😀 😃 😄 😁 😆 🤣 🙂 🙃 😉 😇 🤩 😋 😛 😜 🤪 😝 🤗 🤭 🤫 😐 😑 😶 😏 😒 😬 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😟 😮 😲 😳 😱 😨 😰 😥 😤 😠 🤬 😈 👿 🤡 👻 👽 🤖 💩'.split(' '),
    'Gestes': '👋 🤚 ✋ 🖖 👌 🤌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👊 ✊ 🤛 🤜 🙌 👐 🤲 🤝 💪 🫶 💅 🤳'.split(' '), 'Cœurs': '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝'.split(' '),
    'Jeux': '🎮 🕹️ 🎯 🏆 🥇 ⚔️ 🛡️ 💣 🎲 ♟️ 🧩 👾 🚀 ⚡ 💎 🪙 🔫 🏹'.split(' '), 'Objets': '📱 💻 🖥️ ⌨️ 🖱️ 🎧 🎵 📷 📺 💡 🔋 🔌 📦 ✏️ 📌 📎 🔒 🔑 🧸 🎁 🍕 🍔 🍟 🍩 🍫 🍺 ☕ 🧃'.split(' ') };
  function emojiPanel() {
    N.ui.dialog({ title: '😊 Émojis', wide: true, html: Object.entries(EMO).map(([c, l]) => `<h6 class="pcs-eh">${c}</h6><div class="pcs-emo">${l.map(e => `<button data-em="${e}">${e}</button>`).join('')}</div>`).join(''), buttons: [{ l: 'Fermer', v: null }],
      onOpen: o => o.addEventListener('click', e => { const b = e.target.closest('[data-em]'); if (!b) return; const c = o.querySelector('.nv-dlgf .nv-btn'); c && c.click(); RN.clip.type(b.dataset.em); }) });
  }
  window.__rbPanels = { emojiPanel, clipPanel, projPanel };
  RN.on('rubby:summon', what => {
    if (what === 'emoji') return emojiPanel();
    if (typeof what === 'string' && what.startsWith('barapp:')) { const b = document.querySelectorAll('#nvBar .nv-app, #nvDock .nv-app')[+what.slice(7) - 1]; if (b) b.click(); return; }
    if (what === 'cliphist') return clipPanel();
    if (what === 'project') return projPanel();
    if (typeof what === 'string' && what.startsWith('snap:')) return snapRubby(what.slice(5));
  });
})();

/* ==========================================================================
   ÉCONOMISEUR D'ÉCRAN RUBBY : quand personne ne touche au PC et que le bureau Rubby
   est affiché, une grande horloge sur la photo du jour (ou ton fond d'écran). Un geste et il disparaît.
   ========================================================================== */
(function () {
  const N = window.NOVA, RN = window.rubbyNative || {}; if (!N || !RN.idle || N.secondary) return;
  let el = null, tk = null;
  const conf = () => Object.assign({ on: true, min: 10 }, N.storage.get('saver', {}) || {});
  N.saverConf = conf; N.saverSet = v => N.storage.set('saver', Object.assign(conf(), v));
  function show(auto) {
    if (el) return; el = document.createElement('div'); el.className = 'rb-saver'; el._auto = !!auto;
    const bg = N.dailyWall ? `url("${N.dailyWall}")` : getComputedStyle(document.getElementById('nvWall') || document.body).backgroundImage;
    el.innerHTML = `<div class="rb-saver-bg" style="background-image:${bg && bg !== 'none' ? bg.replace(/"/g, '\'') : 'none'}"></div><div class="rb-saver-c"><b></b><span></span></div>`;
    document.body.appendChild(el);
    const paint = () => { const d = new Date(); el.querySelector('b').textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); el.querySelector('span').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };
    paint(); tk = setInterval(paint, 10000);
    const bye = () => { if (!el) return; el.classList.add('out'); const e2 = el; el = null; clearInterval(tk); setTimeout(() => e2.remove(), 400); ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(t => removeEventListener(t, bye, true)); };
    setTimeout(() => ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, bye, true)), 800);
    el._bye = bye;
  }
  setInterval(async () => {
    const c = conf(); if (!c.on || el || document.querySelector('.rba-gate')) return;
    try { const [idle, front] = await Promise.all([RN.idle(), RN.front()]); if (front && idle >= c.min * 60 && !document.querySelector('video:not([paused])')) show(true); } catch (e) {}
  }, 30000);
  setInterval(async () => { if (!el || !el._auto) return; try { const idle = await RN.idle(); if (idle < 5 && el && el._bye) el._bye(); } catch (e) {} }, 3000);
  window.__rbSaver = () => show(false);
})();
