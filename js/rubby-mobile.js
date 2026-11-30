/* ==========================================================================
   RUBBY MOBILE — l'OS du téléphone
   --------------------------------------------------------------------------
   Rubby Mobile est à l'iPhone ce que Rubby OS est au PC : une couche par-dessus.
   L'accueil ressemble exactement à Rubby (couleurs, animations, notifs). Dessus :
   les apps du téléphone (Apple). Les lancer fait un flash Apple d'une fraction
   de seconde (l'app native s'ouvre), et en revenant on repasse sur Rubby.
   Une app « Rubby OS » ouvre la connexion au PC (accès à tout, sans prise en
   main). La prise en main reste à part, surtout pour les jeux (Valorant).
   PRIORITÉ : à CHAQUE lancement, avant toute interface, on vérifie la mise à
   jour et on affiche les patch notes s'il y a du neuf.
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  if (window.rubbyNative) return;
  const isPhone = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer:coarse)').matches
    || window.matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  if (!isPhone) return;

  // ne jamais montrer l'OOBE bureau sur téléphone (clé posée au bon moment)
  N.on('booted', () => { try { if (!N.storage.get('setup', false)) N.storage.set('setup', true); } catch (e) {} });

  const VERSION = '2.2.0';
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const acc = () => { try { return (N.settings && N.settings.data && N.settings.data.look && N.settings.data.look.acc) || '#ff3d6e'; } catch (e) { return '#ff3d6e'; } };
  const store = { get: (k, d) => N.storage.get('rbm.' + k, d), set: (k, v) => N.storage.set('rbm.' + k, v) };

  /* ---------- Icônes SVG (propres, pas d'emoji) ---------- */
  const S = (vb, inner) => `<svg viewBox="0 0 ${vb}" fill="none" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const ICON = {
    rubby: S('48 48', '<path d="M12 7h24l9 11-21 25L3 18z" fill="#fff"/><path d="M12 7h24l9 11H3z" fill="#fff" opacity=".55"/>'),
    headset: S('24 24', '<path d="M4 13a8 8 0 0116 0v4a3 3 0 01-3 3h-1v-7h2M4 13v4a3 3 0 003 3h1v-7H4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    music: S('24 24', '<path d="M9 18V5l11-2v12" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="#fff"/><circle cx="17.5" cy="15" r="2.6" fill="#fff"/>'),
    controller: S('24 24', '<path d="M7 8h10a4 4 0 014 4l.6 4a2.2 2.2 0 01-4 1.5l-1.2-2H7.6l-1.2 2a2.2 2.2 0 01-4-1.5L3 12a4 4 0 014-4z" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M7.5 11.5v2M6.5 12.5h2" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="12" r="1.1" fill="#fff"/><circle cx="18" cy="14" r="1.1" fill="#fff"/>'),
    camera: S('24 24', '<rect x="3" y="7" width="18" height="13" rx="3" stroke="#fff" stroke-width="2"/><circle cx="12" cy="13.5" r="3.5" stroke="#fff" stroke-width="2"/><path d="M8 7l1.2-2h5.6L16 7" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="17" cy="10.5" r="1" fill="#fff"/>'),
    play: S('24 24', '<rect x="2" y="5" width="20" height="14" rx="4.5" fill="#fff"/><path d="M10 9l6 3-6 3z" fill="#FF0000"/>'),
    bubble: S('24 24', '<path d="M4 12a7 7 0 0114 0 7 7 0 01-9.5 6.5L4 20l1.2-3.3A7 7 0 014 12z" fill="#fff"/>'),
    phone: S('24 24', '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 005 5l1.5-2 4 1.5v3a2 2 0 01-2.2 2A16 16 0 014.5 6.2 2 2 0 016.5 4z" fill="#fff"/>'),
    photos: S('24 24', '<g fill="#fff"><path d="M12 12c1-3 1-5 .3-6.5C14.5 6 16 8 16 10c2-1 4-1 5.5-.3C20 12 18 12 16 11.8 17.4 14 18 16 17.3 17.6 15 16 14 14 13.9 12c-1 3-1 5-.3 6.5C11.5 17 10 15 10 13c-2 1-4 1-5.5.3C6 11 8 11 10 11.2 8.6 9 8 7 8.7 5.4 11 7 12 9 12.1 12z"/></g>'),
    bag: S('24 24', '<path d="M6 8h12l-1 11a2 2 0 01-2 1.8H9A2 2 0 017 19L6 8z" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M9 8a3 3 0 016 0" stroke="#fff" stroke-width="2"/>'),
    valorant: S('24 24', '<path d="M3 4l8 10H3zM21 4v10h-6z" fill="#fff"/>'),
    gear: S('24 24', '<circle cx="12" cy="12" r="3.2" stroke="#fff" stroke-width="2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
    compass: S('24 24', '<circle cx="12" cy="12" r="9" stroke="#fff" stroke-width="2"/><path d="M15.5 8.5l-2 5-5 2 2-5z" fill="#fff"/>'),
    mail: S('24 24', '<rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke="#fff" stroke-width="2"/><path d="M4 7l8 6 8-6" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>'),
    calendar: S('24 24', '<rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="#fff" stroke-width="2"/><path d="M3.5 9h17M8 3v4M16 3v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
    clock: S('24 24', '<circle cx="12" cy="12" r="9" stroke="#fff" stroke-width="2"/><path d="M12 7v5l3.5 2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
    note: S('24 24', '<rect x="5" y="3.5" width="14" height="17" rx="2.5" stroke="#fff" stroke-width="2"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
    map: S('24 24', '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" stroke="#fff" stroke-width="2"/><circle cx="12" cy="10" r="2.5" stroke="#fff" stroke-width="2"/>'),
    weather: S('24 24', '<circle cx="8" cy="9" r="3.2" stroke="#fff" stroke-width="2"/><path d="M7 17a4 4 0 01.5-8 5 5 0 019.5 1.5A3.5 3.5 0 0116 17H7z" fill="#fff"/>'),
    check: S('24 24', '<circle cx="12" cy="12" r="9" stroke="#fff" stroke-width="2"/><path d="M8.5 12.5l2.3 2.3 4.7-5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    files: S('24 24', '<path d="M4 7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2z" fill="#fff"/>'),
    wallet: S('24 24', '<rect x="3" y="6" width="18" height="12" rx="3" stroke="#fff" stroke-width="2"/><path d="M3 10h18" stroke="#fff" stroke-width="2"/><circle cx="17" cy="14" r="1.3" fill="#fff"/>')
  };

  /* ---------- Apps (modifiables) — un téléphone complet ---------- */
  const DEFAULT_APPS = [
    { id: 'rubbyos', name: 'Rubby OS', color: '#e11d48', icon: 'rubby', kind: 'pc' },
    { id: 'phone', name: 'Téléphone', color: '#2bb24c', icon: 'phone', kind: 'native', scheme: 'tel:' },
    { id: 'messages', name: 'Messages', color: '#34c759', icon: 'bubble', kind: 'native', scheme: 'sms:' },
    { id: 'safari', name: 'Safari', color: '#1e9bf0', icon: 'compass', kind: 'native', scheme: 'https://www.google.com' },
    { id: 'mail', name: 'Mail', color: '#2a7bf6', icon: 'mail', kind: 'native', scheme: 'message://', fallback: 'mailto:' },
    { id: 'camera', name: 'Appareil', color: '#3a3a3c', icon: 'camera', kind: 'native', scheme: 'camera://' },
    { id: 'photos', name: 'Photos', color: '#2b2b2e', icon: 'photos', grad: 'conic-gradient(from 0deg,#ff2d55,#ff9500,#ffcc00,#34c759,#5ac8fa,#af52de,#ff2d55)', kind: 'native', scheme: 'photos-redirect://' },
    { id: 'discord', name: 'Discord', color: '#5865F2', icon: 'controller', kind: 'native', scheme: 'discord://', fallback: 'https://discord.com/app' },
    { id: 'insta', name: 'Instagram', color: '#C13584', icon: 'camera', grad: 'linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)', kind: 'native', scheme: 'instagram://app', fallback: 'https://instagram.com' },
    { id: 'tiktok', name: 'TikTok', color: '#111', icon: 'music', kind: 'native', scheme: 'snssdk1233://', fallback: 'https://tiktok.com' },
    { id: 'youtube', name: 'YouTube', color: '#FF0000', icon: 'play', kind: 'native', scheme: 'youtube://', fallback: 'https://youtube.com' },
    { id: 'snap', name: 'Snapchat', color: '#FFFC00', icon: 'bubble', ink: '#111', kind: 'native', scheme: 'snapchat://', fallback: 'https://snapchat.com' },
    { id: 'whatsapp', name: 'WhatsApp', color: '#25D366', icon: 'bubble', kind: 'native', scheme: 'whatsapp://', fallback: 'https://whatsapp.com' },
    { id: 'spotify', name: 'Spotify', color: '#1DB954', icon: 'music', kind: 'native', scheme: 'spotify://', fallback: 'https://open.spotify.com' },
    { id: 'valorant', name: 'Valorant', color: '#fd4556', icon: 'valorant', kind: 'remote' },
    { id: 'store', name: 'App Store', color: '#0a84ff', icon: 'bag', kind: 'native', scheme: 'itms-apps://' },
    { id: 'maps', name: 'Plans', color: '#53c23b', icon: 'map', kind: 'native', scheme: 'maps://' },
    { id: 'calendar', name: 'Calendrier', color: '#ff3b30', icon: 'calendar', kind: 'native', scheme: 'calshow://' },
    { id: 'clock', name: 'Horloge', color: '#1c1c1e', icon: 'clock', kind: 'native', scheme: 'clock-alarm://' },
    { id: 'weather', name: 'Météo', color: '#4aa8ff', icon: 'weather', kind: 'native', scheme: 'weather://' },
    { id: 'notes', name: 'Notes', color: '#fec544', ink: '#4a3a00', icon: 'note', kind: 'native', scheme: 'mobilenotes://' },
    { id: 'reminders', name: 'Rappels', color: '#ff9500', icon: 'check', kind: 'native', scheme: 'x-apple-reminderkit://' },
    { id: 'wallet', name: 'Cartes', color: '#1c1c1e', icon: 'wallet', kind: 'native', scheme: 'shoebox://' },
    { id: 'files', name: 'Fichiers', color: '#28b6ff', icon: 'files', kind: 'pc' },
    { id: 'support', name: 'Support', color: '#7c3aed', icon: 'headset', kind: 'web', url: 'support/' },
    { id: 'son', name: 'Son', color: '#0ea5e9', icon: 'music', kind: 'app', app: 'son' },
    { id: 'settings', name: 'Réglages', color: '#8e8e93', icon: 'gear', kind: 'native', scheme: 'App-prefs://' }
  ];
  const apps = () => store.get('apps', DEFAULT_APPS);
  const dock = ['rubbyos', 'phone', 'messages', 'safari'];

  /* ---------- Racine ---------- */
  let root, osx = $('#osx');
  function build() {
    root = el('div', 'rbm'); root.id = 'rbm';
    root.style.setProperty('--rbm-acc', acc());
    root.innerHTML = `
      <div class="rbm-wall"></div>
      <div class="rbm-status">
        <span class="rbm-op">Rubby</span>
        <span class="rbm-mid" data-clock>${hhmm()}</span>
        <span class="rbm-sig"><i></i><b>5G</b><u data-batt>100</u>%</span>
      </div>
      <div class="rbm-screen" id="rbmScreen">
        <div class="rbm-hero"><b data-bigclock>${hhmm()}</b>
          <span>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div class="rbm-grid" id="rbmGrid"></div>
      </div>
      <div class="rbm-dock" id="rbmDock"></div>`;
    document.body.appendChild(root);
    renderGrid(); clock();
    N.on('notify', n => banner(n));
  }
  function hhmm() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function clock() { setInterval(() => { const t = hhmm(); root.querySelectorAll('[data-clock],[data-bigclock]').forEach(e => e.textContent = t); const b = root.querySelector('[data-batt]'); if (b && navigator.getBattery) navigator.getBattery().then(x => b.textContent = Math.round(x.level * 100)); }, 15000); }

  function tileIcon(a) {
    const bg = a.grad ? a.grad : `linear-gradient(160deg,color-mix(in srgb,${a.color} 92%,#fff 8%),color-mix(in srgb,${a.color} 78%,#000 14%))`;
    return `<span class="rbm-ico${a.ink ? ' ink' : ''}" style="background:${bg}${a.ink ? ';color:' + a.ink : ''}">${ICON[a.icon] || ICON.files}</span>`;
  }
  function renderGrid() {
    const g = $('#rbmGrid', root); g.innerHTML = apps().map(a => `<button class="rbm-tile" data-app="${a.id}">${tileIcon(a)}<span class="rbm-lab">${a.name}</span></button>`).join('');
    g.querySelectorAll('.rbm-tile').forEach(b => b.onclick = () => open(b.dataset.app));
    const dk = $('#rbmDock', root);
    dk.innerHTML = dock.map(id => { const a = apps().find(x => x.id === id); return a ? `<button class="rbm-dock-b" data-app="${id}">${tileIcon(a)}</button>` : ''; }).join('');
    dk.querySelectorAll('.rbm-dock-b').forEach(b => b.onclick = () => open(b.dataset.app));
  }

  /* ---------- Ouvrir ---------- */
  function open(id) {
    const a = apps().find(x => x.id === id); if (!a) return;
    if (a.kind === 'pc') return openPC(false, a.id === 'files' ? 'files' : null);
    if (a.kind === 'remote') return openPC(true);
    if (a.kind === 'native') return launchNative(a);
    if (a.kind === 'web') return openWeb(a);
    if (a.kind === 'app') { openPC(); setTimeout(() => { try { N.launch(a.app); } catch (e) {} }, 420); }
  }
  function launchNative(a) {
    const f = el('div', 'rbm-apple'); f.innerHTML = '<svg viewBox="0 0 24 24" width="66" height="66" fill="#fff"><path d="M16.5 1.6c0 1.1-.4 2.1-1.2 3-1 1-2 1.5-3 1.4-.1-1 .4-2.1 1.1-2.9.9-1 2.2-1.6 3.1-1.5zM20 17.1c-.5 1.2-.8 1.7-1.5 2.8-1 1.5-2.3 3.4-4 3.4-1.5 0-1.9-1-3.9-1-2 0-2.5 1-3.9 1-1.7 0-3-1.7-4-3.2-2.7-4.2-3-9.1-1.3-11.7 1.2-1.9 3-3 4.8-3 1.8 0 2.9 1 4.4 1 1.4 0 2.3-1 4.4-1 1.6 0 3.3.9 4.5 2.4-3.9 2.2-3.3 7.8 0 9.5z"/></svg>';
    document.body.appendChild(f); requestAnimationFrame(() => f.classList.add('on'));
    setTimeout(() => { try { window.location.href = a.scheme; } catch (e) {} if (a.fallback) setTimeout(() => { try { window.location.href = a.fallback; } catch (e) {} }, 700); setTimeout(() => f.remove(), 1200); }, 170);
  }
  function returnFlash() { if (!root) return; const f = el('div', 'rbm-apple back'); document.body.appendChild(f); requestAnimationFrame(() => f.classList.add('on')); setTimeout(() => { f.classList.remove('on'); setTimeout(() => f.remove(), 260); }, 150); }
  window.addEventListener('pageshow', e => { if (e.persisted) returnFlash(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.wasHidden) returnFlash(); document.wasHidden = document.hidden; });

  function openPC(remote, app) {
    root.classList.add('rbm-away'); if (osx) osx.classList.add('rbm-show');
    if (!$('#rbmExit')) { const b = el('button', 'rbm-exit'); b.id = 'rbmExit'; b.innerHTML = '◳ Rubby'; b.onclick = () => { root.classList.remove('rbm-away'); if (osx) osx.classList.remove('rbm-show'); b.remove(); }; document.body.appendChild(b); }
    if (remote) { try { if (N.apps && N.apps.mobilepc) N.launch('mobilepc', { screen: 'remote' }); } catch (e) {} banner({ title: 'Prise en main', body: "Ton PC affiche le jeu, tu as l'image ici." }); }
    else if (app === 'files') { try { if (N.apps && N.apps.mobilepc) N.launch('mobilepc', { screen: 'files' }); else N.launch('pcfiles'); } catch (e) {} }
    else { try { if (N.apps && N.apps.mobilepc && !N.storage.get('mpc.cfg', null)) N.launch('mobilepc'); } catch (e) {} }
  }
  function openWeb(a) {
    root.classList.add('rbm-away');
    const fr = el('div', 'rbm-webwrap'); fr.id = 'rbmWeb';
    fr.innerHTML = `<div class="rbm-webbar"><button class="rbm-wback">◳ Rubby</button><b>${a.name}</b></div><iframe src="${a.url}" class="rbm-frame"></iframe>`;
    document.body.appendChild(fr); $('.rbm-wback', fr).onclick = () => { fr.remove(); root.classList.remove('rbm-away'); };
  }
  function banner(n) {
    if (!n || !root || root.classList.contains('rbm-away')) return;
    const b = el('div', 'rbm-notif', `<b>${n.title || 'Rubby'}</b><span>${n.body || ''}</span>`);
    root.appendChild(b); requestAnimationFrame(() => b.classList.add('on'));
    setTimeout(() => { b.classList.remove('on'); setTimeout(() => b.remove(), 300); }, 4200);
  }

  /* ========== PRIORITÉ : mise à jour AVANT toute interface ========== */
  function launch() {
    // 1) écran Rubby de mise à jour EN PREMIER (aucune interface avant)
    const o = el('div', 'rbm-boot');
    o.innerHTML = `<div class="rbm-drop">${ICON.rubby}</div><b>Rubby Mobile</b><i class="rbm-bar"><u></u></i><small data-step>Recherche de mise à jour…</small>`;
    document.body.appendChild(o);
    const step = $('[data-step]', o);
    checkUpdate(step).then(res => {
      if (res.updated) {
        // on montre les patch notes, puis on construit l'accueil quand l'utilisateur continue
        showNotes(res.data, () => { fadeOut(o); build(); });
      } else {
        setTimeout(() => { fadeOut(o); build(); }, 650);
      }
    });
  }
  function fadeOut(o) { o.classList.add('out'); setTimeout(() => o.remove(), 500); }

  async function checkUpdate(step) {
    try {
      const d = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
      const latest = d && d.version; if (!latest) { step.textContent = 'À jour'; return { updated: false }; }
      const seen = store.get('seenver', null);
      if (seen && seen === latest) { step.textContent = 'À jour · v' + latest; return { updated: false }; }
      // nouveauté (ou première installation) → on montre les notes
      store.set('seenver', latest);
      step.textContent = 'Mise à jour v' + latest;
      return { updated: true, data: d, first: !seen };
    } catch (e) { step.textContent = 'Démarrage…'; return { updated: false }; }
  }
  function showNotes(d, done) {
    const o = el('div', 'rbm-update');
    o.innerHTML = `<div class="rbm-upcard"><div class="rbm-updrop">${ICON.rubby}</div>
      <h2>Rubby Mobile est à jour</h2><div class="rbm-upver">version ${d.version}</div>
      <ul>${(d.notes || []).map(n => `<li>${n}</li>`).join('')}</ul>
      <button class="rbm-upok">Continuer</button></div>`;
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    $('.rbm-upok', o).onclick = () => { o.classList.remove('on'); setTimeout(() => { o.remove(); done && done(); }, 300); };
  }

  /* ---------- Go ---------- */
  let started = false; function go() { if (started) return; started = true; launch(); }
  if (N.settings && N.settings.data) go();
  else { N.on('booted', go); setTimeout(() => { if (N.settings && N.settings.data) go(); }, 1800); }

  window.RBM = { open, apps, setApps: v => { store.set('apps', v); if (root) renderGrid(); }, defaults: DEFAULT_APPS };
})();
