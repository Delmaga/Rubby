/* ==========================================================================
   STORE — boutique façon Microsoft Store
   Accueil (carrousel), Applications, Jeux, Bibliothèque, Téléchargements,
   recherche, catégories, fiches détaillées, liste de souhaits.
   • Applis et jeux Rubby : vraiment installables et utilisables.
   • Jeux et logiciels PC : fiches réelles ; dans la version web, « Obtenir »
     ouvre la page officielle. La version installable les installera.
   ========================================================================== */
{
const N = window.NOVA, esc = N.esc;
const G = (id, n, pub, genre, free, url, launcher, desc, rating) => ({ id, n, pub, genre, free, url, launcher, desc, rating, kind: 'game', ext: true });
const A = (id, n, pub, genre, url, desc, rating) => ({ id, n, pub, genre, free: true, url, desc, rating, kind: 'app', ext: true });
const CAT = [
  G('valorant', 'VALORANT', 'Riot Games', 'Tir tactique', true, 'https://playvalorant.com', 'Riot Client', 'Jeu de tir tactique en 5 contre 5 où chaque agent possède des capacités uniques.', 4.4),
  G('lol', 'League of Legends', 'Riot Games', 'MOBA', true, 'https://www.leagueoflegends.com', 'Riot Client', 'Deux équipes de cinq champions s’affrontent pour détruire la base adverse.', 4.3),
  G('rl', 'Rocket League', 'Psyonix', 'Sport', true, 'https://www.rocketleague.com', 'Epic Games / Steam', 'Du football avec des voitures propulsées par fusée. Matchs rapides et compétitifs.', 4.6),
  G('fortnite', 'Fortnite', 'Epic Games', 'Battle royale', true, 'https://www.fortnite.com', 'Epic Games', 'Battle royale, construction et modes créatifs, avec des saisons qui changent l’île.', 4.3),
  G('minecraft', 'Minecraft', 'Mojang Studios', 'Bac à sable', false, 'https://www.minecraft.net', 'Launcher Minecraft', 'Explore, construis et survis dans un monde fait de blocs, seul ou entre amis.', 4.8),
  G('cs2', 'Counter-Strike 2', 'Valve', 'Tir tactique', true, 'https://store.steampowered.com/app/730', 'Steam', 'La référence du tir tactique compétitif, sur le moteur Source 2.', 4.2),
  G('apex', 'Apex Legends', 'Respawn Entertainment', 'Battle royale', true, 'https://www.ea.com/games/apex-legends', 'EA App / Steam', 'Battle royale par équipes avec des légendes aux capacités uniques.', 4.1),
  G('warzone', 'Call of Duty: Warzone', 'Activision', 'Battle royale', true, 'https://www.callofduty.com', 'Battle.net / Steam', 'Le battle royale gratuit de Call of Duty.', 4.0),
  G('overwatch', 'Overwatch 2', 'Blizzard Entertainment', 'Tir en équipe', true, 'https://overwatch.blizzard.com', 'Battle.net / Steam', 'Jeu de tir en équipe avec des héros aux rôles complémentaires.', 4.0),
  G('rivals', 'Marvel Rivals', 'NetEase Games', 'Tir en équipe', true, 'https://www.marvelrivals.com', 'Steam', 'Jeu de tir en équipe avec des héros et méchants Marvel.', 4.3),
  G('genshin', 'Genshin Impact', 'HoYoverse', 'RPG', true, 'https://genshin.hoyoverse.com', 'Launcher HoYoPlay', 'RPG d’action en monde ouvert dans l’univers de Teyvat.', 4.4),
  G('roblox', 'Roblox', 'Roblox Corporation', 'Plateforme', true, 'https://www.roblox.com', 'Roblox', 'Des millions d’expériences créées par la communauté.', 4.2),
  G('halo', 'Halo Infinite', 'Halo Studios', 'Tir', true, 'https://www.halowaypoint.com', 'Steam / Xbox', 'Le multijoueur gratuit de la saga Halo.', 4.0),
  G('fallguys', 'Fall Guys', 'Mediatonic', 'Party game', true, 'https://www.fallguys.com', 'Epic Games', 'Épreuves déjantées à 40 joueurs jusqu’à la couronne.', 4.2),
  G('sims4', 'Les Sims 4', 'Electronic Arts', 'Simulation', true, 'https://www.ea.com/games/the-sims', 'EA App / Steam', 'Crée des Sims, construis leur maison et vis leur histoire.', 4.1),
  G('gta5', 'Grand Theft Auto V', 'Rockstar Games', 'Action', false, 'https://www.rockstargames.com/gta-v', 'Rockstar Launcher / Steam', 'Los Santos en solo, et GTA Online en multijoueur.', 4.6),
  G('cyberpunk', 'Cyberpunk 2077', 'CD PROJEKT RED', 'RPG', false, 'https://www.cyberpunk.net', 'GOG / Steam', 'RPG en monde ouvert dans la mégalopole de Night City.', 4.5),
  G('witcher3', 'The Witcher 3: Wild Hunt', 'CD PROJEKT RED', 'RPG', false, 'https://www.thewitcher.com', 'GOG / Steam', 'Les aventures de Geralt de Riv dans un immense monde ouvert.', 4.8),
  G('eldenring', 'ELDEN RING', 'FromSoftware', 'Action RPG', false, 'https://en.bandainamcoent.eu/elden-ring', 'Steam', 'Action RPG exigeant dans l’Entre-terre.', 4.7),
  G('bg3', 'Baldur’s Gate 3', 'Larian Studios', 'RPG', false, 'https://baldursgate3.game', 'Steam / GOG', 'RPG au tour par tour, seul ou en coopération.', 4.9),
  G('forza5', 'Forza Horizon 5', 'Playground Games', 'Course', false, 'https://forza.net', 'Steam / Xbox', 'Course en monde ouvert à travers le Mexique.', 4.6),
  G('sot', 'Sea of Thieves', 'Rare', 'Aventure', false, 'https://www.seaofthieves.com', 'Steam / Xbox', 'Aventure de pirates en équipage.', 4.3),
  G('helldivers2', 'HELLDIVERS 2', 'Arrowhead Game Studios', 'Tir coopératif', false, 'https://www.playstation.com/games/helldivers-2/', 'Steam', 'Tir coopératif à 4 pour défendre la Super-Terre.', 4.4),
  G('arc', 'ARC Raiders', 'Embark Studios', 'Tir d’extraction', false, 'https://arcraiders.com', 'Steam', 'Tir d’extraction face aux machines ARC.', 4.3),
  G('r6', 'Rainbow Six Siege', 'Ubisoft', 'Tir tactique', false, 'https://www.ubisoft.com/game/rainbow-six/siege', 'Ubisoft Connect / Steam', 'Tir tactique en 5 contre 5 avec destruction du décor.', 4.1),
  G('stardew', 'Stardew Valley', 'ConcernedApe', 'Simulation', false, 'https://www.stardewvalley.net', 'Steam / GOG', 'Reprends la ferme de ton grand-père et construis ta vie.', 4.9),
  G('amongus', 'Among Us', 'Innersloth', 'Party game', false, 'https://www.innersloth.com/games/among-us/', 'Steam', 'Trouve l’imposteur avant qu’il ne soit trop tard.', 4.2),
  G('ets2', 'Euro Truck Simulator 2', 'SCS Software', 'Simulation', false, 'https://eurotrucksimulator2.com', 'Steam', 'Conduis des poids lourds à travers l’Europe.', 4.7),
  G('fc', 'EA SPORTS FC', 'Electronic Arts', 'Sport', false, 'https://www.ea.com/games/ea-sports-fc', 'EA App / Steam', 'La simulation de football d’EA SPORTS.', 3.8),
  G('msfs', 'Microsoft Flight Simulator', 'Asobo Studio', 'Simulation', false, 'https://www.flightsimulator.com', 'Steam / Xbox', 'Pilote dans le monde entier en temps réel.', 4.5),
  A('claude', 'Claude', 'Anthropic', 'Productivité', 'https://claude.ai/download', 'L’assistant IA d’Anthropic : écrire, coder, chercher, réfléchir.', 4.8),
  A('discord', 'Discord', 'Discord Inc.', 'Social', 'https://discord.com/download', 'Discute en vocal, vidéo et texte avec tes amis et communautés.', 4.5),
  A('spotify', 'Spotify', 'Spotify AB', 'Musique', 'https://www.spotify.com/download', 'Des millions de titres et de podcasts.', 4.6),
  A('steam', 'Steam', 'Valve', 'Jeux', 'https://store.steampowered.com/about/', 'La plus grande boutique de jeux PC.', 4.6),
  A('epic', 'Epic Games Launcher', 'Epic Games', 'Jeux', 'https://store.epicgames.com/download', 'La boutique Epic et ses jeux gratuits chaque semaine.', 4.2),
  A('riot', 'Riot Client', 'Riot Games', 'Jeux', 'https://www.riotgames.com', 'Le lanceur de VALORANT et League of Legends.', 4.0),
  A('chrome', 'Google Chrome', 'Google', 'Navigateur', 'https://www.google.com/chrome/', 'Le navigateur web de Google.', 4.4),
  A('firefox', 'Mozilla Firefox', 'Mozilla', 'Navigateur', 'https://www.mozilla.org/firefox/', 'Navigateur libre et respectueux de la vie privée.', 4.5),
  A('vlc', 'VLC media player', 'VideoLAN', 'Multimédia', 'https://www.videolan.org/vlc/', 'Lit tous les formats audio et vidéo.', 4.7),
  A('obs', 'OBS Studio', 'OBS Project', 'Création', 'https://obsproject.com', 'Enregistrement d’écran et streaming en direct.', 4.7),
  A('whatsapp', 'WhatsApp', 'Meta', 'Social', 'https://www.whatsapp.com/download', 'Messages et appels chiffrés.', 4.3),
  A('notion', 'Notion', 'Notion Labs', 'Productivité', 'https://www.notion.com/desktop', 'Notes, documents et bases de données.', 4.6)
];
const RUBBY_GAMES = [['snake', 'Snake', 'Arcade', '#16a34a'], ['g2048', '2048', 'Réflexion', '#f59e0b'], ['mines', 'Démineur', 'Réflexion', '#475569'], ['pong', 'Pong', 'Arcade', '#2563eb']];
const art = (seed, txt = '') => `background:url('${N.svgURL(N.art(seed, 300, 400))}') center/cover`;
const stars = r => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

N.app({ id: 'store', name: 'Store', icon: 'store', color: '#0067c0', cat: 'Système', system: true, single: true, w: 1100, h: 700, size: '18 Mo',
  desc: 'Applications et jeux : installe les applis Rubby, découvre les jeux et logiciels PC.',
  launch(win, args) {
    let view = 'home', q = '', cat = '', item = null, slide = 0, dl = [];
    const wish = () => N.storage.get('wish', []), owned = () => N.storage.get('owned', []);
    const rubbyApps = () => Object.keys(N.apps).filter(id => !N.apps[id].hidden && id !== 'store').map(id => ({ id, n: N.apps[id].name, pub: 'Rubby', genre: N.apps[id].cat, free: true, desc: N.apps[id].desc, rating: 4.6 + (N.hash(id) % 4) / 10, kind: 'rapp', color: N.apps[id].color }));
    const rubbyGames = () => RUBBY_GAMES.map(([id, n, g, c]) => ({ id: 'rg-' + id, game: id, n, pub: 'Rubby Games', genre: g, free: true, desc: 'Jeu Rubby jouable tout de suite, dans Rubby OS.', rating: 4.5, kind: 'rgame', color: c }));
    const all = () => CAT.concat(rubbyApps(), rubbyGames());
    const card = x => `<button class="mst-card" data-item="${esc(x.id)}"><div class="mst-art${x.kind !== 'game' && x.kind !== 'rgame' ? ' app' : ''}" style="${x.kind === 'rapp' || x.kind === 'rgame' ? `background:linear-gradient(150deg,${x.color},#111)` : art(x.id)}">${x.kind === 'rapp' ? N.appIcon(x.id, 56) : x.kind === 'app' ? `<span style="font-size:22px">${esc(x.n)}</span>` : esc(x.n)}</div><b>${esc(x.n)}</b><small>${esc(x.genre)}</small><span class="mst-stars">${stars(x.rating)} <small>${x.rating.toFixed(1)}</small></span><span class="mst-price">${x.kind === 'rapp' && N.isInstalled(x.id) || owned().includes(x.id) ? 'Installé' : x.free ? 'Gratuit' : 'Payant'}</span></button>`;
    const row = (t, L, more) => `<section class="mst-row"><h3>${t}${more ? ` <small data-go="${more}">Tout afficher ›</small>` : ''}</h3><div class="mst-grid">${L.map(card).join('')}</div></section>`;
    const HERO = () => [CAT[0], CAT[2], CAT[4], CAT[19]];
    const V = {
      home: () => { const h = HERO()[slide % 4]; return `<div class="mst-hero" style="${art(h.id + 'hero')}"><div><small>À LA UNE</small><h1>${esc(h.n)}</h1><p>${esc(h.desc)}</p><button class="mst-btn" data-item="${h.id}">${h.free ? 'Obtenir gratuitement' : 'Voir le jeu'}</button></div><div class="mst-dots">${HERO().map((_, i) => `<button data-slide="${i}" class="${i === slide % 4 ? 'on' : ''}" aria-label="Diapo ${i + 1}"></button>`).join('')}</div></div>
        ${row('Jeux gratuits les plus populaires', CAT.filter(x => x.kind === 'game' && x.free).slice(0, 12), 'games')}${row('Jouables tout de suite dans Rubby OS', rubbyGames())}${row('Meilleurs jeux payants', CAT.filter(x => x.kind === 'game' && !x.free).sort((a, b) => b.rating - a.rating).slice(0, 12), 'games')}${row('Applications essentielles', CAT.filter(x => x.kind === 'app').concat(rubbyApps().slice(0, 6)), 'apps')}`; },
      games: () => { const gs = [...new Set(CAT.filter(x => x.kind === 'game').map(x => x.genre))]; const L = CAT.filter(x => x.kind === 'game' && (!cat || x.genre === cat)).concat(cat ? [] : rubbyGames()); return `<h2>Jeux</h2><div class="mst-cats"><button data-cat="" aria-pressed="${!cat}">Tous</button>${gs.map(g => `<button data-cat="${esc(g)}" aria-pressed="${cat === g}">${esc(g)}</button>`).join('')}</div><div class="mst-grid">${L.map(card).join('')}</div>`; },
      apps: () => `<h2>Applications</h2>${row('Applications Rubby', rubbyApps())}${row('Logiciels PC', CAT.filter(x => x.kind === 'app'))}`,
      search: () => { const L = all().filter(x => (x.n + ' ' + x.genre + ' ' + x.pub).toLowerCase().includes(q.toLowerCase())); const qq = q; if (window.rubbyNative && rubbyNative.pc) setTimeout(() => wgFill(qq), 0); return `<h2>Résultats pour « ${esc(q)} »</h2>${L.length ? `<div class="mst-grid">${L.map(card).join('')}</div>` : ''}${window.rubbyNative && rubbyNative.pc ? `<h3>Toutes les applis pour PC</h3><div class="mst-wg" data-wg><p class="nv-mut">Recherche…</p></div>` : (L.length ? '' : '<p class="nv-mut">Aucun résultat.</p>')}`; },
      lib: () => { const ow = owned(), ra = rubbyApps().filter(x => N.isInstalled(x.id)), ex = CAT.filter(x => ow.includes(x.id)), W = CAT.filter(x => wish().includes(x.id)); return `<h2>Bibliothèque</h2><div class="mst-lib">${ra.map(x => `<div>${N.appIcon(x.id, 40)}<span><b>${esc(x.n)}</b><br><small class="nv-mut">${esc(x.genre)} · installée</small></span><button class="mst-btn" data-open="${x.id}">Ouvrir</button></div>`).join('')}${ex.map(x => `<div><i class="nv-ai" style="width:40px;height:40px;${art(x.id)}"></i><span><b>${esc(x.n)}</b><br><small class="nv-mut">${esc(x.launcher || x.pub)} · à installer avec la version installable</small></span><a class="mst-btn sec" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Page officielle ↗</a></div>`).join('')}</div>${W.length ? `<h3>Liste de souhaits</h3><div class="mst-grid">${W.map(card).join('')}</div>` : ''}`; },
      dl: () => `<h2>Téléchargements et mises à jour</h2><div class="nv-row" style="gap:8px;margin-bottom:12px"><button class="mst-btn" data-act="updall">Rechercher des mises à jour</button></div><div class="mst-lib">${dl.map(d => `<div><span><b>${esc(d.n)}</b><div class="mst-prog"><i style="width:${d.p}%"></i></div></span><small>${d.p >= 100 ? 'Terminé' : d.p + ' %'}</small></div>`).join('') || '<p class="nv-mut">Aucun téléchargement en cours. Tout est à jour.</p>'}</div>`,
      item: () => { const x = all().find(y => y.id === item); if (!x) return ''; const inst = x.kind === 'rapp' ? N.isInstalled(x.id) : owned().includes(x.id); const w = wish().includes(x.id);
        return `<button class="nv-link" data-back>‹ Retour</button><div class="mst-dhero" style="${x.kind === 'game' || x.kind === 'app' ? art(x.id + 'hero') : `background:linear-gradient(120deg,${x.color},#111)`}"></div><div class="mst-det"><div><h2 style="margin:0 0 4px">${esc(x.n)}</h2><p class="nv-mut" style="margin:0 0 14px">${esc(x.pub)} · ${esc(x.genre)} · <span class="mst-stars">${stars(x.rating)}</span> ${x.rating.toFixed(1)}</p><p>${esc(x.desc)}</p>
          <h3>Captures d’écran</h3><div class="mst-shots">${[1, 2, 3].map(i => `<div style="${art(x.id + i)}"></div>`).join('')}</div>
          <h3>Informations</h3><dl class="mst-kv"><dt>Éditeur</dt><dd>${esc(x.pub)}</dd><dt>Catégorie</dt><dd>${esc(x.genre)}</dd>${x.launcher ? `<dt>Plateforme PC</dt><dd>${esc(x.launcher)}</dd>` : ''}<dt>Prix</dt><dd>${x.free ? 'Gratuit' : 'Payant (voir la page officielle)'}</dd>${x.url ? `<dt>Site officiel</dt><dd><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url.replace(/^https?:\/\//, ''))} ↗</a></dd>` : ''}</dl></div>
          <aside class="mst-side"><h2>${x.free ? 'Gratuit' : 'Payant'}</h2>${x.kind === 'rapp' ? (inst ? `<button class="mst-btn" data-open="${x.id}">Ouvrir</button>${N.apps[x.id].system ? '' : `<button class="mst-btn sec" data-uninst="${x.id}">Désinstaller</button>`}` : `<button class="mst-btn" data-inst="${x.id}">Installer</button>`) : x.kind === 'rgame' ? `<button class="mst-btn" data-play="${x.game}">Jouer</button>` : `<button class="mst-btn" data-get="${x.id}">${inst ? 'Dans ta bibliothèque' : x.free ? 'Obtenir' : 'Acheter'}</button>`}
            <button class="mst-btn sec" data-wish="${x.id}">${w ? '♥ Dans ta liste de souhaits' : '♡ Liste de souhaits'}</button>${x.ext ? `<p class="nv-mut small" style="margin:0">Version web : l’installation de ${x.kind === 'game' ? 'jeux' : 'logiciels'} PC arrive avec Rubby OS installable. « ${x.free ? 'Obtenir' : 'Acheter'} » l’ajoute à ta bibliothèque et ouvre la page officielle.</p>` : ''}</aside></div>`; }
    };
    const NAV = [['home', 'Accueil', 'home'], ['apps', 'Applis', 'apps'], ['games', 'Jeux', 'play'], ['lib', 'Bibliothèque', 'bookmark'], ['dl', 'Télécharg.', 'upload']];
    /* recherche dans le catalogue winget (des milliers d'applis), installation directe */
    async function wgFill(qq) { const el = win.body.querySelector('[data-wg]'); if (!el) return; try { const l = await rubbyNative.pc.wgSearch(qq); if (q !== qq) return; const e2 = win.body.querySelector('[data-wg]'); if (!e2) return;
      e2.innerHTML = l.length ? l.slice(0, 20).map(x => `<div class="mst-wgi"><div><b>${esc(x.name)}</b><small>${esc(x.id)} · ${esc(x.version)}</small></div><button class="mst-btn" data-wgi="${esc(x.id)}">Installer</button></div>`).join('') : '<p class="nv-mut">Rien trouvé.</p>'; }
      catch (e) { const e2 = win.body.querySelector('[data-wg]'); if (e2) e2.innerHTML = '<p class="nv-mut">' + esc(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')) + '</p>'; } }
    function draw() { const b = win.body.querySelector('.mst-body'), top = b ? b.scrollTop : 0; win.body.innerHTML = `<div class="mst"><nav class="mst-rail">${NAV.map(([k, l, ic]) => `<button data-go="${k}" aria-current="${view === k}">${N.ic(ic)}${l}</button>`).join('')}</nav><div class="mst-main"><div class="mst-top"><form class="mst-search" data-s>${N.ic('search', 16)}<input data-q placeholder="Rechercher des applications, des jeux…" value="${esc(q)}" aria-label="Rechercher"></form></div><div class="mst-body">${V[view]()}</div></div></div>`; const nb = win.body.querySelector('.mst-body'); if (nb && view === 'item') nb.scrollTop = 0; else if (nb) nb.scrollTop = top; }
    const go = v => { view = v; draw(); win.body.querySelector('.mst-body').scrollTop = 0; };
    const iv = setInterval(() => { if (view === 'home' && !win.el.classList.contains('nv-min')) { slide++; const h = win.body.querySelector('.mst-hero'); if (h) draw(); } }, 7000);
    win.on('close', () => clearInterval(iv));
    win.body.addEventListener('submit', e => { e.preventDefault(); q = win.body.querySelector('[data-q]').value.trim(); if (q) go('search'); });
    win.body.addEventListener('click', e => {
      const t = e.target; let b;
      if ((b = t.closest('[data-go]'))) return go(b.dataset.go);
      if ((b = t.closest('[data-slide]'))) { slide = +b.dataset.slide; return draw(); }
      if ((b = t.closest('[data-cat]'))) { cat = b.dataset.cat; return draw(); }
      if ((b = t.closest('[data-item]'))) { item = b.dataset.item; return go('item'); }
      if (t.closest('[data-back]')) return go('home');
      if ((b = t.closest('[data-open]'))) return N.launch(b.dataset.open);
      if ((b = t.closest('[data-play]'))) return N.launch('games', { game: b.dataset.play });
      if ((b = t.closest('[data-inst]'))) { const id = b.dataset.inst, d = { n: N.apps[id].name, p: 0 }; dl.unshift(d); b.disabled = true; b.textContent = 'Installation…'; const it = setInterval(() => { d.p = Math.min(100, d.p + 12); if (d.p >= 100) { clearInterval(it); N.install(id); N.notify({ title: N.apps[id].name + ' est installée', app: 'store' }); draw(); } else if (view === 'dl') draw(); }, 140); return; }
      if ((b = t.closest('[data-uninst]'))) { N.uninstall(b.dataset.uninst); return draw(); }
      if ((b = t.closest('[data-wish]'))) { const w = wish(), id = b.dataset.wish; N.storage.set('wish', w.includes(id) ? w.filter(x => x !== id) : w.concat(id)); return draw(); }
      if ((b = t.closest('[data-wgi]'))) { b.disabled = true; b.textContent = 'Installation…'; rubbyNative.pc.wgRun('install', b.dataset.wgi).catch(er => { b.disabled = false; b.textContent = 'Installer'; N.notify({ title: 'Store', body: String(er.message || er) }); }); return; }
      if ((b = t.closest('[data-get]'))) { const x = CAT.find(y => y.id === b.dataset.get); const o = owned(); if (!o.includes(x.id)) N.storage.set('owned', o.concat(x.id));
        /* Rubby OS installé : vraie installation, sans quitter Rubby (winget) */
        const wid = N.wingetIds && (N.wingetIds[x.id] || ({ lol: 'RiotGames.LeagueOfLegends.EUW', valorant: 'RiotGames.Valorant.EU', riot: 'RiotGames.LeagueOfLegends.EUW', overwatch: 'Blizzard.BattleNet', warzone: 'Blizzard.BattleNet', apex: 'ElectronicArts.EADesktop', sims4: 'ElectronicArts.EADesktop', fc: 'ElectronicArts.EADesktop', fortnite: 'EpicGames.EpicGamesLauncher', fallguys: 'EpicGames.EpicGamesLauncher', rl: 'EpicGames.EpicGamesLauncher', r6: 'Ubisoft.Connect', genshin: 'HoYoverse.HoYoPlay' })[x.id] || (/steam/i.test(x.launcher || '') ? 'Valve.Steam' : null));
        if (wid && N.wingetInstall) { b.disabled = true; b.textContent = 'Installation…'; N.wingetInstall(wid).then(() => N.notify({ title: x.n, body: wid === 'Valve.Steam' && x.id !== 'steam' ? 'Installation de Steam : tu pourras y télécharger ' + x.n + '.' : 'Installation en cours… (suivi dans Réglages du PC → Applis)', app: 'store' })).catch(er => N.notify({ title: x.n, body: String(er.message || er).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), app: 'store' })); return draw(); }
        N.ui.dialog({ title: x.n, html: `<p><b>${esc(x.n)}</b> est ajouté à ta bibliothèque.</p><p class="nv-mut">${x.kind === 'game' ? `Ce jeu s’installe avec ${esc(x.launcher)}.` : 'Ce logiciel s’installe depuis son site officiel.'} Dans Rubby OS installable, l’installation se fera directement ici. Pour l’instant, ouvre la page officielle :</p><p><a class="mst-btn" style="display:inline-grid;place-items:center;text-decoration:none" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Ouvrir ${esc(x.url.replace(/^https?:\/\//, '').split('/')[0])} ↗</a></p>` }); return draw(); }
      if ((b = t.closest('[data-act="updall"]'))) { dl = rubbyApps().filter(x => N.isInstalled(x.id)).slice(0, 6).map(x => ({ n: x.n, p: 0 })); const it = setInterval(() => { dl.forEach(d => { d.p = Math.min(100, d.p + 8 + Math.random() * 14 | 0); }); if (dl.every(d => d.p >= 100)) { clearInterval(it); N.notify({ title: 'Toutes tes applis sont à jour', app: 'store' }); } if (view === 'dl') draw(); }, 200); draw(); }
    });
    win.on('args', a => { if (a && a.show) { item = a.show; go('item'); } if (a && a.q) { q = String(a.q); go('search'); } });
    if (args.show) { item = args.show; view = 'item'; }
    if (args.q) { q = String(args.q); view = 'search'; }
    draw();
  } });
}
