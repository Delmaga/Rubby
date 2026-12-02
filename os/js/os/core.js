/* ==========================================================================
   NOVA CORE — noyau du simulateur de système d'exploitation (version web)
   --------------------------------------------------------------------------
   IMPORTANT : ceci est une SIMULATION qui tourne dans un navigateur. Ce n'est
   pas un système d'exploitation installable. L'organisation reprend toutefois
   celle d'un vrai OS pour servir de maquette fonctionnelle et de cahier des
   charges du futur système :

     core.js    → services du noyau : bus d'événements, stockage, paramètres,
                  thèmes, sons, registre des applications, notifications
     vfs.js     → système de fichiers virtuel (arborescence, opérations)
     wm.js      → gestionnaire de fenêtres (compositeur)
     shell.js   → environnement de bureau : bureau, barre des tâches,
                  menu démarrer, menus contextuels, dialogues, démarrage
     apps/*.js  → applications indépendantes, enregistrées via NOVA.app()

   Chaque service expose une API stable (NOVA.vfs.move, NOVA.wm.open…) :
   les applications n'accèdent jamais directement au DOM du bureau ni au
   localStorage. C'est ce contrat qui pourra être réimplémenté au-dessus d'un
   vrai noyau (voir NOVA.capabilities et l'app « À propos > Architecture »).
   ========================================================================== */
{
const R = window.RT;
const NOVA = window.NOVA = { version: '0.3.0', build: 'web-sim', apps: {}, os: null };
/* écran 2, 3… : une copie de Rubby (applis, bureau, barre) qui partage les mêmes données que l'écran principal */
NOVA.screenN = +(new URLSearchParams(location.search).get('screen') || 1) || 1; NOVA.secondary = NOVA.screenN > 1;
/* écran d'extension : pas de 2e barre ni de 2e bureau, juste la place pour les fenêtres (l'écran principal reste le seul « bureau ») */
NOVA.ext = NOVA.secondary && new URLSearchParams(location.search).get('ext') === '1'; if (NOVA.ext) document.documentElement.classList.add('nv-ext');
const esc = R.esc;
NOVA.esc = esc;

/* ---------------- Bus d'événements (futur : IPC / D-Bus) ---------------- */
const EV = {};
NOVA.on = (t, f) => { (EV[t] = EV[t] || []).push(f); return () => NOVA.off(t, f); };
NOVA.off = (t, f) => { EV[t] = (EV[t] || []).filter(x => x !== f); };
NOVA.emit = (t, d) => (EV[t] || []).slice().forEach(f => { try { f(d); } catch (e) { console.error('[NOVA]', t, e); } });

/* ---------------- Stockage (futur : pilote disque + partition /home) ---------------- */
NOVA.storage = {
  ns: 'nova', mem: {}, persist: true,
  k(k) { return this.ns + '.' + k; },
  get(k, d) { const kk = this.k(k); if (kk in this.mem) return this.mem[kk]; try { const v = localStorage.getItem(kk); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { const kk = this.k(k); if (!this.persist) { this.mem[kk] = v; return; } try { localStorage.setItem(kk, JSON.stringify(v)); delete this.mem[kk]; } catch (e) { this.mem[kk] = v; NOVA.emit('storage:full', k); } },
  keys() { try { return Object.keys(localStorage).filter(k => k.startsWith(this.ns + '.')); } catch (e) { return []; } },
  usage() { return this.keys().reduce((n, k) => { try { return n + (localStorage.getItem(k) || '').length * 2; } catch (e) { return n; } }, 0); },
  clear() { this.keys().forEach(k => { try { localStorage.removeItem(k); } catch (e) {} }); this.mem = {}; },
  /* le choix « conserver sur cet appareil » est lui-même mémorisé hors espace de noms */
  loadPersistFlag() { try { this.persist = localStorage.getItem(this.ns + ':persist') !== '0'; } catch (e) { this.persist = false; } },
  setPersist(v) { this.persist = v; try { localStorage.setItem(this.ns + ':persist', v ? '1' : '0'); if (!v) this.keys().forEach(k => localStorage.removeItem(k)); } catch (e) {} }
};

/* ---------------- Plusieurs écrans : ce qu'un écran change, l'autre le voit ---------------- */
window.addEventListener('storage', e => {
  try {
    if (!e.key || e.newValue == null) return;
    if (e.key === NOVA.storage.k('vfs') && NOVA.vfs && NOVA.vfs.root) { const pc = NOVA.vfs.root.ch['Ce PC']; NOVA.vfs.root = JSON.parse(e.newValue); if (pc) NOVA.vfs.root.ch['Ce PC'] = pc; NOVA.emit('vfs', { all: true }); }
    if (e.key === NOVA.storage.k('settings') && NOVA.settings.defaults) { NOVA.settings.data = merge(clone(NOVA.settings.defaults), JSON.parse(e.newValue)); NOVA.emit('settings', { path: '*' }); }
  } catch (x) {}
});

/* ---------------- Paramètres centralisés (futur : registre / fichiers de config) ---------------- */
const clone = o => JSON.parse(JSON.stringify(o));
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) a[k] = merge(a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? a[k] : {}, b[k]); else a[k] = b[k]; } return a; };
NOVA.merge = merge; NOVA.clone = clone;
NOVA.settings = {
  data: null, defaults: null,
  load(defs) { this.defaults = clone(defs); this.data = merge(clone(defs), NOVA.storage.get('settings', {})); },
  get(path) { return path.split('.').reduce((o, k) => o == null ? undefined : o[k], this.data); },
  set(path, v) { const ks = path.split('.'); let o = this.data; ks.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; }); o[ks[ks.length - 1]] = v; this.save(); NOVA.emit('settings', { path, v }); },
  patch(obj) { merge(this.data, clone(obj)); this.save(); NOVA.emit('settings', { path: '*' }); },
  save() { NOVA.storage.set('settings', this.data); },
  reset() { this.data = clone(this.defaults); this.save(); NOVA.emit('settings', { path: '*' }); }
};
NOVA.defaultsFor = os => {
  const t = os.theme, light = !!t.light;
  return {
    look: { mode: light ? 'light' : 'dark', dark: { pri: '#14161f', sec: '#1c1f2b' }, light: { pri: '#f2f4f7', sec: '#fbfcfd' }, acc: t.accent, sec2: os.colors[1],
      wall: { type: 'preset', i: 0 }, alpha: t.glass ? .72 : .95, blur: !!t.glass, anim: true, shadow: true, radius: t.radius, icon: 'm', theme: 'defaut' },
    bar: { layout: t.bar === 'top-dock' ? 'dock' : t.bar === 'bottom-full' ? 'gauche' : 'centre', pos: 'bottom', size: 'm', autohide: false, search: true },
    display: { res: 'auto', scale: 1, bright: 1, arrange: 'grille' },
    sound: { vol: .6, sys: true, notif: true, dnd: false },
    sys: { host: os.id + '-pc', user: 'Visiteur' },
    apps: { installed: ['files', 'settings', 'store', 'notes', 'calc', 'terminal', 'browser', 'media', 'gallery', 'about'], disabled: [], pinned: ['files', 'browser', 'store', 'settings'],
      start: ['files', 'browser', 'store', 'settings', 'notes', 'terminal', 'media', 'gallery', 'calc', 'about', 'youtube', 'instagram', 'tiktok'] },
    privacy: { history: true },
    browser: { engine: 'google', home: 'nova://accueil' },
    files: { view: 'icons' }
  };
};

