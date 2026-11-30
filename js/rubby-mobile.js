/* ==========================================================================
   RUBBY MOBILE — l'OS du téléphone
   --------------------------------------------------------------------------
   Rubby Mobile est à l'iPhone ce que Rubby OS est au PC : une couche par-dessus
   le système. L'accueil ressemble exactement à Rubby (mêmes couleurs, mêmes
   animations, mêmes notifs). Dessus : les apps du téléphone (Apple). Les lancer
   fait un flash Apple d'une fraction de seconde (l'app native s'ouvre), et en
   revenant on repasse sur Rubby.
   Une app « Rubby OS » ouvre la connexion au PC (accès à tout, sans prise en
   main). La prise en main reste à part, surtout pour les jeux (Valorant).
   ========================================================================== */
(function () {
  const N = window.NOVA; if (!N) return;
  if (window.rubbyNative) return;            // sur le vrai PC Rubby natif : rien
  const isPhone = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer:coarse)').matches
    || window.matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  if (!isPhone) return;                        // sur grand écran : on garde le bureau

  // Sur téléphone on ne montre jamais l'OOBE bureau de l'OS. Le drapeau doit être
  // posé APRÈS que le shell ait fixé le bon espace de noms (nova.rubby), donc au
  // tout début de « booted » — juste avant que l'OS teste ce drapeau.
  N.on('booted', () => { try { if (!N.storage.get('setup', false)) N.storage.set('setup', true); } catch (e) {} });

  const VERSION = '2.1.0';
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const acc = () => { try { return (N.settings && N.settings.data && N.settings.data.look && N.settings.data.look.acc) || '#ff3d6e'; } catch (e) { return '#ff3d6e'; } };
  const store = { get: (k, d) => N.storage.get('rbm.' + k, d), set: (k, v) => N.storage.set('rbm.' + k, v) };

  /* ---------- Apps par défaut (modifiables) ----------
     scheme = lien natif Apple ; si l'app n'est pas installée iOS ouvre l'App Store. */
  const DEFAULT_APPS = [
    { id: 'rubbyos', name: 'Rubby OS', color: '#e11d48', glyph: '💎', kind: 'pc' },
    { id: 'support', name: 'Support', color: '#7c3aed', glyph: '🎧', kind: 'web', url: 'support/' },
    { id: 'son', name: 'Son', color: '#0ea5e9', glyph: '🎵', kind: 'app', app: 'son' },
    { id: 'discord', name: 'Discord', color: '#5865F2', glyph: '🎮', kind: 'native', scheme: 'discord://', fallback: 'https://discord.com/app' },
    { id: 'insta', name: 'Instagram', color: '#C13584', glyph: '📸', kind: 'native', scheme: 'instagram://app', fallback: 'https://instagram.com' },
    { id: 'tiktok', name: 'TikTok', color: '#111', glyph: '🎬', kind: 'native', scheme: 'snssdk1233://', fallback: 'https://tiktok.com' },
    { id: 'youtube', name: 'YouTube', color: '#FF0000', glyph: '▶️', kind: 'native', scheme: 'youtube://', fallback: 'https://youtube.com' },
    { id: 'messages', name: 'Messages', color: '#22c55e', glyph: '💬', kind: 'native', scheme: 'sms:' },
    { id: 'phone', name: 'Téléphone', color: '#16a34a', glyph: '📞', kind: 'native', scheme: 'tel:' },
    { id: 'photos', name: 'Photos', color: '#f59e0b', glyph: '🌄', kind: 'native', scheme: 'photos-redirect://' },
    { id: 'valorant', name: 'Valorant', color: '#fd4556', glyph: '🔫', kind: 'remote' },
    { id: 'store', name: 'Boutique', color: '#2563eb', glyph: '🛍️', kind: 'native', scheme: 'itms-apps://' }
  ];
  const apps = () => store.get('apps', DEFAULT_APPS);
  const dock = ['rubbyos', 'support', 'discord', 'phone'];

  /* ---------- Racine ---------- */
  let root, home, osx = $('#osx');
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
        <div class="rbm-hero">
          <b data-bigclock>${hhmm()}</b>
          <span>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div class="rbm-grid" id="rbmGrid"></div>
      </div>
      <div class="rbm-dock" id="rbmDock"></div>`;
    document.body.appendChild(root);
    home = $('#rbmScreen', root);
    renderGrid();
    clock();
    // notifications Rubby → petite bannière en haut, même style que le PC
    N.on('notify', n => banner(n));
  }

  function hhmm() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function clock() { setInterval(() => { const t = hhmm(); root.querySelectorAll('[data-clock],[data-bigclock]').forEach(e => e.textContent = t); const b = root.querySelector('[data-batt]'); if (b && navigator.getBattery) navigator.getBattery().then(x => b.textContent = Math.round(x.level * 100)); }, 15000); }

  function tileHTML(a) {
    return `<button class="rbm-tile" data-app="${a.id}">
      <span class="rbm-ico" style="--c:${a.color}">${a.glyph || '▪'}</span>
      <span class="rbm-lab">${a.name}</span></button>`;
  }
  function renderGrid() {
    const g = $('#rbmGrid', root); g.innerHTML = apps().map(tileHTML).join('');
    g.querySelectorAll('.rbm-tile').forEach(b => b.onclick = () => open(b.dataset.app));
    const dk = $('#rbmDock', root);
    dk.innerHTML = dock.map(id => { const a = apps().find(x => x.id === id); return a ? `<button class="rbm-dock-b" data-app="${id}"><span class="rbm-ico" style="--c:${a.color}">${a.glyph}</span></button>` : ''; }).join('');
    dk.querySelectorAll('.rbm-dock-b').forEach(b => b.onclick = () => open(b.dataset.app));
  }

  /* ---------- Ouvrir une app ---------- */
  function open(id) {
    const a = apps().find(x => x.id === id); if (!a) return;
    if (a.kind === 'pc') return openPC();
    if (a.kind === 'remote') return openPC(true);
    if (a.kind === 'native') return launchNative(a);
    if (a.kind === 'web') return openWeb(a);
    if (a.kind === 'app') { openPC(); setTimeout(() => { try { N.launch(a.app); } catch (e) {} }, 420); return; }
  }

  /* flash Apple ultra-bref puis lien natif ; au retour on repasse sur Rubby */
  function launchNative(a) {
    const f = el('div', 'rbm-apple'); f.innerHTML = '<svg viewBox="0 0 24 24" width="64" height="64" fill="#fff"><path d="M16.5 1.6c0 1.1-.4 2.1-1.2 3-1 1-2 1.5-3 1.4-.1-1 .4-2.1 1.1-2.9.9-1 2.2-1.6 3.1-1.5zM20 17.1c-.5 1.2-.8 1.7-1.5 2.8-1 1.5-2.3 3.4-4 3.4-1.5 0-1.9-1-3.9-1-2 0-2.5 1-3.9 1-1.7 0-3-1.7-4-3.2-2.7-4.2-3-9.1-1.3-11.7 1.2-1.9 3-3 4.8-3 1.8 0 2.9 1 4.4 1 1.4 0 2.3-1 4.4-1 1.6 0 3.3.9 4.5 2.4-3.9 2.2-3.3 7.8.0 9.5z"/></svg>';
    document.body.appendChild(f);
    requestAnimationFrame(() => f.classList.add('on'));
    setTimeout(() => {
      try { window.location.href = a.scheme; } catch (e) {}
      if (a.fallback) setTimeout(() => { try { window.location.href = a.fallback; } catch (e) {} }, 700);
      // on retire le flash : si l'app native s'ouvre, la page passe en arrière-plan ;
      // au retour (pageshow / visibilité) on ré-affiche Rubby avec un flash court.
      setTimeout(() => f.remove(), 1200);
    }, 180);
  }
  // retour depuis une app native : petit flash puis Rubby
  function returnFlash() {
    if (!root) return; const f = el('div', 'rbm-apple back'); document.body.appendChild(f);
    requestAnimationFrame(() => f.classList.add('on'));
    setTimeout(() => { f.classList.remove('on'); setTimeout(() => f.remove(), 260); }, 160);
  }
  window.addEventListener('pageshow', e => { if (e.persisted) returnFlash(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.wasHidden) returnFlash(); document.wasHidden = document.hidden; });

  /* ---------- Rubby OS (le PC) ---------- */
  function openPC(remote) {
    root.classList.add('rbm-away');
    if (osx) { osx.classList.add('rbm-show'); }
    // bouton quitter flottant (le « petit truc pour quitter »)
    if (!$('#rbmExit')) {
      const b = el('button', 'rbm-exit'); b.id = 'rbmExit'; b.innerHTML = '◳ Rubby';
      b.onclick = () => { root.classList.remove('rbm-away'); if (osx) osx.classList.remove('rbm-show'); b.remove(); if (remoteOn) stopRemote(); };
      document.body.appendChild(b);
    }
    if (remote) startRemote();
    else { try { if (N.apps && N.apps.mobilepc && !mpcPaired()) N.launch('mobilepc'); } catch (e) {} }
  }
  function mpcPaired() { try { return !!N.storage.get('mpc.cfg', null); } catch (e) { return false; } }

  let remoteOn = false;
  function startRemote() {
    remoteOn = true;
    try { if (N.apps && N.apps.mobilepc) { N.launch('mobilepc', { screen: 'remote' }); } } catch (e) {}
    banner({ title: 'Prise en main', body: "Ton PC affiche le jeu, tu as l'image ici." });
  }
  function stopRemote() { remoteOn = false; }

  function openWeb(a) {
    root.classList.add('rbm-away');
    let fr = el('div', 'rbm-webwrap'); fr.id = 'rbmWeb';
    fr.innerHTML = `<div class="rbm-webbar"><button class="rbm-wback">◳ Rubby</button><b>${a.name}</b></div><iframe src="${a.url}" class="rbm-frame"></iframe>`;
    document.body.appendChild(fr);
    $('.rbm-wback', fr).onclick = () => { fr.remove(); root.classList.remove('rbm-away'); };
  }

  /* ---------- Bannière notif (style Rubby) ---------- */
  function banner(n) {
    if (!n || !root || root.classList.contains('rbm-away')) return;
    const b = el('div', 'rbm-notif', `<b>${n.title || 'Rubby'}</b><span>${n.body || ''}</span>`);
    root.appendChild(b); requestAnimationFrame(() => b.classList.add('on'));
    setTimeout(() => { b.classList.remove('on'); setTimeout(() => b.remove(), 300); }, 4200);
  }

  /* ---------- Démarrage + mise à jour (visible à chaque lancement) ---------- */
  function bootThenHome() {
    const o = el('div', 'rbm-boot');
    o.innerHTML = `<div class="rbm-drop">💎</div><b>Rubby Mobile</b><i class="rbm-bar"><u></u></i><small data-step>Démarrage…</small>`;
    document.body.appendChild(o);
    const step = $('[data-step]', o);
    checkUpdate(step).then(updated => {
      setTimeout(() => { o.classList.add('out'); setTimeout(() => o.remove(), 500); }, updated ? 1400 : 700);
    });
  }
  async function checkUpdate(step) {
    try {
      step.textContent = 'Recherche de mise à jour…';
      const d = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
      const latest = d && d.version; if (!latest) { step.textContent = 'À jour'; return false; }
      const seen = store.get('seenver', null);
      // le service worker est en « réseau d'abord » : les fichiers servis sont déjà à jour
      if (!seen) { store.set('seenver', latest); step.textContent = 'Bienvenue sur Rubby Mobile'; return false; }
      if (seen !== latest) { store.set('seenver', latest); showNotes(d); return true; }
      step.textContent = 'À jour · v' + latest;
      return false;
    } catch (e) { step.textContent = 'Démarrage…'; return false; }
  }
  function showNotes(d) {
    const o = el('div', 'rbm-update');
    o.innerHTML = `<div class="rbm-upcard"><div class="rbm-updrop">💎</div>
      <h2>Mise à jour installée</h2><div class="rbm-upver">version ${d.version}</div>
      <ul>${(d.notes || []).map(n => `<li>✦ ${n}</li>`).join('')}</ul>
      <button class="rbm-upok">Continuer</button></div>`;
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    $('.rbm-upok', o).onclick = () => { o.classList.remove('on'); setTimeout(() => o.remove(), 300); };
  }

  /* ---------- Go ---------- */
  function go() { build(); bootThenHome(); }
  if (N.osReady || (N.settings && N.settings.data)) go();
  else { let done = false; N.on('booted', () => { if (!done) { done = true; go(); } }); setTimeout(() => { if (!done && N.settings && N.settings.data) { done = true; go(); } }, 1800); }

  window.RBM = { open, apps, setApps: v => { store.set('apps', v); renderGrid(); } };
})();