/* ---------------- Thèmes prédéfinis ---------------- */
NOVA.themes = {
  defaut: { n: 'Par défaut', fn: os => ({ look: NOVA.defaultsFor(os).look }) },
  minuit: { n: 'Minuit', look: { mode: 'dark', dark: { pri: '#0b1020', sec: '#121a33' }, acc: '#7c9cff', wall: { type: 'grad', a: '#0b1020', b: '#3a2a7e' }, alpha: .78, blur: true, radius: 14 } },
  aurore: { n: 'Aurore', look: { mode: 'light', light: { pri: '#fff4ec', sec: '#ffffff' }, acc: '#f2624b', wall: { type: 'grad', a: '#ffd3a5', b: '#fd6585' }, alpha: .86, blur: true, radius: 16 } },
  graphite: { n: 'Graphite', look: { mode: 'dark', dark: { pri: '#1a1a1c', sec: '#232326' }, acc: '#a3aab3', wall: { type: 'grad', a: '#232526', b: '#414345' }, alpha: .97, blur: false, radius: 6 } },
  menthe: { n: 'Menthe', look: { mode: 'light', light: { pri: '#ecf8f3', sec: '#ffffff' }, acc: '#14a37f', wall: { type: 'grad', a: '#d4fc79', b: '#96e6a1' }, alpha: .9, blur: true, radius: 12 } },
  neon: { n: 'Néon', look: { mode: 'dark', dark: { pri: '#0a0a12', sec: '#11111d' }, acc: '#ff3cac', wall: { type: 'grad', a: '#2b0a3d', b: '#07224a' }, alpha: .8, blur: true, radius: 10 } }
};
NOVA.applyTheme = id => { const t = NOVA.themes[id]; if (!t) return; const p = t.fn ? t.fn(NOVA.os) : { look: t.look }; if (t.bar) p.bar = t.bar; if (!p.look.skin) p.look.skin = t.skin || 'rubby'; if (!('font' in p.look)) p.look.font = t.font || ''; if (t.bar && !t.bar.layout) p.bar.layout = 'flottant'; p.look = Object.assign({}, p.look, { theme: id }); NOVA.settings.patch(p); };

/* ---------------- Utilitaires couleur / art génératif ---------------- */
const hx = h => { const n = parseInt(String(h).replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
NOVA.rgba = (h, a) => { const [r, g, b] = hx(h); return `rgba(${r},${g},${b},${a})`; };
NOVA.hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
NOVA.rng = seed => { let s = NOVA.hash(seed) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };
/* illustration vectorielle déterministe à partir d'une graine (images de démonstration) */
NOVA.art = (seed, w = 400, h = 260) => {
  const r = NOVA.rng(seed), h0 = Math.floor(r() * 360), c = k => `hsl(${(h0 + k) % 360} ${55 + r() * 30}% ${30 + r() * 40}%)`;
  const kind = Math.floor(r() * 3); let b = `<rect width="${w}" height="${h}" fill="${c(0)}"/>`;
  if (kind === 0) for (let i = 0; i < 6; i++) b += `<circle cx="${r() * w}" cy="${r() * h}" r="${20 + r() * h * .5}" fill="${c(30 + i * 25)}" opacity="${.5 + r() * .5}"/>`;
  else if (kind === 1) for (let i = 0; i < 7; i++) b += `<path d="M0 ${h * (.3 + i * .1)} C ${w * .3} ${h * r()}, ${w * .7} ${h * (r() + .2)}, ${w} ${h * (.2 + i * .1)} V ${h} H 0 Z" fill="${c(20 + i * 18)}" opacity=".75"/>`;
  else { b += `<circle cx="${w * .7}" cy="${h * .35}" r="${h * .22}" fill="${c(180)}"/>`; for (let i = 0; i < 4; i++) b += `<path d="M0 ${h} L ${w * (.1 + r() * .3)} ${h * (.35 + r() * .3)} L ${w * (.45 + r() * .3)} ${h} Z" fill="${c(200 + i * 30)}" opacity=".9"/>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${b}</svg>`;
};
NOVA.svgURL = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

/* ---------------- Sons système (futur : pilote audio) ---------------- */
NOVA.sound = {
  ctx: null,
  ac() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { this.ctx = null; } return this.ctx; },
  play(type) {
    const s = NOVA.settings.data && NOVA.settings.data.sound; if (!s || s.vol <= 0) return;
    if (type === 'notify' ? !s.notif : !s.sys) return;
    const c = this.ac(); if (!c) return;
    const seq = { click: [[880, .035]], notify: [[660, .09], [990, .14]], error: [[200, .22]], startup: [[523, .13], [659, .13], [784, .24]], trash: [[320, .07], [240, .09]], install: [[700, .08], [1050, .16]] }[type] || [[600, .06]];
    let t = c.currentTime + .01;
    seq.forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16 * s.vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); t += d * .85; });
  }
};

/* ---------------- Icônes ---------------- */
const P = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
NOVA.icons = Object.assign({}, R.ICONS, {
  play: P('<path d="M7 4l13 8-13 8z"/>'), pause: P('<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>'), next: P('<path d="M5 4l10 8-10 8zM19 5v14"/>'), prev: P('<path d="M19 4L9 12l10 8zM5 5v14"/>'),
  heart: P('<path d="M12 21s-8-5.4-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.6-8 11-8 11z"/>'), chat: P('<path d="M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.3A8 8 0 1121 12z"/>'),
  send: P('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>'), video: P('<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3z"/>'), music: P('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  home: P('<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>'), user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>'), back: P('<path d="M15 18l-6-6 6-6"/>'), fwd: P('<path d="M9 18l6-6-6-6"/>'),
  up: P('<path d="M12 19V5M5 12l7-7 7 7"/>'), reload: P('<path d="M21 12a9 9 0 11-3-6.7L21 8"/><path d="M21 3v5h-5"/>'), plus: P('<path d="M12 5v14M5 12h14"/>'), trash: P('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
  grid: P('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>'), list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  lock: P('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'), bell: P('<path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>'),
  wifi: P('<path d="M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0M2 9a15 15 0 0120 0M12 20h.01"/>'), vol: P('<path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/>'), mute: P('<path d="M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6"/>'),
  star: P('<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'), upload: P('<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'), pen: P('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>'),
  monitor: P('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>'), shield: P('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'), apps: P('<circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>'),
  bookmark: P('<path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>'), x: P('<path d="M18 6L6 18M6 6l12 12"/>'), palette: P('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 000 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0022 9.8C22 5.5 17.5 2 12 2z"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'), cut: P('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>'),
  copy: P('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>'), paste: P('<path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>'),
  ext: P('<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>'), camera: P('<path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>'),
  shuffle: P('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'), repeat: P('<path d="M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3"/>'), desktop2: P('<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M3 20h18"/>')
});
NOVA.ic = (name, size) => (NOVA.icons[name] || NOVA.icons.box).replace('<svg', `<svg${size ? ` width="${size}" height="${size}"` : ''}`);

/* ---------------- Registre des applications (futur : gestionnaire de paquets) ---------------- */
NOVA.app = def => { NOVA.apps[def.id] = Object.assign({ single: true, w: 680, h: 460, system: false, cat: 'Outils', size: '2 Mo', color: '#475569', icon: 'box', desc: '' }, def); };
NOVA.appName = id => { const a = NOVA.apps[id]; return !a ? id : id === 'about' ? 'À propos de ' + NOVA.os.name : a.name; };
NOVA.isInstalled = id => !!NOVA.apps[id] && (NOVA.apps[id].system || NOVA.settings.get('apps.installed').includes(id));
NOVA.isEnabled = id => NOVA.isInstalled(id) && !NOVA.settings.get('apps.disabled').includes(id);
NOVA.appIcon = (id, size = 0) => { const a = NOVA.apps[id] || { color: '#64748b', icon: 'box' }; return `<i class="nv-ai" style="--c:${a.color};background:${a.color}${size ? `;width:${size}px;height:${size}px` : ''}" aria-hidden="true">${NOVA.ic(a.icon)}</i>`; };
NOVA.launch = (id, args) => {
  const a = NOVA.apps[id];
  if (!a) return NOVA.notify({ title: 'Application introuvable', body: id });
  if (!NOVA.isInstalled(id)) { NOVA.notify({ title: a.name + ' n’est pas installée', body: 'Installez-la depuis la Boutique.', app: 'store' }); return NOVA.wm.open('store', { show: id }); }
  if (!NOVA.isEnabled(id)) return NOVA.notify({ title: a.name + ' est désactivée', body: 'Réactivez-la dans Paramètres > Applications.', app: 'settings' });
  return NOVA.wm.open(id, args || {});
};
NOVA.install = id => { const s = NOVA.settings; if (!s.get('apps.installed').includes(id)) s.set('apps.installed', s.get('apps.installed').concat(id)); NOVA.sound.play('install'); NOVA.emit('apps'); };
NOVA.uninstall = id => {
  const a = NOVA.apps[id]; if (!a || a.system) return false;
  NOVA.wm.wins.filter(w => w.app.id === id).forEach(w => NOVA.wm.close(w));
  const s = NOVA.settings; s.set('apps.installed', s.get('apps.installed').filter(x => x !== id)); s.set('apps.pinned', s.get('apps.pinned').filter(x => x !== id));
  NOVA.vfs.ls('/Bureau').filter(e => e.node.k === 'lnk' && e.node.c === id).forEach(e => NOVA.vfs.purge('/Bureau/' + e.name));
  NOVA.emit('apps'); return true;
};
/* ouverture d'un fichier par type (futur : associations MIME) */
NOVA.openPath = path => {
  const n = NOVA.vfs.node(path); if (!n) return;
  if (n.t === 'd') return NOVA.launch('files', { path });
  if (n.k !== 'lnk' && NOVA.shell) NOVA.shell.addRecent(path);
  const k = n.k;
  if (k === 'lnk') return NOVA.launch(n.c);
  if (k === 'txt') return NOVA.launch('notes', { path });
  if (k === 'img') return NOVA.launch('gallery', { path });
  if (k === 'aud' || k === 'vid') return NOVA.launch('media', { path });
  NOVA.notify({ title: 'Impossible d’ouvrir ce fichier', body: 'Les installateurs et exécutables sont désactivés dans la simulation.' });
};

/* ---------------- Ce qui est simulé / ce qui deviendra réel ---------------- */
NOVA.capabilities = [
  ['Noyau et processus', 'Scripts JavaScript du navigateur ; chaque application est un module chargé en mémoire.', 'Noyau (Linux personnalisé ou micro-noyau), ordonnanceur, processus isolés, gestion mémoire.'],
  ['Système de fichiers', 'Arborescence virtuelle sérialisée en JSON dans le stockage local (quelques Mo).', 'Système de fichiers sur disque (ext4/btrfs), droits, montage de partitions et de clés USB.'],
  ['Stockage', 'localStorage du navigateur, effaçable depuis Confidentialité.', 'Pilotes SATA/NVMe, partitions /, /home, chiffrement.'],
  ['Fenêtres et affichage', 'Éléments HTML positionnés ; résolution et luminosité simulées par mise à l’échelle CSS.', 'Serveur d’affichage / compositeur (Wayland), pilotes graphiques, vraie résolution écran.'],
  ['Son', 'Web Audio API : sons synthétisés et lecture de fichiers locaux.', 'Pilotes audio et serveur de son (PipeWire), gestion des sorties.'],
  ['Réseau', 'Connexion du navigateur ; les sites qui refusent l’intégration s’ouvrent dans un onglet réel.', 'Pile réseau, Wi-Fi, pare-feu, navigateur natif complet.'],
  ['Applications', 'Modules JavaScript enregistrés via NOVA.app(), « installés » par une liste dans les paramètres.', 'Paquets signés, gestionnaire de paquets, mises à jour, sandbox des applications.'],
  ['Paramètres', 'Objet unique NOVA.settings, persisté localement, diffusé par événements.', 'Base de configuration système et utilisateur, services de paramètres.'],
  ['Utilisateurs', 'Un profil local « Visiteur », sans mot de passe.', 'Comptes multiples, authentification, permissions, sessions.'],
  ['Démarrage', 'Écran de démarrage animé.', 'Chargeur d’amorçage (UEFI/GRUB), init système (systemd), installation à côté ou à la place de Windows.']
];

/* ---------------- Notifications (implémentées par le shell) ---------------- */
NOVA.notify = n => NOVA.emit('notify', n);
}
